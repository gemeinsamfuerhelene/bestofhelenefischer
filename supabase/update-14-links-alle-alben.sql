-- =====================================================================
--  UPDATE 14: Kauf- & Streaming-Links für ALLE Veröffentlichungen mit Cover
--             + Abgleich der Titelanzahl mit deinen Titellisten
--  Einmal im Supabase SQL-Editor ausführen. Mehrfach möglich.
--
--  - Eingetragen wird nur bei Veröffentlichungen MIT Cover.
--  - Links, die schon eingetragen sind, bleiben unverändert.
--  - Gewählt wurde jeweils die Version mit den meisten Titeln.
--  - Die Tabelle am Ende vergleicht die Anzahl deiner eingetragenen Titel
--    mit der Streaming-Version. Steht dort „bitte prüfen“, sag mir Bescheid.
-- =====================================================================

alter table public.releases
  add column if not exists kauf_url   text,
  add column if not exists stream_url text;

drop table if exists pg_temp.links;
create temp table links (titel text, kauf text, stream text, anzahl int);
insert into links values
  ('Von hier bis unendlich', 'https://www.amazon.de/s?k=Helene+Fischer+Von+hier+bis+unendlich+Platin+Edition&i=popular', 'https://music.apple.com/de/album/von-hier-bis-unendlich/1544488434', 13::int),
  ('So nah wie du', 'https://www.amazon.de/s?k=Helene+Fischer+So+nah+wie+du+Platin+Edition&i=popular', 'https://music.apple.com/de/album/so-nah-wie-du/1544488857', 15::int),
  ('Zaubermond', 'https://www.amazon.de/s?k=Helene+Fischer+Zaubermond+Platin+Edition&i=popular', 'https://music.apple.com/de/album/zaubermond/1544490364', 17::int),
  ('So wie ich bin', 'https://www.amazon.de/s?k=Helene+Fischer+So+wie+ich+bin+Platin+Edition&i=popular', 'https://music.apple.com/de/album/so-wie-ich-bin/1544489964', 14::int),
  ('Für einen Tag', 'https://www.amazon.de/s?k=5099968047825&i=popular', 'https://music.apple.com/de/album/f%C3%BCr-einen-tag/1544490125', 16::int),
  ('Farbenspiel', 'https://www.amazon.de/s?k=Helene+Fischer+Farbenspiel+Special+Edition+Bonustitel&i=popular', 'https://music.apple.com/de/album/farbenspiel/6809509217', 18::int),
  ('Weihnachten', 'https://www.amazon.de/s?k=0602557079364&i=popular', 'https://music.apple.com/de/album/weihnachten/1441545546', 42::int),
  ('Helene Fischer', 'https://www.amazon.de/s?k=0602557456615&i=popular', 'https://music.apple.com/de/album/helene-fischer-deluxe-version/1441541107', 24::int),
  ('Rausch', 'https://www.amazon.de/s?k=0602438290789&i=popular', 'https://music.apple.com/de/album/rausch-deluxe/1582796363', 24::int),
  ('Die schönsten Kinderlieder', 'https://www.amazon.de/s?k=Helene+Fischer+Die+sch%C3%B6nsten+Kinderlieder+CD&i=popular', 'https://music.apple.com/de/album/die-sch%C3%B6nsten-kinderlieder/1769362558', 25::int),
  ('Die schönsten Kinderlieder – Tanzen & Feiern', 'https://www.amazon.de/s?k=Helene+Fischer+Die+sch%C3%B6nsten+Kinderlieder+Tanzen+Feiern&i=popular', 'https://music.apple.com/de/album/die-sch%C3%B6nsten-kinderlieder-tanzen-feiern/1830500000', 50::int),
  ('Die schönsten Kinderlieder – Winter- und Weihnachtszeit', 'https://www.amazon.de/s?k=Helene+Fischer+Die+sch%C3%B6nsten+Kinderlieder+Winter-+und+Weihnachtszeit&i=popular', 'https://music.apple.com/de/album/die-sch%C3%B6nsten-kinderlieder-winter-und-weihnachtszeit/1850760214', 50::int),
  ('WIR', 'https://www.amazon.de/s?k=Helene+Fischer+Wir+Limitierte+Deluxe+Edition&i=popular', 'https://music.apple.com/de/album/wir/6824513570', 20::int),
  ('iTunes Live aus München', null, 'https://music.apple.com/de/album/itunes-live-aus-m%C3%BCnchen/716743518', 12::int),
  ('Best of Helene Fischer Live: So wie ich bin', 'https://www.amazon.de/s?k=5099994905724&i=popular', 'https://music.apple.com/de/album/best-of-live-so-wie-ich-bin-die-tournee/713486847', 41::int),
  ('Für einen Tag: Live 2012', 'https://www.amazon.de/s?k=Helene+Fischer+F%C3%BCr+einen+Tag+Live+2012+2CD&i=popular', 'https://music.apple.com/de/album/f%C3%BCr-einen-tag-live-2012/716787088', 32::int),
  ('Farbenspiel: Live aus dem Deutschen Theater München', 'https://www.amazon.de/s?k=Helene+Fischer+Farbenspiel+Live+aus+dem+Deutschen+Theater+M%C3%BCnchen&i=popular', 'https://music.apple.com/de/album/farbenspiel-live-aus-dem-deutschen-theater-m%C3%BCnchen/1441542304', 27::int),
  ('Das Konzert aus dem Kesselhaus', 'https://www.amazon.de/s?k=Helene+Fischer+Das+Konzert+aus+dem+Kesselhaus+CD&i=popular', 'https://music.apple.com/de/album/helene-fischer-das-konzert-aus-dem-kesselhaus/1441546804', 28::int),
  ('Helene Fischer Live – Die Arena-Tournee', 'https://www.amazon.de/s?k=Helene+Fischer+Live+Die+Arena-Tournee+2CD&i=popular', 'https://music.apple.com/de/album/helene-fischer-live-die-arena-tournee/1441541401', 27::int),
  ('Helene Fischer Live – Die Stadion-Tour', 'https://www.amazon.de/s?k=0602508332050&i=popular', 'https://music.apple.com/de/album/helene-fischer-die-stadion-tour-live/1479700316', 32::int),
  ('Rausch Live – Das größte Konzert ungekürzt live aus München', 'https://www.amazon.de/s?k=0602448248558&i=popular', 'https://music.apple.com/de/album/rausch-live/1649951070', 24::int),
  ('Rausch Live – die Arena Tour', 'https://www.amazon.de/s?k=0602458627220&i=popular', 'https://music.apple.com/de/album/rausch-live-die-arena-tour/1726011664', 27::int),
  ('Best of Helene Fischer', 'https://www.amazon.de/s?k=Best+of+Helene+Fischer+Platin+Edition&i=popular', 'https://music.apple.com/de/album/best-of-helene-fischer-bonus-edition/1439012962', 32::int),
  ('The English Ones', 'https://www.amazon.de/s?k=Helene+Fischer+The+English+Ones+CD&i=popular', 'https://music.apple.com/de/album/the-english-ones/714027387', 14::int),
  ('Best of Live – Die schönsten Live-Momente', 'https://www.amazon.de/s?k=Helene+Fischer+Best+of+Live+Die+sch%C3%B6nsten+Live-Momente&i=popular', null, null::int),
  ('Die Helene Fischer Show – Meine schönsten Momente (Vol. 1)', 'https://www.amazon.de/s?k=0602435251530&i=popular', 'https://music.apple.com/de/album/die-helene-fischer-show-meine-sch%C3%B6nsten-momente-vol-1/1537957071', 40::int),
  ('Das ultimative Best Of', 'https://www.amazon.de/s?k=Helene+Fischer+Das+ultimative+Best+Of+20+Jahre+Tour+Edition&i=popular', 'https://music.apple.com/de/album/best-of-das-ultimative-die-20-jahre-tour-edition/6775877843', 24::int);

update public.releases r
   set kauf_url   = coalesce(nullif(btrim(r.kauf_url), ''), l.kauf),
       stream_url = coalesce(nullif(btrim(r.stream_url), ''), l.stream)
  from links l
 where lower(btrim(r.titel)) = lower(btrim(l.titel))
   and nullif(btrim(r.cover_url), '') is not null;

-- Übersicht. „Deine Titel“ zählt die Zeilen deiner Titelliste
-- (ohne leere Zeilen und Überschriften wie „CD 1“).
select r.typ as kategorie,
       r.titel,
       case when nullif(r.kauf_url, '')   is not null then '✓' else '–' end as kaufen,
       case when nullif(r.stream_url, '') is not null then '✓' else '–' end as streamen,
       t.anzahl as deine_titel,
       l.anzahl as titel_beim_streaming,
       case
         when l.titel is null            then 'unbekannt – sag mir Bescheid'
         when l.anzahl is null           then 'kein Streaming vorhanden'
         when coalesce(t.anzahl, 0) = 0  then 'noch keine Titelliste'
         when t.anzahl = l.anzahl        then 'passt'
         else 'bitte prüfen'
       end as abgleich
  from public.releases r
  left join links l on lower(btrim(l.titel)) = lower(btrim(r.titel))
  left join lateral (
    select count(*)::int as anzahl
      from regexp_split_to_table(coalesce(r.trackliste, ''), E'\n') z
     where btrim(z) <> ''
       and btrim(z) !~* '^(cd|disc|disk|dvd|blu-?ray|bonus|bonustitel|bonustracks?)\s*[0-9]*\s*:?$'
  ) t on true
 where nullif(btrim(r.cover_url), '') is not null
 order by r.typ, r.erscheinungsdatum desc nulls last;
