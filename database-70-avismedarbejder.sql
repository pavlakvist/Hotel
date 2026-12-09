-- =============================================================
--  📰 AVISMEDARBEJDER — nyt job, der må lave Hello Vera Hotelavis
--  Kør hele filen i Supabase → SQL Editor → Run. Den må gerne køres flere gange.
--  (Kræver at database-69-hotelavis.sql er kørt først.)
--
--  • Ansatte med skiltet "avismedarbejder" må lave, rette og udgive aviser – ligesom ejeren.
--  • Kun ejeren kan slette en hel avis og slette billeder fra billedarkivet.
--  • Avismedarbejdere er IKKE med i løn, Staff chat og vagtskema (de får kun avisen).
--  • Man kan søge jobbet under Ansættelse.
-- =============================================================

-- 1) Hvem må lave avisen? Ejeren + avismedarbejdere
create or replace function public.hv_avis_maa(p_navn text)
returns boolean language sql stable security definer set search_path = public as $$
  select hv_er_ejer(p_navn) or exists (select 1 from hv_ansatte where navn_lille = lower(p_navn) and skilt = 'avismedarbejder');
$$;

create or replace function public.hv_avis_ejer(p_token uuid)
returns hv_spillere language plpgsql stable security definer set search_path = public as $$
declare s hv_spillere;
begin
  select * into s from hv_spillere where token = p_token;
  if s.id is null then raise exception 'Du er ikke logget ind.'; end if;
  if not hv_avis_maa(s.navn) then raise exception 'Kun ejeren og avismedarbejdere kan lave Hotelavisen.'; end if;
  return s;
end $$;
revoke all on function public.hv_avis_ejer(uuid) from public, anon, authenticated;

-- 2) Avismedarbejdere kan også se kladderne
create or replace function public.hv_avis_liste(p_token uuid)
returns json language plpgsql security definer set search_path = public as $$
declare s hv_spillere; v_ejer boolean;
begin
  select * into s from hv_spillere where token = p_token;
  v_ejer := s.id is not null and hv_avis_maa(s.navn);
  return json_build_object(
    'ejer', v_ejer,
    'nu', (extract(epoch from now()) * 1000)::bigint,
    'mine_laest', coalesce((select json_agg(l.avis_id) from hv_avis_laest l where s.id is not null and l.spiller = lower(s.navn)), '[]'::json),
    'aviser', coalesce((select json_agg(hv_avis_json(a) order by coalesce(a.udgivet, a.oprettet) desc, a.id desc)
      from hv_aviser a where a.status = 'udgivet' or v_ejer), '[]'::json));
end $$;

create or replace function public.hv_avis_hent(p_token uuid, p_id bigint)
returns json language plpgsql security definer set search_path = public as $$
declare s hv_spillere; a hv_aviser; v_ejer boolean;
begin
  select * into s from hv_spillere where token = p_token;
  v_ejer := s.id is not null and hv_avis_maa(s.navn);
  select * into a from hv_aviser where id = p_id;
  if a.id is null or (a.status <> 'udgivet' and not v_ejer) then raise exception 'Avisen findes ikke (endnu).'; end if;
  if s.id is not null and a.status = 'udgivet' and not v_ejer then
    insert into hv_avis_laest (avis_id, spiller) values (a.id, lower(s.navn)) on conflict do nothing;
  end if;
  return json_build_object('avis', hv_avis_json(a),
    'sider', coalesce((select json_agg(json_build_object('id', p.id, 'data', p.data) order by i.n)
      from unnest(a.orden) with ordinality as i(sid, n) join hv_avis_sider p on p.id = i.sid), '[]'::json));
end $$;

-- 3) Kun ejeren må slette hele aviser og billeder i arkivet
create or replace function public.hv_avis_slet(p_token uuid, p_id bigint)
returns json language plpgsql security definer set search_path = public as $$
declare s hv_spillere;
begin
  s := hv_avis_ejer(p_token);
  if not hv_er_ejer(s.navn) then raise exception 'Kun ejeren kan slette en hel avis.'; end if;
  delete from hv_aviser where id = p_id;
  return json_build_object('ok', true);
end $$;

create or replace function public.hv_avis_billede_slet(p_token uuid, p_id bigint)
returns json language plpgsql security definer set search_path = public as $$
declare s hv_spillere;
begin
  s := hv_avis_ejer(p_token);
  if not hv_er_ejer(s.navn) then raise exception 'Kun ejeren kan slette billeder fra arkivet.'; end if;
  delete from hv_avis_billeder where id = p_id;
  return json_build_object('ok', true);
end $$;

-- 4) Man kan søge jobbet "Avismedarbejder" under Ansættelse
--    (samme liste som i database-67, + 'avismedarbejder')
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
  if p_stilling not in ('mod', 'staff', 'hjaelper', 'eventvaert', 'bygmester', 'support', 'content-creator', 'radiovaert', 'biografhjaelper', 'festivalvagt', 'togkontrol', 'avismedarbejder') then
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

grant execute on function public.hv_avis_maa(text) to anon, authenticated;
grant execute on function public.hv_avis_liste(uuid) to anon, authenticated;
grant execute on function public.hv_avis_hent(uuid, bigint) to anon, authenticated;
grant execute on function public.hv_avis_slet(uuid, bigint) to anon, authenticated;
grant execute on function public.hv_avis_billede_slet(uuid, bigint) to anon, authenticated;

notify pgrst, 'reload schema';
