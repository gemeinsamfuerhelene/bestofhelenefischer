-- =====================================================================
--  UPDATE 22: Kauf- & Streaming-Knöpfe für ALLE Live-Alben
--  Einmal im Supabase SQL-Editor ausführen. Mehrfach möglich.
--
--  - Eingetragen wird nur bei Live-Alben MIT Cover.
--  - Links, die du schon selbst eingetragen hast, bleiben unverändert.
--  - Gewählt wurde jeweils die Ausgabe mit allen Titeln (meist 2CD/Deluxe).
--  - Die Tabelle am Ende zeigt dir für jedes Live-Album, was jetzt drin ist.
-- =====================================================================

alter table public.releases
  add column if not exists kauf_url   text,
  add column if not exists stream_url text;

drop table if exists pg_temp.live_links;
create temp table live_links (titel text, kauf text, stream text);
insert into live_links values
  ('iTunes Live aus München',
     'https://music.apple.com/de/album/itunes-live-aus-m%C3%BCnchen/716743518',      -- gab es nur digital bei iTunes
     'https://music.apple.com/de/album/itunes-live-aus-m%C3%BCnchen/716743518'),
  ('Best of Helene Fischer Live: So wie ich bin',
     'https://www.amazon.de/s?k=5099994905724&i=popular',
     'https://music.apple.com/de/album/best-of-live-so-wie-ich-bin-die-tournee/713486847'),
  ('Für einen Tag: Live 2012',
     'https://www.amazon.de/s?k=Helene+Fischer+F%C3%BCr+einen+Tag+Live+2012+2CD&i=popular',
     'https://music.apple.com/de/album/f%C3%BCr-einen-tag-live-2012/716787088'),
  ('Farbenspiel: Live aus dem Deutschen Theater München',
     'https://www.amazon.de/s?k=Helene+Fischer+Farbenspiel+Live+aus+dem+Deutschen+Theater+M%C3%BCnchen&i=popular',
     'https://music.apple.com/de/album/farbenspiel-live-aus-dem-deutschen-theater-m%C3%BCnchen/1441542304'),
  ('Farbenspiel Live – Die Tournee',
     'https://www.amazon.de/s?k=0602547110411&i=popular',
     'https://music.apple.com/de/search?term=Helene%20Fischer%20Farbenspiel%20Live%20Die%20Tournee'),
  ('Farbenspiel Live – Die Stadion-Tournee',
     'https://www.amazon.de/s?k=0602547539052&i=popular',
     'https://music.apple.com/de/search?term=Helene%20Fischer%20Farbenspiel%20Live%20Die%20Stadion-Tournee'),
  ('Das Konzert aus dem Kesselhaus',
     'https://www.amazon.de/s?k=Helene+Fischer+Das+Konzert+aus+dem+Kesselhaus+CD&i=popular',
     'https://music.apple.com/de/album/helene-fischer-das-konzert-aus-dem-kesselhaus/1441546804'),
  ('Helene Fischer Live – Die Arena-Tournee',
     'https://www.amazon.de/s?k=Helene+Fischer+Live+Die+Arena-Tournee+2CD&i=popular',
     'https://music.apple.com/de/album/helene-fischer-live-die-arena-tournee/1441541401'),
  ('Helene Fischer Live – Die Stadion-Tour',
     'https://www.amazon.de/s?k=0602508332050&i=popular',
     'https://music.apple.com/de/album/helene-fischer-die-stadion-tour-live/1479700316'),
  ('Rausch Live – Das größte Konzert ungekürzt live aus München',
     'https://www.amazon.de/s?k=0602448248558&i=popular',
     'https://music.apple.com/de/album/rausch-live/1649951070'),
  ('Rausch Live – die Arena Tour',
     'https://www.amazon.de/s?k=0602458627220&i=popular',
     'https://music.apple.com/de/album/rausch-live-die-arena-tour/1726011664');

update public.releases r
   set kauf_url   = coalesce(nullif(btrim(r.kauf_url), ''), l.kauf),
       stream_url = coalesce(nullif(btrim(r.stream_url), ''), l.stream)
  from live_links l
 where lower(btrim(r.titel)) = lower(btrim(l.titel))
   and nullif(btrim(r.cover_url), '') is not null;

-- Übersicht aller Live-Alben
select r.titel,
       extract(year from r.erscheinungsdatum)::int as jahr,
       case when nullif(btrim(r.cover_url), '') is null then 'kein Cover – nichts eingetragen'
            when nullif(r.kauf_url, '') is not null and nullif(r.stream_url, '') is not null then '✓ Kaufen & Streamen'
            when exists (select 1 from live_links l where lower(btrim(l.titel)) = lower(btrim(r.titel))) then 'teilweise'
            else 'Titel nicht erkannt – bitte Bescheid sagen' end as status
  from public.releases r
 where r.typ ilike '%live%'
 order by r.erscheinungsdatum;
