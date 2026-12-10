-- =====================================================================
--  UPDATE 60: Neue Sammelkarten – Entdecken, Lesen, Tageszeiten, Steckbrief,
--             Hall of Fame und Silvester
--  Einmal im Supabase SQL-Editor ausführen (nach update-48 bis 59). Mehrfach möglich.
--  Alle Prüfungen laufen wie bisher nur in der Datenbank.
-- =====================================================================

-- ---------- 1) Neue Ereignis-Arten ----------
alter table public.sammel_ereignisse drop constraint if exists sammel_ereignisse_art_check;
alter table public.sammel_ereignisse add constraint sammel_ereignisse_art_check check (art in (
  'besuch','topliste','voting','seite','news','artikel','steckbrief','fanpass','nachteule','fruehaufsteher'));

-- Bereiche der Fanwelt, die als „entdeckt“ zählen
create or replace function public.sammel_bereiche() returns text[] language sql immutable as $$
  select array['start','news','konzerte','diskografie','charts','auszeichnungen','musikpreise','erlebnisse','gaestebuch',
               'chat','voting','hinter-den-zeilen','mitglieder','hall-of-fame','sammelalbum','ranking','fanpass','ueber-uns'];
$$;

-- Ereignis melden (Seite gelesen, Steckbrief angeschaut …) – der Server prüft jede Angabe
create or replace function public.sammel_ereignis(p_art text, p_schluessel text) returns void
language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); k text := left(btrim(coalesce(p_schluessel, '')), 60);
begin
  if uid is null or not exists (select 1 from public.profiles where id = uid) then return; end if;
  if p_art = 'news' then
    if k !~ '^\d+$' or not exists (select 1 from public.news where id = k::bigint and veroeffentlicht) then return; end if;
  elsif p_art = 'artikel' then
    if k !~ '^\d+$' or not exists (select 1 from public.autoren where id = k::bigint and veroeffentlicht) then return; end if;
  elsif p_art = 'steckbrief' then
    if k !~ '^\d+$' or not exists (select 1 from public.profiles where mitgliedsnummer = k::bigint and id <> uid) then return; end if;
  elsif p_art = 'fanpass' then
    k := 'gespeichert';
  else
    return;
  end if;
  insert into public.sammel_ereignisse (user_id, art, schluessel) values (uid, p_art, k) on conflict do nothing;
end; $$;
revoke execute on function public.sammel_ereignis(text, text) from public, anon;
grant execute on function public.sammel_ereignis(text, text) to authenticated;

-- Bester Platz in einer abgeschlossenen Monatsrangliste (ab Dezember 2026)
create or replace function public.sammel_bester_monatsplatz(p_user uuid) returns int
language plpgsql stable security definer set search_path = public as $$
declare m date; bester int; platz int;
begin
  if exists (select 1 from public.profiles where id = p_user and (is_admin or not in_hall_of_fame)) then return null; end if;
  m := date '2026-12-01';
  while m < date_trunc('month', (now() at time zone 'Europe/Berlin'))::date loop
    select x.platz into platz from (
      select h.user_id, rank() over (order by h.punkte desc) as platz
        from public.hof_punkte('monat', m) h join public.profiles p on p.id = h.user_id
       where h.punkte > 0 and p.in_hall_of_fame and not p.is_admin) x
     where x.user_id = p_user;
    if platz is not null and (bester is null or platz < bester) then bester := platz; end if;
    m := (m + interval '1 month')::date;
  end loop;
  return bester;
end; $$;
revoke execute on function public.sammel_bester_monatsplatz(uuid) from public, anon, authenticated;

-- ---------- 2) Fortschritt um die neuen Werte erweitern ----------
create or replace function public.sammel_fortschritt(p_user uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare
  p public.profiles%rowtype;
  r jsonb;
begin
  select * into p from public.profiles where id = p_user;
  if not found then return '{}'::jsonb; end if;

  with tage as (
    select distinct schluessel::date as d from public.sammel_ereignisse
     where user_id = p_user and art = 'besuch' and schluessel ~ '^\d{4}-\d{2}-\d{2}$'
  ), inseln as (
    select d - (row_number() over (order by d))::int as gruppe from tage
  ), berichte as (
    -- Konzerterlebnis = freigegebener Bericht mit Konzertdatum, zugeordnet zu einer Tournee
    select coalesce(nullif(btrim(k.tour), ''), nullif(btrim(b.konzert_anlass), ''), 'ohne Tournee') as tour,
           b.konzert_datum
      from public.konzert_berichte b left join public.konzerte k on k.id = b.konzert_id
     where b.user_id = p_user and b.freigegeben and b.konzert_datum is not null
  ), je_tour as (
    -- pro Tournee zählen höchstens zwei unterschiedliche Konzerttermine
    select tour, least(2, count(distinct konzert_datum)) as n from berichte group by tour
  )
  select jsonb_build_object(
    'mitglied_tage', greatest(0, public.sammel_heute() - (p.created_at at time zone 'Europe/Berlin')::date),
    'fanpass_nummer', p.mitgliedsnummer,
    'besuchstage', (select count(*) from tage),
    'besuch_serie', coalesce((select max(c) from (select count(*) c from inseln group by gruppe) x), 0),
    'toplisten', (select count(*) from public.sammel_ereignisse where user_id = p_user and art = 'topliste'),
    'voting', (select count(*) from public.sammel_ereignisse where user_id = p_user and art = 'voting'),
    'erlebnisse', coalesce((select sum(n) from je_tour), 0),
    'touren', (select count(*) from je_tour where tour <> 'ohne Tournee'),
    -- Chat: nur echte Nachrichten (mind. 10 Zeichen), gleiche Nachricht am selben Tag nur einmal, höchstens 15 pro Tag
    'chat', coalesce((select sum(least(15, n)) from (
              select count(distinct lower(btrim(text))) as n from public.chat_nachrichten
               where user_id = p_user and char_length(btrim(text)) >= 10
               group by (created_at at time zone 'Europe/Berlin')::date) t), 0),
    -- Gästebuch: sichtbare Einträge mit mind. 20 Zeichen, höchstens einer pro Tag
    'gaestebuch', (select count(distinct (created_at at time zone 'Europe/Berlin')::date) from public.gaestebuch
                    where user_id = p_user and sichtbar and char_length(btrim(nachricht)) >= 20),
    'profil', case when nullif(btrim(p.username), '') is not null and nullif(btrim(p.lieblingssong), '') is not null
                    and nullif(btrim(p.bio), '') is not null then 1 else 0 end
  ) || jsonb_build_object(
    -- update-60: Entdecken, Lesen, Tageszeiten, Steckbrief, Hall of Fame
    'seiten',      (select count(*) from public.sammel_ereignisse where user_id = p_user and art = 'seite'),
    'news',        (select count(*) from public.sammel_ereignisse where user_id = p_user and art = 'news'),
    'artikel',     (select count(*) from public.sammel_ereignisse where user_id = p_user and art = 'artikel'),
    'steckbriefe', (select count(*) from public.sammel_ereignisse where user_id = p_user and art = 'steckbrief'),
    'fanpass',     (select count(*) from public.sammel_ereignisse where user_id = p_user and art = 'fanpass'),
    'nachteule',   (select count(*) from public.sammel_ereignisse where user_id = p_user and art = 'nachteule'),
    'fruehaufsteher', (select count(*) from public.sammel_ereignisse where user_id = p_user and art = 'fruehaufsteher'),
    'wochenende',  (select count(*) from tage t1 where extract(isodow from t1.d) = 6 and exists (select 1 from tage t2 where t2.d = t1.d + 1)),
    'chattage',    (select count(distinct (created_at at time zone 'Europe/Berlin')::date) from public.chat_nachrichten
                     where user_id = p_user and char_length(btrim(text)) >= 10),
    'steckbrief_komplett', case when p.fan_seit is not null and nullif(btrim(p.lieblingsalbum), '') is not null
                     and nullif(btrim(p.erstes_konzert), '') is not null and nullif(btrim(p.helene_moment), '') is not null then 1 else 0 end,
    'lieblingssongs', (select count(*) from public.profil_lieblingssongs where user_id = p_user),
    'hof_platz',   public.sammel_bester_monatsplatz(p_user)
  ) into r;
  return r;
end; $$;

-- ---------- 3) Neue Bedingungen ----------
alter table public.sammelkarten drop constraint if exists sammelkarten_bedingung;
alter table public.sammelkarten add constraint sammelkarten_bedingung check (bedingung in (
  'registriert','mitglied_tage','fanpass_nummer','besuchstage','besuch_serie','besuch_im_zeitraum',
  'toplisten','voting','erlebnisse','touren','chat','gaestebuch','profil','manuell',
  'topliste_album','topliste_geteilt_album','lieblingssong_album','voting_album','tour','quiz','edition_komplett',
  'seiten','news','artikel','steckbriefe','fanpass','nachteule','fruehaufsteher','wochenende','chattage',
  'steckbrief_komplett','lieblingssongs','hof_platz'));

create or replace function public.sammel_erfuellt(f jsonb, p_bedingung text, p_wert int) returns boolean
language sql immutable as $$
  select case p_bedingung
    when 'registriert'        then true
    when 'besuch_im_zeitraum' then true
    when 'manuell'            then false
    when 'fanpass_nummer'     then (f ->> 'fanpass_nummer') is not null and (f ->> 'fanpass_nummer')::bigint <= p_wert
    when 'hof_platz'          then (f ->> 'hof_platz') is not null and (f ->> 'hof_platz')::bigint <= p_wert
    else coalesce((f ->> p_bedingung)::bigint, 0) >= p_wert
  end;
$$;

-- ---------- 4) Seitenaufruf + Tageszeit direkt beim Prüfen zählen ----------
create or replace function public.sammelalbum_pruefen(p_seite text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  uid uuid := auth.uid();
begin
  if uid is null or not exists (select 1 from public.profiles where id = uid) then return null; end if;
  insert into public.sammel_ereignisse (user_id, art, schluessel)
  values (uid, 'besuch', public.sammel_heute()::text) on conflict do nothing;
  -- Bereich entdeckt?
  if p_seite = any(public.sammel_bereiche()) then
    insert into public.sammel_ereignisse (user_id, art, schluessel) values (uid, 'seite', p_seite) on conflict do nothing;
  end if;
  -- Nachteule (0–4 Uhr) und Frühaufsteher (5–6 Uhr) – nach Berliner Zeit, vom Server gemessen
  if extract(hour from now() at time zone 'Europe/Berlin') < 4 then
    insert into public.sammel_ereignisse (user_id, art, schluessel) values (uid, 'nachteule', public.sammel_heute()::text) on conflict do nothing;
  elsif extract(hour from now() at time zone 'Europe/Berlin') between 5 and 6 then
    insert into public.sammel_ereignisse (user_id, art, schluessel) values (uid, 'fruehaufsteher', public.sammel_heute()::text) on conflict do nothing;
  end if;
  perform public.sammel_vergeben(uid, false);
  return jsonb_build_object(
    'name', (select username from public.profiles where id = uid),
    'neu', coalesce((
      select jsonb_agg(jsonb_build_object('id', k.id, 'titel', k.titel, 'untertitel', k.untertitel, 'punkte', f.punkte,
               'seltenheit', k.seltenheit, 'bild_url', k.bild_url, 'kategorie', coalesce(e.name, c.name), 'icon', coalesce(case when e.id is not null then '💿' end, c.icon),
               'farbe', coalesce(e.farbe, c.farbe), 'edition', e.kurz, 'bedingung', k.bedingung,
               'rueckwirkend', f.rueckwirkend) order by f.freigeschaltet_am, k.reihenfolge)
        from public.sammel_freischaltungen f
        join public.sammelkarten k on k.id = f.karte_id
        left join public.sammel_kategorien c on c.id = k.kategorie_id
        left join public.sammel_editionen e on e.id = k.edition_id
       where f.user_id = uid and not f.gesehen), '[]'::jsonb));
end; $$;
revoke execute on function public.sammelalbum_pruefen(text) from public, anon;
grant execute on function public.sammelalbum_pruefen(text) to authenticated;

-- Alte Version ohne Seitenangabe bleibt nutzbar
create or replace function public.sammelalbum_pruefen() returns jsonb
language sql security definer set search_path = public as $$ select public.sammelalbum_pruefen(null::text); $$;
revoke execute on function public.sammelalbum_pruefen() from public, anon;
grant execute on function public.sammelalbum_pruefen() to authenticated;

-- Album: Hall-of-Fame-Platz hat keinen Fortschrittsbalken
create or replace function public.mein_sammelalbum() returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare
  uid uuid := auth.uid();
  f jsonb;
begin
  if uid is null then return null; end if;
  f := public.sammel_fortschritt(uid);
  return jsonb_build_object(
    'name', (select username from public.profiles where id = uid),
    'punkte', coalesce((select sum(punkte) from public.sammel_freischaltungen where user_id = uid), 0)
            + coalesce((select sum(punkte) from public.sammel_korrekturen where user_id = uid), 0),
    'kategorien', coalesce((select jsonb_agg(jsonb_build_object('id', id, 'name', name, 'icon', icon, 'farbe', farbe) order by reihenfolge, name)
                              from public.sammel_kategorien where aktiv), '[]'::jsonb),
    'editionen', coalesce((select jsonb_agg(jsonb_build_object('id', id, 'name', name, 'kurz', kurz, 'album', album, 'farbe', farbe) order by reihenfolge, name)
                              from public.sammel_editionen where aktiv), '[]'::jsonb),
    'karten', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', k.id, 'titel', k.titel, 'untertitel', k.untertitel, 'beschreibung', k.beschreibung,
        'kategorie_id', k.kategorie_id, 'edition_id', k.edition_id, 'bedingung', k.bedingung, 'bedingung_text', k.bedingung_text,
        'ziel', k.bedingung_wert, 'punkte', coalesce(fr.punkte, k.punkte), 'seltenheit', k.seltenheit, 'bild_url', k.bild_url,
        'gueltig_von', k.gueltig_von, 'gueltig_bis', k.gueltig_bis,
        'aktuell', case when k.bedingung in ('registriert','manuell','besuch_im_zeitraum','fanpass_nummer','topliste_album','topliste_geteilt_album',
                                             'lieblingssong_album','voting_album','tour','quiz','edition_komplett','hof_platz') then null
                        else coalesce((f ->> k.bedingung)::bigint, 0) end,
        'am', fr.freigeschaltet_am, 'rueckwirkend', fr.rueckwirkend
      ) order by k.reihenfolge, k.id)
        from public.sammelkarten k
        left join public.sammel_freischaltungen fr on fr.karte_id = k.id and fr.user_id = uid
        left join public.sammel_editionen e on e.id = k.edition_id
       where fr.user_id is not null
          or (k.aktiv and (e.id is null or e.aktiv) and (k.gueltig_bis is null or k.gueltig_bis >= public.sammel_heute()))
    ), '[]'::jsonb));
end; $$;
revoke execute on function public.mein_sammelalbum() from public, anon;
grant execute on function public.mein_sammelalbum() to authenticated;

-- ---------- 5) Neue Kategorie und neue Karten ----------
insert into public.sammel_kategorien (name, icon, reihenfolge, farbe) values ('Entdecken und Lesen', '📖', 45, '#2f7f9a')
on conflict (name) do nothing;
update public.sammel_kategorien set farbe = coalesce(farbe, '#9a1a2a') where name = 'Hall of Fame';

insert into public.sammelkarten (code, titel, untertitel, beschreibung, kategorie_id, bedingung, bedingung_wert, punkte, seltenheit, gueltig_von, gueltig_bis, bild_url, reihenfolge)
select v.code, v.titel, v.untertitel, v.beschreibung, (select id from public.sammel_kategorien where name = v.kat),
       v.bed, v.wert, v.punkte, v.selt, v.von::date, v.bis::date, 'img/karten/' || v.code || '.svg', v.rf
from (values
  ('seiten-5',   'So wie ich bin',         '5 Bereiche der Fanwelt entdeckt', 'Schau dir 5 verschiedene Bereiche der Fanwelt an – zum Beispiel News, Termine, Diskografie oder Erfolge.', 'Entdecken und Lesen', 'seiten', 5, 10, 'Gewöhnlich', null, null, 45),
  ('seiten-10',  'Rausch',                 '10 Bereiche entdeckt – du kennst dich aus', 'Schau dir 10 verschiedene Bereiche der Fanwelt an.', 'Entdecken und Lesen', 'seiten', 10, 25, 'Selten', null, null, 46),
  ('seiten-18',  'Null auf 100',           'Jeden Winkel der Fanwelt entdeckt', 'Besuche alle 18 Bereiche der Fanwelt – von den Charts bis zur Hall of Fame.', 'Entdecken und Lesen', 'seiten', 18, 50, 'Episch', null, null, 47),
  ('news-3',     'Mit dem Herzen dabei',   '3 News gelesen', 'Lies 3 News der Fanwelt bis zum Ende.', 'Entdecken und Lesen', 'news', 3, 10, 'Gewöhnlich', null, null, 48),
  ('news-15',    'Immer auf dem Laufenden','15 News gelesen', 'Lies 15 verschiedene News der Fanwelt.', 'Entdecken und Lesen', 'news', 15, 25, 'Selten', null, null, 49),
  ('artikel-1',  'Hinter den Zeilen',      'Deine erste Songwriter-Geschichte', 'Lies einen Beitrag in „Hinter den Zeilen“.', 'Entdecken und Lesen', 'artikel', 1, 10, 'Gewöhnlich', null, null, 50),
  ('artikel-5',  'Zwischen den Zeilen',    'Fünf Songwriter-Geschichten gelesen', 'Lies 5 verschiedene Beiträge in „Hinter den Zeilen“.', 'Entdecken und Lesen', 'artikel', 5, 25, 'Selten', null, null, 51),
  ('stbr-5',     'Neugierig',              '5 Steckbriefe anderer Fans angeschaut', 'Schau dir die Steckbriefe von 5 anderen Mitgliedern an.', 'Entdecken und Lesen', 'steckbriefe', 5, 10, 'Gewöhnlich', null, null, 52),
  ('stbr-25',    'Teil der Familie',       '25 Fans kennengelernt', 'Schau dir die Steckbriefe von 25 anderen Mitgliedern an.', 'Entdecken und Lesen', 'steckbriefe', 25, 25, 'Selten', null, null, 53),
  ('nachteule',  'Mitternachtsfan',        'Zwischen 0 und 4 Uhr vorbeigeschaut', 'Schau nachts zwischen 0 und 4 Uhr in der Fanwelt vorbei.', 'Regelmäßige Besuche', 'nachteule', 1, 25, 'Selten', null, null, 26),
  ('fruehauf',   'Guten Morgen, Fanwelt',  'Zwischen 5 und 7 Uhr vorbeigeschaut', 'Schau morgens zwischen 5 und 7 Uhr in der Fanwelt vorbei.', 'Regelmäßige Besuche', 'fruehaufsteher', 1, 25, 'Selten', null, null, 27),
  ('wochenende', 'Wochenend-Liebe',        'Samstag und Sonntag dabei', 'Besuche die Fanwelt an einem Samstag und am Sonntag direkt danach.', 'Regelmäßige Besuche', 'wochenende', 1, 15, 'Gewöhnlich', null, null, 28),
  ('chattage-7', 'Plaudertasche',          'An 7 Tagen im Fan-Chat geschrieben', 'Schreibe an 7 verschiedenen Tagen im Fan-Chat (Nachrichten ab 10 Zeichen).', 'Aktivitäten auf der Homepage', 'chattage', 7, 25, 'Selten', null, null, 45),
  ('fanpass-sp', 'Mein Fanpass',           'Fanpass gespeichert oder geteilt', 'Speichere deinen Fanpass als Bild oder teile ihn.', 'Aktivitäten auf der Homepage', 'fanpass', 1, 10, 'Gewöhnlich', null, null, 46),
  ('stbr-komplett','Ganz ich',             'Dein Steckbrief ist komplett', 'Fülle im Steckbrief „Fan seit“, Lieblingsalbum, erstes Konzert und deinen schönsten Helene-Moment aus. Ob andere es sehen, entscheidest du selbst.', 'Aktivitäten auf der Homepage', 'steckbrief_komplett', 1, 25, 'Selten', null, null, 47),
  ('lieblings-13','Meine Playlist',        'Lieblingssong für alle 13 Alben gewählt', 'Wähle im Steckbrief deinen Lieblingssong für alle 13 Studioalben.', 'Aktivitäten auf der Homepage', 'lieblingssongs', 13, 50, 'Episch', null, null, 48),
  ('hof-10',     'Unter den Besten',       'Einen Monat in den Top 10', 'Lande am Ende eines Monats unter den Top 10 der Hall of Fame.', 'Hall of Fame', 'hof_platz', 10, 50, 'Episch', null, null, 120),
  ('hof-3',      'Auf dem Treppchen',      'Einen Monat in den Top 3', 'Lande am Ende eines Monats auf dem Siegertreppchen der Hall of Fame.', 'Hall of Fame', 'hof_platz', 3, 100, 'Legendär', null, null, 121),
  ('hof-1',      'Die Nummer 1',           'Einmal Monatssieger:in', 'Werde einmal Platz 1 der Monatsrangliste in der Hall of Fame.', 'Hall of Fame', 'hof_platz', 1, 150, 'Legendär', null, null, 122),
  ('silvester-2026','Silvester-Funkeln',   'Ins neue Jahr mit der Fanwelt', 'Nur zum Jahreswechsel: Schau zwischen dem 31. Dezember 2026 und dem 1. Januar 2027 in der Fanwelt vorbei.', 'Exklusive Sondereditionen', 'besuch_im_zeitraum', 1, 25, 'Selten', '2026-12-31', '2027-01-01', 112)
) as v(code, titel, untertitel, beschreibung, kat, bed, wert, punkte, selt, von, bis, rf)
on conflict (code) do nothing;

-- Rückwirkend: wer Bedingungen schon erfüllt (z. B. Steckbrief, Chat-Tage), bekommt die Karten
do $$
declare r record; summe int := 0;
begin
  for r in select id from public.profiles loop
    summe := summe + public.sammel_vergeben(r.id, true);
  end loop;
  raise notice 'Rückwirkend vergebene Karten: %', summe;
end $$;

select k.titel, k.seltenheit, count(f.user_id) as vergeben
  from public.sammelkarten k left join public.sammel_freischaltungen f on f.karte_id = k.id
 where k.code in ('seiten-5','seiten-10','seiten-18','news-3','news-15','artikel-1','artikel-5','stbr-5','stbr-25','nachteule','fruehauf',
                  'wochenende','chattage-7','fanpass-sp','stbr-komplett','lieblings-13','hof-10','hof-3','hof-1','silvester-2026')
 group by k.id order by k.reihenfolge;
