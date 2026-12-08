-- =============================================================
--  📰 HELLO VERA HOTELAVIS — aviser, sider, billeder og udgivelse
--  Kør hele filen i Supabase → SQL Editor → Run. Den må gerne køres flere gange.
--
--  • Kun ejeren kan lave, rette, udgive og slette aviser (Ejerpanel → 🎉 Events → 📰 Hotelavis).
--  • En avis kan have op til 40 sider. Hver side gemmes for sig, så det går hurtigt.
--  • Billeder gemmes for sig (hv_avis_billeder), så de kun hentes én gang.
--  • Når en avis er udgivet, kan alle spillere læse den i appen "Hotelavis" på telefonen.
-- =============================================================

-- 1) Aviserne
create table if not exists public.hv_aviser (
  id bigserial primary key,
  titel text not null default 'Hello Vera Hotelavis',
  nummer int not null default 1,
  undertitel text not null default '',
  status text not null default 'kladde' check (status in ('kladde', 'udgivet')),
  orden bigint[] not null default '{}',          -- sidernes id'er i rækkefølge
  oprettet timestamptz not null default now(),
  rettet timestamptz not null default now(),
  udgivet timestamptz,
  hvem text
);

-- 2) Siderne (en side = baggrund + alle tekster, billeder og figurer på siden)
create table if not exists public.hv_avis_sider (
  id bigserial primary key,
  avis_id bigint not null references public.hv_aviser(id) on delete cascade,
  data jsonb not null default '{}'::jsonb,
  rettet timestamptz not null default now()
);
create index if not exists hv_avis_sider_avis on public.hv_avis_sider (avis_id);

-- 3) Billeder (uploadet af ejeren, gemt som små webp/jpg-billeder)
create table if not exists public.hv_avis_billeder (
  id bigserial primary key,
  data text not null,                            -- selve billedet (data:image/…)
  lille text not null default '',                -- lille udgave til billedarkivet
  navn text not null default '',
  bredde int not null default 0,
  hoejde int not null default 0,
  oprettet timestamptz not null default now()
);

-- 4) Hvem har læst hvilken avis (til "læst af"-tallet)
create table if not exists public.hv_avis_laest (
  avis_id bigint not null references public.hv_aviser(id) on delete cascade,
  spiller text not null,
  tid timestamptz not null default now(),
  primary key (avis_id, spiller)
);

alter table public.hv_aviser enable row level security;
alter table public.hv_avis_sider enable row level security;
alter table public.hv_avis_billeder enable row level security;
alter table public.hv_avis_laest enable row level security;

-- Hjælper: hvem er det, og er det ejeren?
create or replace function public.hv_avis_ejer(p_token uuid)
returns hv_spillere language plpgsql stable security definer set search_path = public as $$
declare s hv_spillere;
begin
  select * into s from hv_spillere where token = p_token;
  if s.id is null then raise exception 'Du er ikke logget ind.'; end if;
  if not hv_er_ejer(s.navn) then raise exception 'Kun ejeren kan lave Hotelavisen.'; end if;
  return s;
end $$;

create or replace function public.hv_avis_json(a hv_aviser)
returns json language sql stable set search_path = public as $$
  select json_build_object('id', a.id, 'titel', a.titel, 'nummer', a.nummer, 'undertitel', a.undertitel,
    'status', a.status, 'sider', coalesce(array_length(a.orden, 1), 0), 'orden', a.orden,
    'oprettet', (extract(epoch from a.oprettet) * 1000)::bigint,
    'rettet', (extract(epoch from a.rettet) * 1000)::bigint,
    'udgivet', case when a.udgivet is null then null else (extract(epoch from a.udgivet) * 1000)::bigint end,
    'laest', (select count(*) from hv_avis_laest l where l.avis_id = a.id),
    'forside', (select p.data from hv_avis_sider p where a.orden[1] is not null and p.id = a.orden[1]));
$$;

-- 5) Listen over aviser. Alle ser de udgivne. Ejeren ser også kladderne.
create or replace function public.hv_avis_liste(p_token uuid)
returns json language plpgsql security definer set search_path = public as $$
declare s hv_spillere; v_ejer boolean;
begin
  select * into s from hv_spillere where token = p_token;
  v_ejer := s.id is not null and hv_er_ejer(s.navn);
  return json_build_object(
    'ejer', v_ejer,
    'nu', (extract(epoch from now()) * 1000)::bigint,
    'mine_laest', coalesce((select json_agg(l.avis_id) from hv_avis_laest l where s.id is not null and l.spiller = lower(s.navn)), '[]'::json),
    'aviser', coalesce((select json_agg(hv_avis_json(a) order by coalesce(a.udgivet, a.oprettet) desc, a.id desc)
      from hv_aviser a where a.status = 'udgivet' or v_ejer), '[]'::json));
end $$;

-- 6) Hent en hel avis med alle sider (udgivet, eller ejeren). Læsere tælles med i "læst af".
create or replace function public.hv_avis_hent(p_token uuid, p_id bigint)
returns json language plpgsql security definer set search_path = public as $$
declare s hv_spillere; a hv_aviser; v_ejer boolean;
begin
  select * into s from hv_spillere where token = p_token;
  v_ejer := s.id is not null and hv_er_ejer(s.navn);
  select * into a from hv_aviser where id = p_id;
  if a.id is null or (a.status <> 'udgivet' and not v_ejer) then raise exception 'Avisen findes ikke (endnu).'; end if;
  if s.id is not null and a.status = 'udgivet' and not v_ejer then
    insert into hv_avis_laest (avis_id, spiller) values (a.id, lower(s.navn)) on conflict do nothing;
  end if;
  return json_build_object('avis', hv_avis_json(a),
    'sider', coalesce((select json_agg(json_build_object('id', p.id, 'data', p.data) order by i.n)
      from unnest(a.orden) with ordinality as i(sid, n) join hv_avis_sider p on p.id = i.sid), '[]'::json));
end $$;

-- 7) Ny avis (ejeren). Får næste nummer. Starter med én tom side.
create or replace function public.hv_avis_ny(p_token uuid, p_titel text, p_side jsonb)
returns json language plpgsql security definer set search_path = public as $$
declare s hv_spillere; a hv_aviser; v_side bigint;
begin
  s := hv_avis_ejer(p_token);
  insert into hv_aviser (titel, nummer, hvem)
  values (coalesce(nullif(trim(p_titel), ''), 'Hello Vera Hotelavis'), coalesce((select max(nummer) from hv_aviser), 0) + 1, s.navn)
  returning * into a;
  insert into hv_avis_sider (avis_id, data) values (a.id, coalesce(p_side, '{}'::jsonb)) returning id into v_side;
  update hv_aviser set orden = array[v_side] where id = a.id returning * into a;
  return hv_avis_json(a);
end $$;

-- 8) Ret titel, nummer og undertitel
create or replace function public.hv_avis_info(p_token uuid, p_id bigint, p_titel text, p_nummer int, p_undertitel text)
returns json language plpgsql security definer set search_path = public as $$
declare s hv_spillere; a hv_aviser;
begin
  s := hv_avis_ejer(p_token);
  update hv_aviser set titel = coalesce(nullif(trim(p_titel), ''), titel), nummer = coalesce(p_nummer, nummer),
    undertitel = coalesce(p_undertitel, undertitel), rettet = now(), hvem = s.navn
  where id = p_id returning * into a;
  if a.id is null then raise exception 'Avisen findes ikke.'; end if;
  return hv_avis_json(a);
end $$;

-- 9) Gem en side. p_side = null laver en ny side (sat ind efter plads p_efter, 0 = forrest).
create or replace function public.hv_avis_side_gem(p_token uuid, p_avis bigint, p_side bigint, p_data jsonb, p_efter int)
returns json language plpgsql security definer set search_path = public as $$
declare s hv_spillere; a hv_aviser; v_id bigint; v_n int;
begin
  s := hv_avis_ejer(p_token);
  select * into a from hv_aviser where id = p_avis for update;
  if a.id is null then raise exception 'Avisen findes ikke.'; end if;
  if p_side is null then
    v_n := coalesce(array_length(a.orden, 1), 0);
    if v_n >= 40 then raise exception 'En avis kan højst have 40 sider.'; end if;
    insert into hv_avis_sider (avis_id, data) values (a.id, coalesce(p_data, '{}'::jsonb)) returning id into v_id;
    p_efter := greatest(0, least(coalesce(p_efter, v_n), v_n));
    update hv_aviser set orden = a.orden[1:p_efter] || v_id || a.orden[p_efter + 1:v_n], rettet = now(), hvem = s.navn where id = a.id;
  else
    update hv_avis_sider set data = coalesce(p_data, data), rettet = now() where id = p_side and avis_id = a.id returning id into v_id;
    if v_id is null then raise exception 'Siden findes ikke.'; end if;
    update hv_aviser set rettet = now(), hvem = s.navn where id = a.id;
  end if;
  return json_build_object('id', v_id);
end $$;

-- 10) Slet en side (der skal altid være mindst én)
create or replace function public.hv_avis_side_slet(p_token uuid, p_avis bigint, p_side bigint)
returns json language plpgsql security definer set search_path = public as $$
declare s hv_spillere; a hv_aviser;
begin
  s := hv_avis_ejer(p_token);
  select * into a from hv_aviser where id = p_avis for update;
  if a.id is null then raise exception 'Avisen findes ikke.'; end if;
  if coalesce(array_length(a.orden, 1), 0) <= 1 then raise exception 'En avis skal have mindst én side.'; end if;
  delete from hv_avis_sider where id = p_side and avis_id = a.id;
  update hv_aviser set orden = array_remove(orden, p_side), rettet = now(), hvem = s.navn where id = a.id returning * into a;
  return hv_avis_json(a);
end $$;

-- 11) Flyt rundt på siderne (samme sider, ny rækkefølge)
create or replace function public.hv_avis_orden(p_token uuid, p_avis bigint, p_orden bigint[])
returns json language plpgsql security definer set search_path = public as $$
declare s hv_spillere; a hv_aviser;
begin
  s := hv_avis_ejer(p_token);
  select * into a from hv_aviser where id = p_avis for update;
  if a.id is null then raise exception 'Avisen findes ikke.'; end if;
  if (select array_agg(x order by x) from unnest(a.orden) x) is distinct from (select array_agg(x order by x) from unnest(p_orden) x) then
    raise exception 'Siderne passer ikke – prøv at åbne avisen igen.';
  end if;
  update hv_aviser set orden = p_orden, rettet = now(), hvem = s.navn where id = a.id returning * into a;
  return hv_avis_json(a);
end $$;

-- 12) Udgiv (alle kan læse den) eller træk tilbage (bliver kladde igen)
create or replace function public.hv_avis_udgiv(p_token uuid, p_id bigint, p_udgiv boolean)
returns json language plpgsql security definer set search_path = public as $$
declare s hv_spillere; a hv_aviser;
begin
  s := hv_avis_ejer(p_token);
  update hv_aviser set status = case when p_udgiv then 'udgivet' else 'kladde' end,
    udgivet = case when p_udgiv then coalesce(udgivet, now()) else null end, rettet = now(), hvem = s.navn
  where id = p_id returning * into a;
  if a.id is null then raise exception 'Avisen findes ikke.'; end if;
  return hv_avis_json(a);
end $$;

-- 13) Slet en hel avis
create or replace function public.hv_avis_slet(p_token uuid, p_id bigint)
returns json language plpgsql security definer set search_path = public as $$
declare s hv_spillere;
begin
  s := hv_avis_ejer(p_token);
  delete from hv_aviser where id = p_id;
  return json_build_object('ok', true);
end $$;

-- 14) Kopiér en avis (fx brug sidste nummer som skabelon til det næste). Kopien er en kladde med næste nummer.
create or replace function public.hv_avis_kopier(p_token uuid, p_id bigint)
returns json language plpgsql security definer set search_path = public as $$
declare s hv_spillere; a hv_aviser; ny hv_aviser; v_orden bigint[] := '{}'; v_sid bigint; v_ny bigint;
begin
  s := hv_avis_ejer(p_token);
  select * into a from hv_aviser where id = p_id;
  if a.id is null then raise exception 'Avisen findes ikke.'; end if;
  insert into hv_aviser (titel, nummer, undertitel, hvem)
  values (a.titel, coalesce((select max(nummer) from hv_aviser), 0) + 1, a.undertitel, s.navn) returning * into ny;
  foreach v_sid in array a.orden loop
    insert into hv_avis_sider (avis_id, data) select ny.id, data from hv_avis_sider where id = v_sid returning id into v_ny;
    if v_ny is not null then v_orden := v_orden || v_ny; end if;
  end loop;
  update hv_aviser set orden = v_orden where id = ny.id returning * into ny;
  return hv_avis_json(ny);
end $$;

-- 15) Billeder: gem (ejeren), hent (alle) og billedarkivet (ejeren)
create or replace function public.hv_avis_billede_gem(p_token uuid, p_data text, p_lille text, p_navn text, p_bredde int, p_hoejde int)
returns json language plpgsql security definer set search_path = public as $$
declare s hv_spillere; v_id bigint;
begin
  s := hv_avis_ejer(p_token);
  if p_data is null or p_data not like 'data:image/%' then raise exception 'Det er ikke et billede.'; end if;
  if length(p_data) > 6000000 then raise exception 'Billedet er for stort.'; end if;
  insert into hv_avis_billeder (data, lille, navn, bredde, hoejde)
  values (p_data, coalesce(p_lille, ''), left(coalesce(p_navn, ''), 80), coalesce(p_bredde, 0), coalesce(p_hoejde, 0)) returning id into v_id;
  return json_build_object('id', v_id);
end $$;

create or replace function public.hv_avis_billeder_hent(p_ids bigint[])
returns json language sql stable security definer set search_path = public as $$
  select coalesce(json_object_agg(b.id, b.data), '{}'::json) from hv_avis_billeder b where b.id = any(p_ids[1:30]);
$$;

create or replace function public.hv_avis_billedarkiv(p_token uuid)
returns json language plpgsql security definer set search_path = public as $$
declare s hv_spillere;
begin
  s := hv_avis_ejer(p_token);
  return coalesce((select json_agg(json_build_object('id', b.id, 'lille', b.lille, 'navn', b.navn, 'bredde', b.bredde, 'hoejde', b.hoejde) order by b.id desc)
    from (select * from hv_avis_billeder order by id desc limit 200) b), '[]'::json);
end $$;

create or replace function public.hv_avis_billede_slet(p_token uuid, p_id bigint)
returns json language plpgsql security definer set search_path = public as $$
declare s hv_spillere;
begin
  s := hv_avis_ejer(p_token);
  delete from hv_avis_billeder where id = p_id;
  return json_build_object('ok', true);
end $$;

revoke all on function public.hv_avis_ejer(uuid) from public, anon, authenticated;

-- Alle (også gæster uden login) må kalde funktionerne. Selve tjekket af ejeren sker inde i funktionerne.
grant execute on function public.hv_avis_liste(uuid) to anon, authenticated;
grant execute on function public.hv_avis_hent(uuid, bigint) to anon, authenticated;
grant execute on function public.hv_avis_ny(uuid, text, jsonb) to anon, authenticated;
grant execute on function public.hv_avis_info(uuid, bigint, text, int, text) to anon, authenticated;
grant execute on function public.hv_avis_side_gem(uuid, bigint, bigint, jsonb, int) to anon, authenticated;
grant execute on function public.hv_avis_side_slet(uuid, bigint, bigint) to anon, authenticated;
grant execute on function public.hv_avis_orden(uuid, bigint, bigint[]) to anon, authenticated;
grant execute on function public.hv_avis_udgiv(uuid, bigint, boolean) to anon, authenticated;
grant execute on function public.hv_avis_slet(uuid, bigint) to anon, authenticated;
grant execute on function public.hv_avis_kopier(uuid, bigint) to anon, authenticated;
grant execute on function public.hv_avis_billede_gem(uuid, text, text, text, int, int) to anon, authenticated;
grant execute on function public.hv_avis_billeder_hent(bigint[]) to anon, authenticated;
grant execute on function public.hv_avis_billedarkiv(uuid) to anon, authenticated;
grant execute on function public.hv_avis_billede_slet(uuid, bigint) to anon, authenticated;

notify pgrst, 'reload schema';
