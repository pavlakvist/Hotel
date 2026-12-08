-- =============================================================
--  🚌 VERA-BUS — busbilletter og bussens køreplan
--  Kør hele filen i Supabase → SQL Editor → Run. Den må gerne køres flere gange.
--  (Kræver at database-67-vera-express.sql er kørt først.)
--
--  Bussen kører rundt  Vera Busstoppested → Vinterby → Vera Island → Mystik By → Vera By → hjem igen.
--  Billetter: enkeltbillet 2 Glimt (én tur, stemples hos chaufføren) og dagsbillet 8 Glimt (24 timer).
--  Ejeren kører gratis.
-- =============================================================

-- 1) Køreplanen (kun én række)
create table if not exists public.hv_bus (
  id int primary key default 1 check (id = 1),
  cfg jsonb not null default '{"aktiv": true, "start": 1796083200000, "ombord": 60, "rejse": 100, "ophold": 40}'::jsonb,
  hvem text,
  tid timestamptz not null default now()
);
insert into public.hv_bus (id) values (1) on conflict (id) do nothing;

-- 2) Billetterne
create table if not exists public.hv_bus_billetter (
  id bigserial primary key,
  type text not null check (type in ('enkelt', 'dag')),
  pris int not null default 0,
  kode text not null default upper(substr(md5(random()::text), 1, 6)),
  spiller_id bigint,
  spiller text not null,
  koebt timestamptz not null default now(),
  gyldig_til timestamptz,                 -- dagsbillet: 24 timer efter købet
  stemplet_runde bigint,                  -- enkeltbillet: den tur, den blev stemplet på
  stemplet timestamptz
);
create index if not exists hv_bus_billetter_spiller on public.hv_bus_billetter (lower(spiller));
alter table public.hv_bus enable row level security;
alter table public.hv_bus_billetter enable row level security;

create or replace function public.hv_bus_json(b hv_bus_billetter)
returns json language sql stable as $$
  select json_build_object('id', b.id, 'type', b.type, 'pris', b.pris, 'kode', b.kode,
    'koebt', (extract(epoch from b.koebt) * 1000)::bigint,
    'gyldig_til', case when b.gyldig_til is null then null else (extract(epoch from b.gyldig_til) * 1000)::bigint end,
    'stemplet_runde', b.stemplet_runde,
    'stemplet', case when b.stemplet is null then null else (extract(epoch from b.stemplet) * 1000)::bigint end);
$$;

-- 3) Hent køreplan + mine billetter (brugte enkeltbilletter fra de sidste 2 døgn og gyldige dagsbilletter)
create or replace function public.hv_bus_hent(p_token uuid)
returns json language plpgsql security definer set search_path = public as $$
declare s hv_spillere; c jsonb;
begin
  select * into s from hv_spillere where token = p_token;
  select cfg into c from hv_bus where id = 1;
  return json_build_object(
    'nu', (extract(epoch from now()) * 1000)::bigint,
    'cfg', c,
    'mine', coalesce((select json_agg(hv_bus_json(b) order by b.id) from hv_bus_billetter b
      where s.id is not null and lower(b.spiller) = lower(s.navn)
        and (b.type = 'enkelt' and (b.stemplet is null or b.stemplet > now() - interval '2 days')
          or b.type = 'dag' and b.gyldig_til > now() - interval '1 day')), '[]'::json));
end $$;

-- 4) Køb en billet
create or replace function public.hv_bus_koeb(p_token uuid, p_type text)
returns json language plpgsql security definer set search_path = public as $$
declare s hv_spillere; c jsonb; b hv_bus_billetter; v_pris int;
begin
  select * into s from hv_spillere where token = p_token for update;
  if s.id is null then raise exception 'Du er ikke logget ind.'; end if;
  select cfg into c from hv_bus where id = 1;
  if not coalesce((c->>'aktiv')::boolean, true) then raise exception 'Vera-bussen holder pause lige nu.'; end if;
  if p_type not in ('enkelt', 'dag') then raise exception 'Vælg enkeltbillet eller dagsbillet.'; end if;
  if (select count(*) from hv_bus_billetter where lower(spiller) = lower(s.navn) and type = 'enkelt' and stemplet is null) >= 5 and p_type = 'enkelt' then
    raise exception 'Du har allerede 5 ubrugte enkeltbilletter.';
  end if;
  v_pris := case when hv_er_ejer(s.navn) then 0 when p_type = 'dag' then 8 else 2 end;
  if coalesce(s.glimt, 0) < v_pris then raise exception 'Du har ikke nok Glimt. Billetten koster % Glimt.', v_pris; end if;
  insert into hv_bus_billetter (type, pris, spiller_id, spiller, gyldig_til)
  values (p_type, v_pris, s.id, s.navn, case when p_type = 'dag' then now() + interval '24 hours' end) returning * into b;
  update hv_spillere set glimt = coalesce(glimt, 0) - v_pris where id = s.id returning * into s;
  return json_build_object('billet', hv_bus_json(b), 'glimt', coalesce(s.glimt, 0), 'stella', coalesce(s.stella, 0));
end $$;

-- 5) Chaufføren stempler enkeltbilletten, når man stiger på
create or replace function public.hv_bus_stempel(p_token uuid, p_id bigint, p_runde bigint)
returns json language plpgsql security definer set search_path = public as $$
declare s hv_spillere; b hv_bus_billetter;
begin
  select * into s from hv_spillere where token = p_token;
  if s.id is null then raise exception 'Du er ikke logget ind.'; end if;
  update hv_bus_billetter set stemplet_runde = p_runde, stemplet = now()
    where id = p_id and lower(spiller) = lower(s.navn) and type = 'enkelt' and stemplet is null returning * into b;
  return case when b.id is null then null else hv_bus_json(b) end;
end $$;

-- 6) Ejeren ændrer bussens køreplan / tænder og slukker bussen
create or replace function public.hv_bus_saet(p_token uuid, p_cfg jsonb)
returns json language plpgsql security definer set search_path = public as $$
declare s hv_spillere; ny jsonb;
begin
  select * into s from hv_spillere where token = p_token;
  if s.id is null then raise exception 'Du er ikke logget ind.'; end if;
  if not hv_er_ejer(s.navn) then raise exception 'Kun ejeren kan ændre bussens køreplan.'; end if;
  ny := jsonb_build_object(
    'aktiv', coalesce((p_cfg->>'aktiv')::boolean, true),
    'start', coalesce((p_cfg->>'start')::bigint, (extract(epoch from now()) * 1000)::bigint),
    'ombord', greatest(20, least(900, coalesce((p_cfg->>'ombord')::int, 60))),
    'rejse', greatest(20, least(1800, coalesce((p_cfg->>'rejse')::int, 100))),
    'ophold', greatest(15, least(600, coalesce((p_cfg->>'ophold')::int, 40))));
  update hv_bus set cfg = ny, hvem = s.navn, tid = now() where id = 1;
  return ny;
end $$;

-- 7) Personalet: dagens salg
create or replace function public.hv_bus_salg(p_token uuid)
returns json language plpgsql security definer set search_path = public as $$
declare s hv_spillere;
begin
  select * into s from hv_spillere where token = p_token;
  if s.id is null or not (hv_er_ejer(s.navn) or hv_er_ansat(s.navn)) then raise exception 'Kun ejeren og de ansatte kan se bussens salg.'; end if;
  return coalesce((select json_agg(json_build_object('spiller', b.spiller, 'type', b.type, 'pris', b.pris, 'kode', b.kode,
      'koebt', (extract(epoch from b.koebt) * 1000)::bigint, 'stemplet', b.stemplet is not null) order by b.id desc)
    from (select * from hv_bus_billetter where koebt > now() - interval '2 days' order by id desc limit 200) b), '[]'::json);
end $$;

revoke all on function public.hv_bus_hent, public.hv_bus_koeb, public.hv_bus_stempel, public.hv_bus_saet, public.hv_bus_salg from public;
grant execute on function public.hv_bus_hent, public.hv_bus_koeb, public.hv_bus_stempel, public.hv_bus_saet, public.hv_bus_salg to anon, authenticated;

notify pgrst, 'reload schema';
