-- =============================================================
--  🚂 VERA EXPRESS — togbilletter, køreplan og togets toiletter
--  Kør hele filen i Supabase → SQL Editor → Run. Den må gerne køres flere gange.
--
--  Køreplanen: toget kører rundt  Vera Station → Vinterby → Vera Island → Mystik By → Vera By → Vera Station.
--  Én tur hedder en "runde". Stationerne har numrene 0 = Vera Station, 1 = Vinterby, 2 = Vera Island,
--  3 = Mystik By, 4 = Vera By og 5 = tilbage på Vera Station.
--  Pris: 1 Glimt + vognens pris (vogn 1-2 passager 2, vogn 3 restaurant 4, vogn 4 lounge 6, vogn 5 panorama 10)
--  + 4 Glimt for en vinduesplads. Ejeren kører gratis.
--  Sporarbejde: ca. hver 3. tur holder toget stille midt på en strækning (kan slås fra i Ejerpanelet).
--  Togkontrollør: nyt ansat-skilt. Ansatte kan lave billetkontrol i toget og sætte gæster uden billet af.
-- =============================================================

-- 1) Køreplanen (kun én række)
create table if not exists public.hv_tog (
  id int primary key default 1 check (id = 1),
  cfg jsonb not null default '{"aktiv": true, "start": 1796083200000, "ombord": 120, "rejse": 180, "ophold": 60}'::jsonb,
  hvem text,
  tid timestamptz not null default now()
);
insert into public.hv_tog (id) values (1) on conflict (id) do nothing;

-- 2) Billetterne
create table if not exists public.hv_tog_billetter (
  id bigserial primary key,
  runde bigint not null,
  fra int not null check (fra between 0 and 4),
  til int not null check (til between 1 and 5),
  vogn int not null check (vogn between 1 and 5),
  plads int not null check (plads between 1 and 24),
  pris int not null default 0,
  gratis boolean not null default false,
  kode text not null default upper(substr(md5(random()::text), 1, 6)),
  spiller_id bigint,
  spiller text not null,
  scannet timestamptz,
  tid timestamptz not null default now()
);
create index if not exists hv_tog_billetter_runde on public.hv_tog_billetter (runde);
create index if not exists hv_tog_billetter_spiller on public.hv_tog_billetter (lower(spiller));

-- 3) Toiletterne (WC 1-4 i mellemgangene)
create table if not exists public.hv_tog_wc (
  nr int primary key check (nr between 1 and 4),
  laast_af text,
  laast_tid timestamptz
);
insert into public.hv_tog_wc (nr) values (1), (2), (3), (4) on conflict (nr) do nothing;

alter table public.hv_tog enable row level security;
alter table public.hv_tog_billetter enable row level security;
alter table public.hv_tog_wc enable row level security;

-- ---------- hjælpere: tiderne regnes ud ligesom i spillet (js/vera-express.js) ----------
create or replace function public.hv_tog_runde_ms(c jsonb)
returns bigint language sql immutable as $$
  select ((c->>'ombord')::bigint + 5 * (c->>'rejse')::bigint + 4 * (c->>'ophold')::bigint) * 1000;
$$;
-- 🚧 sporarbejde: højst én forsinkelse pr. runde (samme regnestykke som forsinkelse() i js/vera-express.js)
create or replace function public.hv_tog_forsink_sek(c jsonb, r bigint, k int)
returns int language plpgsql immutable as $$
declare e jsonb; leg int; sek int; maks int := greatest(0, (c->>'ombord')::int - 40);
begin
  select x into e from jsonb_array_elements(case when jsonb_typeof(c->'ekstra') = 'array' then c->'ekstra' else '[]'::jsonb end) x
    where (x->>'runde')::bigint = r limit 1;
  if e is not null then leg := (e->>'k')::int; sek := (e->>'sek')::int;
  elsif coalesce((c->>'spor')::boolean, true) and ((r * 37 + 11) % 100) < 30 then
    leg := ((r * 7 + 3) % 5)::int; sek := 60 + ((r * 13) % 3)::int * 30;
  else return 0; end if;
  if leg is distinct from k then return 0; end if;
  sek := least(sek, maks);
  return case when sek >= 20 then sek else 0 end;
end $$;
-- samlet forsinkelse før station k
create or replace function public.hv_tog_forsink_foer(c jsonb, r bigint, k int)
returns int language sql immutable as $$
  select coalesce(sum(hv_tog_forsink_sek(c, r, j)), 0)::int from generate_series(0, k - 1) j;
$$;
-- afgang fra station k (0-4) i runde r, i millisekunder
create or replace function public.hv_tog_afgang_ms(c jsonb, r bigint, k int)
returns bigint language sql immutable as $$
  select (c->>'start')::bigint + r * hv_tog_runde_ms(c) + ((c->>'ombord')::bigint + k * ((c->>'rejse')::bigint + (c->>'ophold')::bigint) + hv_tog_forsink_foer(c, r, k)) * 1000;
$$;
-- ankomst til station k (1-5) i runde r
create or replace function public.hv_tog_ankomst_ms(c jsonb, r bigint, k int)
returns bigint language sql immutable as $$
  select (c->>'start')::bigint + r * hv_tog_runde_ms(c) + ((c->>'ombord')::bigint + k * (c->>'rejse')::bigint + (k - 1) * (c->>'ophold')::bigint + hv_tog_forsink_foer(c, r, k)) * 1000;
$$;
create or replace function public.hv_tog_nu_ms()
returns bigint language sql stable as $$ select (extract(epoch from now()) * 1000)::bigint; $$;
create or replace function public.hv_tog_pladser(v int)
returns int language sql immutable as $$ select (array[24, 24, 16, 12, 16])[v]; $$;
create or replace function public.hv_tog_pris(v int, p int)
returns int language sql immutable as $$
  select 1 + (array[2, 2, 4, 6, 10])[v] + case when (p - 1) % 4 in (0, 3) then 4 else 0 end;
$$;
create or replace function public.hv_tog_json(b hv_tog_billetter)
returns json language sql stable as $$
  select json_build_object('id', b.id, 'runde', b.runde, 'fra', b.fra, 'til', b.til, 'vogn', b.vogn, 'plads', b.plads,
    'pris', b.pris, 'gratis', b.gratis, 'kode', b.kode, 'spiller', b.spiller,
    'scannet', case when b.scannet is null then null else (extract(epoch from b.scannet) * 1000)::bigint end);
$$;

-- fælles kontrol af et køb (bruges af hv_tog_koeb og hv_tog_gratis)
create or replace function public.hv_tog_tjek(c jsonb, p_runde bigint, p_fra int, p_til int, p_vogn int, p_plads int, p_spiller text)
returns void language plpgsql stable security definer set search_path = public as $$
begin
  if not coalesce((c->>'aktiv')::boolean, true) then raise exception 'Vera Express holder pause lige nu.'; end if;
  if p_fra is null or p_fra < 0 or p_fra > 4 then raise exception 'Vælg en station at rejse fra.'; end if;
  if p_til is null or p_til <= p_fra or p_til > 5 or (p_fra = 0 and p_til = 5) then raise exception 'Vælg en destination længere fremme på ruten.'; end if;
  if p_vogn is null or p_vogn < 1 or p_vogn > 5 then raise exception 'Vælg en vogn.'; end if;
  if p_plads is null or p_plads < 1 or p_plads > hv_tog_pladser(p_vogn) then raise exception 'Vælg en plads i vognen.'; end if;
  if p_runde is null or hv_tog_afgang_ms(c, p_runde, p_fra) - 10000 <= hv_tog_nu_ms() then raise exception 'Toget er allerede kørt. Vælg en senere afgang.'; end if;
  if hv_tog_afgang_ms(c, p_runde, p_fra) > hv_tog_nu_ms() + 2 * 86400000 then raise exception 'Man kan kun købe billet 2 døgn frem.'; end if;
  if exists (select 1 from hv_tog_billetter b where b.runde = p_runde and b.vogn = p_vogn and b.plads = p_plads and b.fra < p_til and p_fra < b.til) then
    raise exception 'Plads % i vogn % er lige blevet taget. Vælg en anden.', p_plads, p_vogn;
  end if;
  if exists (select 1 from hv_tog_billetter b where b.runde = p_runde and lower(b.spiller) = lower(p_spiller) and b.fra < p_til and p_fra < b.til) then
    raise exception '% har allerede en billet til den tur.', p_spiller;
  end if;
end $$;

-- 4) Hent køreplan, mine billetter, optagne pladser og toiletterne
create or replace function public.hv_tog_hent(p_token uuid)
returns json language plpgsql security definer set search_path = public as $$
declare s hv_spillere; c jsonb; r bigint;
begin
  select * into s from hv_spillere where token = p_token;
  select cfg into c from hv_tog where id = 1;
  r := floor((hv_tog_nu_ms() - (c->>'start')::bigint)::numeric / hv_tog_runde_ms(c));
  -- toiletter, der har været låst i mere end 10 minutter, låses op af sig selv
  update hv_tog_wc set laast_af = null, laast_tid = null where laast_tid < now() - interval '10 minutes';
  return json_build_object(
    'nu', hv_tog_nu_ms(),
    'cfg', c,
    'mine', coalesce((select json_agg(hv_tog_json(b) order by b.id) from hv_tog_billetter b
      where s.id is not null and lower(b.spiller) = lower(s.navn) and b.runde >= r - 1), '[]'::json),
    'afsat', coalesce((select json_agg(json_build_object('runde', a.runde, 'st', a.st, 'af', a.af)) from hv_tog_afsat a
      where s.id is not null and lower(a.spiller) = lower(s.navn) and a.runde >= r - 1), '[]'::json),
    'optaget', coalesce((select json_agg(json_build_object('runde', b.runde, 'vogn', b.vogn, 'plads', b.plads, 'fra', b.fra, 'til', b.til))
      from hv_tog_billetter b where b.runde between r - 1 and r + 200), '[]'::json),
    'wc', coalesce((select json_agg(json_build_object('nr', w.nr, 'optaget', w.laast_af is not null,
        'af', case when w.laast_af is null then null when s.id is not null and (lower(w.laast_af) = lower(s.navn) or hv_er_ansat(s.navn)) then w.laast_af else 'en gæst' end,
        'tid', case when w.laast_tid is null then null else (extract(epoch from w.laast_tid) * 1000)::bigint end) order by w.nr)
      from hv_tog_wc w), '[]'::json)
  );
end $$;

-- 5) Køb en billet (Glimt trækkes her på serveren)
create or replace function public.hv_tog_koeb(p_token uuid, p_runde bigint, p_fra int, p_til int, p_vogn int, p_plads int)
returns json language plpgsql security definer set search_path = public as $$
declare s hv_spillere; c jsonb; b hv_tog_billetter; v_pris int;
begin
  select * into s from hv_spillere where token = p_token for update;       -- ét køb ad gangen pr. spiller
  if s.id is null then raise exception 'Du er ikke logget ind.'; end if;
  select cfg into c from hv_tog where id = 1 for update;                   -- ét køb ad gangen i hele toget
  perform hv_tog_tjek(c, p_runde, p_fra, p_til, p_vogn, p_plads, s.navn);
  v_pris := case when hv_er_ejer(s.navn) then 0 else hv_tog_pris(p_vogn, p_plads) end;
  if coalesce(s.glimt, 0) < v_pris then raise exception 'Du har ikke nok Glimt. Billetten koster % Glimt.', v_pris; end if;
  insert into hv_tog_billetter (runde, fra, til, vogn, plads, pris, spiller_id, spiller)
  values (p_runde, p_fra, p_til, p_vogn, p_plads, v_pris, s.id, s.navn) returning * into b;
  update hv_spillere set glimt = coalesce(glimt, 0) - v_pris where id = s.id returning * into s;
  return json_build_object('billet', hv_tog_json(b), 'glimt', coalesce(s.glimt, 0), 'stella', coalesce(s.stella, 0));
end $$;

-- 6) Afbestil sin egen billet (indtil 1 minut før afgang) og få Glimt tilbage
create or replace function public.hv_tog_afbestil(p_token uuid, p_id bigint)
returns json language plpgsql security definer set search_path = public as $$
declare s hv_spillere; c jsonb; b hv_tog_billetter;
begin
  select * into s from hv_spillere where token = p_token for update;
  if s.id is null then raise exception 'Du er ikke logget ind.'; end if;
  select cfg into c from hv_tog where id = 1;
  select * into b from hv_tog_billetter where id = p_id and lower(spiller) = lower(s.navn);
  if b.id is null then raise exception 'Billetten findes ikke.'; end if;
  if hv_tog_afgang_ms(c, b.runde, b.fra) - 60000 <= hv_tog_nu_ms() then raise exception 'Toget kører snart, så billetten kan ikke afbestilles mere.'; end if;
  delete from hv_tog_billetter where id = b.id;
  update hv_spillere set glimt = coalesce(glimt, 0) + b.pris where id = s.id returning * into s;
  return json_build_object('glimt', coalesce(s.glimt, 0), 'stella', coalesce(s.stella, 0));
end $$;

-- 7) Billetten scannes automatisk, når man går ind ad togets dør
create or replace function public.hv_tog_scan(p_token uuid, p_id bigint)
returns void language plpgsql security definer set search_path = public as $$
declare s hv_spillere;
begin
  select * into s from hv_spillere where token = p_token;
  if s.id is null then raise exception 'Du er ikke logget ind.'; end if;
  update hv_tog_billetter set scannet = coalesce(scannet, now()) where id = p_id and lower(spiller) = lower(s.navn);
end $$;

-- 8) Lås / lås op på toilettet (optaget vises på skærmene i toget)
create or replace function public.hv_tog_wc(p_token uuid, p_nr int, p_laas boolean)
returns void language plpgsql security definer set search_path = public as $$
declare s hv_spillere; w hv_tog_wc;
begin
  select * into s from hv_spillere where token = p_token;
  if s.id is null then raise exception 'Du er ikke logget ind.'; end if;
  select * into w from hv_tog_wc where nr = p_nr for update;
  if w.nr is null then raise exception 'Det toilet findes ikke.'; end if;
  if p_laas then
    if w.laast_af is not null and lower(w.laast_af) <> lower(s.navn) and w.laast_tid > now() - interval '10 minutes' then
      raise exception 'WC % er optaget.', p_nr;
    end if;
    update hv_tog_wc set laast_af = s.navn, laast_tid = now() where nr = p_nr;
  else
    if w.laast_af is not null and lower(w.laast_af) <> lower(s.navn) and not hv_er_ejer(s.navn) and w.laast_tid > now() - interval '10 minutes' then
      raise exception 'Kun den, der har låst, kan låse op.';
    end if;
    update hv_tog_wc set laast_af = null, laast_tid = null where nr = p_nr;
  end if;
end $$;

-- 9) Til ejeren og de ansatte: alle billetter fra de sidste 7 dage
create or replace function public.hv_tog_personale(p_token uuid)
returns json language plpgsql security definer set search_path = public as $$
declare s hv_spillere; c jsonb;
begin
  select * into s from hv_spillere where token = p_token;
  if s.id is null then raise exception 'Du er ikke logget ind.'; end if;
  if not hv_er_ansat(s.navn) then raise exception 'Kun ejeren og de ansatte kan se togbilletterne.'; end if;
  select cfg into c from hv_tog where id = 1;
  return json_build_object(
    'nu', hv_tog_nu_ms(), 'cfg', c,
    'billetter', coalesce((select json_agg(hv_tog_json(b) order by b.id desc) from hv_tog_billetter b where b.tid > now() - interval '7 days'), '[]'::json),
    'glimt_ialt', coalesce((select sum(pris) from hv_tog_billetter), 0)
  );
end $$;

-- 10) Ejeren: ny køreplan / tænd / sluk. Billetter til ture, der ikke er kørt endnu, betales tilbage.
create or replace function public.hv_tog_saet(p_token uuid, p_cfg jsonb)
returns json language plpgsql security definer set search_path = public as $$
declare s hv_spillere; gl jsonb; ny jsonb; b record; n int := 0;
begin
  select * into s from hv_spillere where token = p_token;
  if s.id is null then raise exception 'Du er ikke logget ind.'; end if;
  if not hv_er_ejer(s.navn) then raise exception 'Kun ejeren kan ændre togets køreplan.'; end if;
  select cfg into gl from hv_tog where id = 1 for update;
  ny := jsonb_build_object(
    'aktiv', coalesce((p_cfg->>'aktiv')::boolean, true),
    'start', coalesce((p_cfg->>'start')::bigint, hv_tog_nu_ms()),
    'ombord', greatest(30, least(1800, coalesce((p_cfg->>'ombord')::int, 120))),
    'rejse', greatest(30, least(3600, coalesce((p_cfg->>'rejse')::int, 180))),
    'ophold', greatest(20, least(900, coalesce((p_cfg->>'ophold')::int, 60))),
    'spor', coalesce((p_cfg->>'spor')::boolean, (gl->>'spor')::boolean, true),
    'ekstra', coalesce(gl->'ekstra', '[]'::jsonb));
  -- ændres tiderne, gælder de gamle billetter til kommende ture ikke mere: betal dem tilbage
  if ny->>'start' <> gl->>'start' or ny->>'ombord' <> gl->>'ombord' or ny->>'rejse' <> gl->>'rejse' or ny->>'ophold' <> gl->>'ophold'
     or (ny->>'aktiv')::boolean is distinct from (gl->>'aktiv')::boolean then
    for b in select * from hv_tog_billetter where hv_tog_afgang_ms(gl, runde, fra) > hv_tog_nu_ms() loop
      update hv_spillere set glimt = coalesce(glimt, 0) + b.pris where lower(navn) = lower(b.spiller);
      delete from hv_tog_billetter where id = b.id;
      n := n + 1;
    end loop;
  end if;
  update hv_tog set cfg = ny, hvem = s.navn, tid = now() where id = 1;
  return json_build_object('cfg', ny, 'refunderet', n);
end $$;

-- 11) Ejeren: giv en gratis billet til en gæst
create or replace function public.hv_tog_gratis(p_token uuid, p_spiller text, p_runde bigint, p_fra int, p_til int, p_vogn int, p_plads int)
returns json language plpgsql security definer set search_path = public as $$
declare s hv_spillere; g hv_spillere; c jsonb; b hv_tog_billetter;
begin
  select * into s from hv_spillere where token = p_token;
  if s.id is null then raise exception 'Du er ikke logget ind.'; end if;
  if not hv_er_ejer(s.navn) then raise exception 'Kun ejeren kan give gratis billetter.'; end if;
  select * into g from hv_spillere where lower(navn) = lower(trim(p_spiller));
  if g.id is null then raise exception 'Der findes ingen gæst, der hedder %.', p_spiller; end if;
  select cfg into c from hv_tog where id = 1 for update;
  perform hv_tog_tjek(c, p_runde, p_fra, p_til, p_vogn, p_plads, g.navn);
  insert into hv_tog_billetter (runde, fra, til, vogn, plads, pris, gratis, spiller_id, spiller)
  values (p_runde, p_fra, p_til, p_vogn, p_plads, 0, true, g.id, g.navn) returning * into b;
  return hv_tog_json(b);
end $$;

-- 12) Ejeren: fjern en billet (gæsten får sine Glimt tilbage)
create or replace function public.hv_tog_fjern(p_token uuid, p_id bigint)
returns void language plpgsql security definer set search_path = public as $$
declare s hv_spillere; b hv_tog_billetter;
begin
  select * into s from hv_spillere where token = p_token;
  if s.id is null then raise exception 'Du er ikke logget ind.'; end if;
  if not hv_er_ejer(s.navn) then raise exception 'Kun ejeren kan fjerne billetter.'; end if;
  delete from hv_tog_billetter where id = p_id returning * into b;
  if b.id is not null and b.pris > 0 then update hv_spillere set glimt = coalesce(glimt, 0) + b.pris where lower(navn) = lower(b.spiller); end if;
end $$;

-- 13) Ejeren: lav sporarbejde (en forsinkelse) på en strækning, der ikke er nået endnu
create or replace function public.hv_tog_forsink(p_token uuid, p_runde bigint, p_k int, p_sek int)
returns json language plpgsql security definer set search_path = public as $$
declare s hv_spillere; c jsonb; j int; ny jsonb;
begin
  select * into s from hv_spillere where token = p_token;
  if s.id is null then raise exception 'Du er ikke logget ind.'; end if;
  if not hv_er_ejer(s.navn) then raise exception 'Kun ejeren kan lave sporarbejde.'; end if;
  if p_k is null or p_k < 0 or p_k > 4 then raise exception 'Vælg en strækning.'; end if;
  if p_sek is null or p_sek < 20 then raise exception 'Forsinkelsen skal være mindst 20 sekunder.'; end if;
  select cfg into c from hv_tog where id = 1 for update;
  if p_sek > (c->>'ombord')::int - 40 then raise exception 'Højst % sekunder (stig-på-tiden minus 40 sek).', (c->>'ombord')::int - 40; end if;
  if hv_tog_afgang_ms(c, p_runde, p_k) + (c->>'rejse')::bigint * 500 <= hv_tog_nu_ms() + 5000 then raise exception 'Toget er allerede forbi midten af den strækning.'; end if;
  for j in 0..4 loop
    if hv_tog_forsink_sek(c, p_runde, j) > 0 and hv_tog_afgang_ms(c, p_runde, j) + (c->>'rejse')::bigint * 500 <= hv_tog_nu_ms() then
      raise exception 'Der har allerede været sporarbejde på denne tur. Prøv på næste tur.';
    end if;
  end loop;
  ny := coalesce((select jsonb_agg(x) from jsonb_array_elements(case when jsonb_typeof(c->'ekstra') = 'array' then c->'ekstra' else '[]'::jsonb end) x
          where (x->>'runde')::bigint <> p_runde and (x->>'runde')::bigint >= p_runde - 50), '[]'::jsonb)
        || jsonb_build_array(jsonb_build_object('runde', p_runde, 'k', p_k, 'sek', p_sek));
  c := jsonb_set(c, '{ekstra}', ny);
  update hv_tog set cfg = c, hvem = s.navn, tid = now() where id = 1;
  return json_build_object('cfg', c);
end $$;

-- 14) Billetkontrol: ansatte (ejeren og alle med et ansat-skilt, fx Togkontrollør) kan tjekke en gæst i toget
--     og sætte en gæst uden billet af ved næste station.
create table if not exists public.hv_tog_afsat (
  id bigserial primary key,
  spiller text not null,
  runde bigint not null,
  st int not null,
  af text not null,
  tid timestamptz not null default now()
);
alter table public.hv_tog_afsat enable row level security;
create index if not exists hv_tog_afsat_spiller on public.hv_tog_afsat (lower(spiller), runde);

-- gyldig billet for en gæst lige nu (runde + strækning toget kører/holder på)
create or replace function public.hv_tog_kontrol(p_token uuid, p_navne text[])
returns json language plpgsql security definer set search_path = public as $$
declare s hv_spillere; c jsonb; t bigint; r bigint; k int; v_fra int := null; v_st int := null; ud json;
begin
  select * into s from hv_spillere where token = p_token;
  if s.id is null then raise exception 'Du er ikke logget ind.'; end if;
  if not hv_er_ansat(s.navn) then raise exception 'Kun ejeren og de ansatte kan lave billetkontrol.'; end if;
  select cfg into c from hv_tog where id = 1;
  t := hv_tog_nu_ms();
  r := floor((t - (c->>'start')::bigint)::numeric / hv_tog_runde_ms(c));
  if t < hv_tog_ankomst_ms(c, r - 1, 5) then r := r - 1; end if;
  -- hvilken strækning (fra) kører toget på, eller hvilken station (st) holder det ved?
  for k in 0..4 loop
    if t >= hv_tog_afgang_ms(c, r, k) and t < hv_tog_ankomst_ms(c, r, k + 1) then v_fra := k; end if;
    if k > 0 and t >= hv_tog_ankomst_ms(c, r, k) and t < hv_tog_afgang_ms(c, r, k) then v_st := k; end if;
  end loop;
  if v_fra is null and v_st is null then v_st := 0; end if;
  select json_agg(json_build_object('navn', n,
    'billet', (select hv_tog_json(b) from hv_tog_billetter b where lower(b.spiller) = lower(n) and b.runde = r
               and ((v_fra is not null and b.fra <= v_fra and b.til >= v_fra + 1) or (v_st is not null and b.fra <= v_st and b.til > v_st)) limit 1),
    'afsat', exists (select 1 from hv_tog_afsat a where lower(a.spiller) = lower(n) and a.runde = r),
    'ejer', hv_er_ejer(n), 'ansat', hv_er_ansat(n)))
  into ud from unnest(coalesce(p_navne, array[]::text[])) n;
  return json_build_object('runde', r, 'fra', v_fra, 'st', v_st, 'gaester', coalesce(ud, '[]'::json));
end $$;

create or replace function public.hv_tog_afsaet(p_token uuid, p_navn text, p_runde bigint, p_st int)
returns void language plpgsql security definer set search_path = public as $$
declare s hv_spillere;
begin
  select * into s from hv_spillere where token = p_token;
  if s.id is null then raise exception 'Du er ikke logget ind.'; end if;
  if not hv_er_ansat(s.navn) then raise exception 'Kun ejeren og de ansatte kan sætte gæster af.'; end if;
  if hv_er_ansat(p_navn) then raise exception 'Ejeren og de ansatte kan ikke sættes af toget.'; end if;
  if p_st is null or p_st < 0 or p_st > 5 then raise exception 'Vælg en station.'; end if;
  if not exists (select 1 from hv_tog_afsat where lower(spiller) = lower(p_navn) and runde = p_runde) then
    insert into hv_tog_afsat (spiller, runde, st, af) values (trim(p_navn), p_runde, p_st, s.navn);
  end if;
  delete from hv_tog_afsat where tid < now() - interval '2 days';
end $$;

-- 15) Nyt job/skilt: Togkontrollør (tæller som ansat: løn, Staff chat, vagtskema, billetkontrol)
--     (samme lister som i database-62, + 'togkontrol')
create or replace function public.hv_er_ansat(p_navn text)
returns boolean language sql stable security definer set search_path = public as $$
  select hv_er_ejer(p_navn) or exists (select 1 from hv_ansatte where navn_lille = lower(p_navn)
    and skilt in ('mod', 'staff', 'hjaelper', 'eventvaert', 'eventfolk', 'bygmester', 'support', 'content-creator', 'radiovaert', 'biografhjaelper', 'festivalvagt', 'togkontrol'));
$$;

create or replace function public.hv_ansoeg(p_token uuid, p_navn text, p_kode text, p_stilling text,
  p_alder integer, p_online text, p_tekst text, p_erfaring text)
returns json language plpgsql security definer set search_path = public, extensions as $$
declare s hv_spillere;
begin
  if p_token is not null then select * into s from hv_spillere where token = p_token; end if;
  if s.id is null then
    select * into s from hv_spillere where navn_lille = lower(trim(coalesce(p_navn, '')));
    if s.id is null then raise exception 'Der er ingen profil med navnet "%". Opret dig først.', trim(coalesce(p_navn, '')); end if;
    if s.kode_hash <> crypt(coalesce(p_kode, ''), s.kode_hash) then
      perform pg_sleep(0.5);
      raise exception 'Forkert adgangskode.';
    end if;
  end if;
  if p_stilling not in ('mod', 'staff', 'hjaelper', 'eventvaert', 'bygmester', 'support', 'content-creator', 'radiovaert', 'biografhjaelper', 'festivalvagt', 'togkontrol') then
    raise exception 'Vælg den stilling, du vil søge.';
  end if;
  if length(trim(coalesce(p_tekst, ''))) < 30 then raise exception 'Skriv lidt mere om dig selv (mindst 30 tegn).'; end if;
  if (select count(*) from hv_ansoegninger where navn = s.navn and tid > now() - interval '1 day') >= 3 then
    raise exception 'Du har allerede sendt 3 ansøgninger i dag. Prøv igen i morgen.';
  end if;
  insert into hv_ansoegninger (navn, stilling, alder, online, tekst, erfaring)
  values (s.navn, p_stilling, case when p_alder between 5 and 120 then p_alder end, left(p_online, 60),
    left(trim(p_tekst), 2000), left(trim(coalesce(p_erfaring, '')), 1000));
  return json_build_object('navn', s.navn);
end $$;

revoke all on function public.hv_tog_tjek(jsonb, bigint, int, int, int, int, text) from public, anon, authenticated;
revoke all on function public.hv_tog_hent, public.hv_tog_koeb, public.hv_tog_afbestil, public.hv_tog_scan, public.hv_tog_wc,
  public.hv_tog_personale, public.hv_tog_saet, public.hv_tog_gratis, public.hv_tog_fjern,
  public.hv_tog_forsink, public.hv_tog_kontrol, public.hv_tog_afsaet from public;
grant execute on function public.hv_tog_hent, public.hv_tog_koeb, public.hv_tog_afbestil, public.hv_tog_scan, public.hv_tog_wc,
  public.hv_tog_personale, public.hv_tog_saet, public.hv_tog_gratis, public.hv_tog_fjern,
  public.hv_tog_forsink, public.hv_tog_kontrol, public.hv_tog_afsaet to anon, authenticated;

notify pgrst, 'reload schema';
