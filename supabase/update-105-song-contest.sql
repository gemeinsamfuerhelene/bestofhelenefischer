-- =====================================================================
--  UPDATE 105: Helene Fischer Song Contest 2027 🎤 – Grundgerüst
--  Runden, ESC-Stimmzettel (12, 10, 8 … 1), Regional-Jurys + Televoting (50/50),
--  Qualifikanten. Einmal im Supabase SQL-Editor ausführen. Mehrfach möglich.
-- =====================================================================

-- 1) Runden -----------------------------------------------------------
create table if not exists public.hfsc_runden (
  id             bigint generated always as identity primary key,
  nr             int not null unique,                 -- Woche 1 … 13 (WIR = 0)
  art            text not null check (art in ('vorrunde','auslosung','halbfinale','finale')),
  titel          text not null,
  album          text,                                -- Vorrunde: Albumtitel wie in der Diskografie
  farbe          text,                                -- Federfarbe
  jahr           int,
  start_am       timestamptz not null,
  ende_am        timestamptz not null,
  show_am        timestamptz,                         -- Ergebnis-Show (Sonntag 20 Uhr)
  qualifikanten  int not null default 0,
  ergebnis_frei  boolean not null default false,      -- erst nach der Show öffentlich
  abgeschlossen  boolean not null default false       -- Qualifikanten übernommen
);
alter table public.hfsc_runden enable row level security;
drop policy if exists "Alle lesen" on public.hfsc_runden;
create policy "Alle lesen" on public.hfsc_runden for select to anon, authenticated using (true);
drop policy if exists "Admins schreiben" on public.hfsc_runden;
create policy "Admins schreiben" on public.hfsc_runden for all to authenticated using (public.is_admin()) with check (public.is_admin());
grant select on public.hfsc_runden to anon, authenticated;
grant insert, update, delete on public.hfsc_runden to authenticated;

-- 2) Songs je Runde (Halbfinale/Finale: von Hand bzw. per Auslosung) ---
create table if not exists public.hfsc_runden_songs (
  runde_id  bigint not null references public.hfsc_runden(id) on delete cascade,
  song      text not null,
  album     text,
  startnr   int,
  primary key (runde_id, song)
);
alter table public.hfsc_runden_songs enable row level security;
drop policy if exists "Alle lesen" on public.hfsc_runden_songs;
create policy "Alle lesen" on public.hfsc_runden_songs for select to anon, authenticated using (true);
drop policy if exists "Admins schreiben" on public.hfsc_runden_songs;
create policy "Admins schreiben" on public.hfsc_runden_songs for all to authenticated using (public.is_admin()) with check (public.is_admin());
grant select on public.hfsc_runden_songs to anon, authenticated;
grant insert, update, delete on public.hfsc_runden_songs to authenticated;

-- 3) Qualifikanten (aus jeder Vorrunde bzw. jedem Halbfinale) ------------
create table if not exists public.hfsc_qualifikanten (
  runde_id  bigint not null references public.hfsc_runden(id) on delete cascade,
  song      text not null,
  album     text,
  platz     int,
  punkte    int,
  primary key (runde_id, song)
);
alter table public.hfsc_qualifikanten enable row level security;
drop policy if exists "Alle lesen" on public.hfsc_qualifikanten;
create policy "Alle lesen" on public.hfsc_qualifikanten for select to anon, authenticated
  using (exists (select 1 from public.hfsc_runden r where r.id = runde_id and r.ergebnis_frei) or public.is_admin());
grant select on public.hfsc_qualifikanten to anon, authenticated;

-- 4) Region der Mitglieder (für die Regional-Jurys) --------------------
create table if not exists public.hfsc_regionen_mitglieder (
  user_id     uuid primary key references public.profiles(id) on delete cascade,
  region      text not null check (region in (
    'Baden-Württemberg','Bayern','Berlin','Brandenburg','Bremen','Hamburg','Hessen','Mecklenburg-Vorpommern',
    'Niedersachsen','Nordrhein-Westfalen','Rheinland-Pfalz','Saarland','Sachsen','Sachsen-Anhalt',
    'Schleswig-Holstein','Thüringen','Österreich','Schweiz','Rest der Welt')),
  gesetzt_am  timestamptz not null default now()
);
alter table public.hfsc_regionen_mitglieder enable row level security;
revoke all on public.hfsc_regionen_mitglieder from anon, authenticated;

-- Nachbarn, mit denen eine kleine Region zusammengelegt wird
create or replace function public.hfsc_partner(p_region text) returns text
language sql immutable as $$
  select case p_region
    when 'Bremen' then 'Niedersachsen'        when 'Niedersachsen' then 'Bremen'
    when 'Saarland' then 'Rheinland-Pfalz'    when 'Rheinland-Pfalz' then 'Saarland'
    when 'Hamburg' then 'Schleswig-Holstein'  when 'Schleswig-Holstein' then 'Hamburg'
    when 'Berlin' then 'Brandenburg'          when 'Brandenburg' then 'Berlin'
    when 'Mecklenburg-Vorpommern' then 'Schleswig-Holstein'
    when 'Sachsen-Anhalt' then 'Sachsen'      when 'Sachsen' then 'Sachsen-Anhalt'
    when 'Thüringen' then 'Sachsen'
    when 'Hessen' then 'Rheinland-Pfalz'
    when 'Baden-Württemberg' then 'Bayern'    when 'Bayern' then 'Baden-Württemberg'
    when 'Nordrhein-Westfalen' then 'Niedersachsen'
    when 'Österreich' then 'Schweiz'          when 'Schweiz' then 'Österreich'
    else null end;
$$;

-- 5) Stimmzettel --------------------------------------------------------
create table if not exists public.hfsc_stimmen (
  runde_id    bigint not null references public.hfsc_runden(id) on delete cascade,
  user_id     uuid not null references public.profiles(id) on delete cascade,
  region      text not null,
  songs       text[] not null,       -- Reihenfolge = 12, 10, 8, 7, 6, 5, 4, 3, 2, 1 Punkte
  created_at  timestamptz not null default now(),
  primary key (runde_id, user_id)
);
alter table public.hfsc_stimmen enable row level security;
revoke all on public.hfsc_stimmen from anon, authenticated;

create or replace function public.hfsc_punkte(p_pos int) returns int
language sql immutable as $$
  select (array[12,10,8,7,6,5,4,3,2,1])[p_pos];
$$;

-- 6) Songs einer Runde (Vorrunde: aus der Diskografie-Titelliste) --------
create or replace function public.hfsc_songs(p_runde bigint)
returns table (nr int, song text, album text)
language sql stable security definer set search_path = public as $$
  with r as (select * from public.hfsc_runden where id = p_runde),
  feste as (
    select s.startnr, s.song, s.album from public.hfsc_runden_songs s, r where s.runde_id = r.id
  ),
  album as (
    select rel.trackliste, r.album from public.releases rel, r
     where r.art = 'vorrunde' and not exists (select 1 from feste)
       and lower(btrim(rel.titel)) = lower(btrim(r.album))
     order by rel.erscheinungsdatum asc nulls last limit 1
  ),
  zeilen as (
    select z.zeile, z.ord, album.album
      from album, regexp_split_to_table(coalesce(album.trackliste, ''), E'\n') with ordinality as z(zeile, ord)
  ),
  sauber as (
    select ord, album,
           btrim(regexp_replace(regexp_replace(btrim(zeile),
             '^\s*\d{1,3}\s*[\.\):\-–]?\s*', ''),
             '\s*[\(\[]?\d{1,2}:\d{2}[\)\]]?\s*$', '')) as song
      from zeilen
     where btrim(zeile) <> ''
       and btrim(zeile) !~* '^(cd|disc|disk|dvd|blu-?ray|bonus|bonustitel|bonustracks?|seite\s*[ab12])\s*[0-9]*\s*:?$'
  ),
  eindeutig as (
    select distinct on (lower(song)) song, ord, album from sauber where song <> '' order by lower(song), ord
  ),
  alle as (
    select coalesce(startnr, 0) as ord, song, album from feste
    union all
    select ord, song, album from eindeutig
  )
  select (row_number() over (order by ord, song))::int, song, album from alle order by ord, song;
$$;
grant execute on function public.hfsc_songs(bigint) to anon, authenticated;

-- 7) Eigene Region und eigener Stimmzettel ------------------------------
create or replace function public.hfsc_mein_status(p_runde bigint) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'region', (select region from public.hfsc_regionen_mitglieder where user_id = auth.uid()),
    'region_gesperrt', exists (select 1 from public.hfsc_stimmen where user_id = auth.uid()),
    'stimme', (select to_jsonb(songs) from public.hfsc_stimmen where user_id = auth.uid() and runde_id = p_runde),
    'admin', public.is_admin());
$$;
grant execute on function public.hfsc_mein_status(bigint) to authenticated;

create or replace function public.hfsc_region_setzen(p_region text) returns text
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'Bitte melde dich an.'; end if;
  if exists (select 1 from public.hfsc_stimmen where user_id = auth.uid())
     and exists (select 1 from public.hfsc_regionen_mitglieder where user_id = auth.uid() and region <> p_region) then
    raise exception 'Dein Bundesland ist während des Song Contests festgelegt.';
  end if;
  insert into public.hfsc_regionen_mitglieder (user_id, region) values (auth.uid(), p_region)
  on conflict (user_id) do update set region = excluded.region, gesetzt_am = now();
  return p_region;
end; $$;
grant execute on function public.hfsc_region_setzen(text) to authenticated;

create or replace function public.hfsc_abstimmen(p_runde bigint, p_songs text[]) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  r public.hfsc_runden;
  reg text;
  erlaubt text[];
  pflicht int;
begin
  if auth.uid() is null then raise exception 'Bitte melde dich an, um abzustimmen.'; end if;
  if public.is_admin() then raise exception 'Als Admin stimmst du nicht mit ab. 😉'; end if;
  select * into r from public.hfsc_runden where id = p_runde;
  if r.id is null or r.art = 'auslosung' then raise exception 'In dieser Runde wird nicht abgestimmt.'; end if;
  if now() < r.start_am then raise exception 'Das Voting hat noch nicht begonnen.'; end if;
  if now() >= r.ende_am then raise exception 'Das Voting ist bereits beendet.'; end if;
  select region into reg from public.hfsc_regionen_mitglieder where user_id = auth.uid();
  if reg is null then raise exception 'Bitte wähle zuerst dein Bundesland.'; end if;
  if exists (select 1 from public.hfsc_stimmen where runde_id = p_runde and user_id = auth.uid()) then
    raise exception 'Du hast in dieser Runde schon abgestimmt.';
  end if;
  select array_agg(song) into erlaubt from public.hfsc_songs(p_runde);
  pflicht := least(10, coalesce(array_length(erlaubt, 1), 0));
  if coalesce(array_length(p_songs, 1), 0) <> pflicht then
    raise exception 'Bitte vergib alle % Punkte-Plätze.', pflicht;
  end if;
  if (select count(distinct s) from unnest(p_songs) s) <> pflicht then
    raise exception 'Jeder Song darf nur einmal Punkte bekommen.';
  end if;
  if exists (select 1 from unnest(p_songs) s where not (s = any(erlaubt))) then
    raise exception 'Ein Song gehört nicht zu dieser Runde.';
  end if;
  insert into public.hfsc_stimmen (runde_id, user_id, region, songs) values (p_runde, auth.uid(), reg, p_songs);
  return jsonb_build_object('ok', true);
end; $$;
grant execute on function public.hfsc_abstimmen(bigint, text[]) to authenticated;

-- 8) Auswertung: Regional-Jurys + Televoting (50/50) --------------------
--    Liefert pro Song: Jury-, Televoting- und Gesamtpunkte, Platz,
--    und pro Jury die vergebenen Punkte (für die Show).
create or replace function public.hfsc_auswertung(p_runde bigint) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare
  r public.hfsc_runden;
  ergebnis jsonb;
begin
  select * into r from public.hfsc_runden where id = p_runde;
  if r.id is null then return null; end if;
  if not public.is_admin() and not (r.ergebnis_frei and now() >= r.ende_am) then
    raise exception 'Das Ergebnis gibt es erst nach der Show.';
  end if;

  with st as (select * from public.hfsc_stimmen where runde_id = p_runde),
  -- Regionen mit weniger als 5 Stimmzetteln mit dem Nachbarn zusammenlegen
  anzahl as (select region, count(*) n from st group by region),
  jury_name as (
    select a.region,
           case when a.n >= 5 then a.region
                when public.hfsc_partner(a.region) is not null
                     and a.n + coalesce((select n from anzahl b where b.region = public.hfsc_partner(a.region)), 0) >= 5
                  then least(a.region, public.hfsc_partner(a.region)) || ' & ' || greatest(a.region, public.hfsc_partner(a.region))
                else 'Weitere Regionen' end as jury
      from anzahl a
  ),
  -- Paare nur bilden, wenn auch der Partner klein ist; sonst schließt sich die kleine Region dem großen Partner an
  jury_fix as (
    select j.region,
           case when j.jury like '% & %' and (select n from anzahl where region = public.hfsc_partner(j.region)) >= 5
                then public.hfsc_partner(j.region) else j.jury end as jury
      from jury_name j
  ),
  roh as (   -- Punkte jedes Stimmzettels
    select st.region, s.song, public.hfsc_punkte(s.pos::int) as p
      from st, unnest(st.songs) with ordinality as s(song, pos)
  ),
  jury_summe as (
    select jf.jury, roh.song, sum(roh.p) as p, count(*) filter (where roh.p = 12) as zwoelfer
      from roh join jury_fix jf on jf.region = roh.region group by jf.jury, roh.song
  ),
  jury_rang as (
    select jury, song, p, row_number() over (partition by jury order by p desc, zwoelfer desc, song) as rang
      from jury_summe
  ),
  jury_punkte as (
    select jury, song, public.hfsc_punkte(rang::int) as punkte from jury_rang where rang <= 10
  ),
  juries as (select distinct jury from jury_punkte),
  tele_roh as (select song, sum(p) as p from roh group by song),
  tele_gesamt as (select coalesce(sum(p), 0) as summe from tele_roh),
  jury_gesamt as (select coalesce(sum(punkte), 0) as summe from jury_punkte),
  songs as (select song, album from public.hfsc_songs(p_runde)),
  tabelle as (
    select s.song, s.album,
           coalesce((select sum(punkte) from jury_punkte jp where jp.song = s.song), 0)::int as jury,
           coalesce(round((select p from tele_roh t where t.song = s.song) * (select summe from jury_gesamt)
                          / nullif((select summe from tele_gesamt), 0)), 0)::int as tele,
           coalesce((select count(*) from roh where roh.song = s.song and roh.p = 12), 0)::int as zwoelfer
      from songs s
  ),
  platziert as (
    select *, jury + tele as gesamt,
           row_number() over (order by jury + tele desc, tele desc, zwoelfer desc, song) as platz
      from tabelle
  )
  select jsonb_build_object(
    'runde', to_jsonb(r),
    'stimmzettel', (select count(*) from st),
    'songs', coalesce((select jsonb_agg(jsonb_build_object('song', song, 'album', album, 'jury', jury, 'tele', tele,
                         'gesamt', gesamt, 'platz', platz, 'weiter', platz <= r.qualifikanten) order by platz) from platziert), '[]'::jsonb),
    'jurys', coalesce((select jsonb_agg(jsonb_build_object('jury', j.jury,
                         'punkte', (select jsonb_agg(jsonb_build_object('song', jp.song, 'punkte', jp.punkte) order by jp.punkte)
                                      from jury_punkte jp where jp.jury = j.jury)) order by j.jury) from juries j), '[]'::jsonb)
  ) into ergebnis;
  return ergebnis;
end; $$;
grant execute on function public.hfsc_auswertung(bigint) to anon, authenticated;

-- 9) Admin: Runde abschließen = Qualifikanten übernehmen -----------------
create or replace function public.hfsc_runde_abschliessen(p_runde bigint) returns int
language plpgsql security definer set search_path = public as $$
declare e jsonb; r public.hfsc_runden;
begin
  if not public.is_admin() then raise exception 'Nur für Admins.'; end if;
  select * into r from public.hfsc_runden where id = p_runde;
  if now() < r.ende_am then raise exception 'Die Runde läuft noch.'; end if;
  e := public.hfsc_auswertung(p_runde);
  delete from public.hfsc_qualifikanten where runde_id = p_runde;
  insert into public.hfsc_qualifikanten (runde_id, song, album, platz, punkte)
  select p_runde, x->>'song', x->>'album', (x->>'platz')::int, (x->>'gesamt')::int
    from jsonb_array_elements(e->'songs') x where (x->>'weiter')::boolean;
  update public.hfsc_runden set abgeschlossen = true where id = p_runde;
  return (select count(*) from public.hfsc_qualifikanten where runde_id = p_runde);
end; $$;
grant execute on function public.hfsc_runde_abschliessen(bigint) to authenticated;

-- Admin-Übersicht: Stimmzettel je Runde und Region (keine Namen)
create or replace function public.hfsc_admin_stand(p_runde bigint) returns jsonb
language sql stable security definer set search_path = public as $$
  select case when public.is_admin() then jsonb_build_object(
    'stimmzettel', (select count(*) from public.hfsc_stimmen where runde_id = p_runde),
    'regionen', (select coalesce(jsonb_object_agg(region, n), '{}'::jsonb)
                   from (select region, count(*) n from public.hfsc_stimmen where runde_id = p_runde group by region) x))
  end;
$$;
grant execute on function public.hfsc_admin_stand(bigint) to authenticated;

-- 10) Fahrplan 2027 eintragen -------------------------------------------
insert into public.hfsc_runden (nr, art, titel, album, farbe, jahr, start_am, ende_am, show_am, qualifikanten, ergebnis_frei, abgeschlossen)
select * from (values
  (0,  'vorrunde',   'WIR',                    'WIR',                    '#E83436', 2026, timestamptz '2026-12-04 00:00+01', timestamptz '2026-12-13 12:00+01', timestamptz '2026-12-13 20:00+01', 5, true, true),
  (1,  'vorrunde',   'Von hier bis unendlich', 'Von hier bis unendlich', '#486B9C', 2006, timestamptz '2027-01-04 00:00+01', timestamptz '2027-01-10 18:00+01', timestamptz '2027-01-10 20:00+01', 3, false, false),
  (2,  'vorrunde',   'So nah wie Du',          'So nah wie Du',          '#F4E4BD', 2007, timestamptz '2027-01-11 00:00+01', timestamptz '2027-01-17 18:00+01', timestamptz '2027-01-17 20:00+01', 3, false, false),
  (3,  'vorrunde',   'Zaubermond',             'Zaubermond',             '#A8AA49', 2008, timestamptz '2027-01-18 00:00+01', timestamptz '2027-01-24 18:00+01', timestamptz '2027-01-24 20:00+01', 4, false, false),
  (4,  'vorrunde',   'So wie ich bin',         'So wie ich bin',         '#E99AAE', 2009, timestamptz '2027-01-25 00:00+01', timestamptz '2027-01-31 18:00+01', timestamptz '2027-01-31 20:00+01', 3, false, false),
  (5,  'vorrunde',   'Für einen Tag',          'Für einen Tag',          '#079FAA', 2011, timestamptz '2027-02-01 00:00+01', timestamptz '2027-02-07 18:00+01', timestamptz '2027-02-07 20:00+01', 4, false, false),
  (6,  'vorrunde',   'The English Ones',       'The English Ones',       '#F3B52F', 2010, timestamptz '2027-02-08 00:00+01', timestamptz '2027-02-14 18:00+01', timestamptz '2027-02-14 20:00+01', 4, false, false),
  (7,  'vorrunde',   'Farbenspiel',            'Farbenspiel',            '#BD278E', 2013, timestamptz '2027-02-15 00:00+01', timestamptz '2027-02-21 18:00+01', timestamptz '2027-02-21 20:00+01', 5, false, false),
  (8,  'vorrunde',   'Helene Fischer',         'Helene Fischer',         '#C9CED2', 2017, timestamptz '2027-02-22 00:00+01', timestamptz '2027-02-28 18:00+01', timestamptz '2027-02-28 20:00+01', 5, false, false),
  (9,  'vorrunde',   'Rausch',                 'Rausch',                 '#6554C5', 2021, timestamptz '2027-03-01 00:00+01', timestamptz '2027-03-07 18:00+01', timestamptz '2027-03-07 20:00+01', 6, false, false),
  (10, 'auslosung',  'Auslosung der Halbfinale', null, null, null,              timestamptz '2027-03-08 00:00+01', timestamptz '2027-03-13 18:00+01', timestamptz '2027-03-13 20:00+01', 0, false, false),
  (11, 'halbfinale', '1. Halbfinale',          null, null, null,              timestamptz '2027-03-14 00:00+01', timestamptz '2027-03-16 18:00+01', timestamptz '2027-03-16 20:00+01', 13, false, false),
  (12, 'halbfinale', '2. Halbfinale',          null, null, null,              timestamptz '2027-03-16 22:00+01', timestamptz '2027-03-18 18:00+01', timestamptz '2027-03-18 20:00+01', 13, false, false),
  (13, 'finale',     'Großes Finale',          null, null, null,              timestamptz '2027-03-18 22:00+01', timestamptz '2027-03-20 18:00+01', timestamptz '2027-03-20 20:00+01', 1, false, false)
) v(nr, art, titel, album, farbe, jahr, start_am, ende_am, show_am, qualifikanten, ergebnis_frei, abgeschlossen)
where not exists (select 1 from public.hfsc_runden h where h.nr = v.nr);

-- WIR: die fünf Qualifikanten aus dem Dezember-Voting übernehmen
insert into public.hfsc_qualifikanten (runde_id, song, album, platz)
select r.id, q.song, 'WIR', q.platz
  from public.hfsc_runden r,
       (values ('Berühr mich',1),('Seelenverwandt',2),('Verliebt verletzt',3),('Das bleibt',4),('Was hast du mit mir gemacht',5)) q(song, platz)
 where r.nr = 0
on conflict do nothing;

notify pgrst, 'reload schema';
select nr, titel, art, qualifikanten, to_char(start_am at time zone 'Europe/Berlin', 'DD.MM.') as ab from public.hfsc_runden order by nr;
