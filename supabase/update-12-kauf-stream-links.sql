-- =====================================================================
--  UPDATE 12: Kauf- & Streaming-Links für die Diskografie
--  Einmal im Supabase SQL-Editor ausführen. Mehrfach möglich.
--
--  Ausgewählt wurde jeweils die Version mit den MEISTEN Songs (Deluxe / Fan- /
--  Platin-Edition). Streaming: Apple Music. Kaufen: Amazon (CD-Ausgabe).
--
--  WICHTIG:
--   - Eingetragen wird NUR bei Veröffentlichungen, die schon ein Cover haben.
--   - Links, die du selbst schon eingetragen hast, werden NICHT überschrieben.
--   - Ganz unten zeigt dir eine Liste, was eingetragen wurde.
--
--  Hinweise zu den Versionen:
--   Von hier bis unendlich: Platin Edition / digital inkl. Friesen-Hitmedley
--   So nah wie du: Platin Edition / digital inkl. Bonustitel (15 Titel)
--   Zaubermond: Platin Edition / digital inkl. Bonustitel (17 Titel)
--   So wie ich bin: Platin Edition (14 Titel)
--   Für einen Tag: Kauf: Fan-Edition 2CD (EAN 5099968047825)
--   Farbenspiel: Version mit 18 Titeln
--   Weihnachten: Neue Deluxe-Version, 42 Titel
--   Helene Fischer: Deluxe-Version, 24 Titel
--   Rausch: Deluxe, 24 Titel
--   Die schönsten Kinderlieder: 25 Titel
--   Die schönsten Kinderlieder – Tanzen & Feiern: digital 50 Titel
--   Die schönsten Kinderlieder – Winter- und Weihnachtszeit: digital 50 Titel
--   WIR: Deluxe mit allen 20 Songs
--   iTunes Live aus München: nur digital erschienen
--   Best of Helene Fischer Live: So wie ich bin: 2CD / digital 41 Titel
--   Für einen Tag: Live 2012: digital 32 Titel
--   Farbenspiel: Live aus dem Deutschen Theater München: digital 27 Titel
--   Das Konzert aus dem Kesselhaus: digital 28 Titel
--   Helene Fischer Live – Die Stadion-Tour: 2CD
--   Rausch Live – Das größte Konzert ungekürzt live aus München: 2CD + DVD + Blu-ray
--   Rausch Live – die Arena Tour: digital 27 Titel
--   Best of Helene Fischer: Bonus Edition, 32 Titel
--   Best of Live – Die schönsten Live-Momente: nicht bei Apple Music gefunden
--   Die Helene Fischer Show – Meine schönsten Momente (Vol. 1): 2CD Deluxe, 40 Songs
--   Das ultimative Best Of: 20-Jahre-Tour-Edition, 24 Titel
-- =====================================================================

-- Spalten für die Links anlegen (falls update-7 noch nicht ausgeführt wurde)
alter table public.releases
  add column if not exists kauf_url   text,
  add column if not exists stream_url text;

with links(titel, kauf, stream) as (values
  ('Von hier bis unendlich', 'https://www.amazon.de/s?k=Helene+Fischer+Von+hier+bis+unendlich+Platin+Edition&i=popular', 'https://music.apple.com/de/album/von-hier-bis-unendlich/1544488434'),
  ('So nah wie du', 'https://www.amazon.de/s?k=Helene+Fischer+So+nah+wie+du+Platin+Edition&i=popular', 'https://music.apple.com/de/album/so-nah-wie-du/1544488857'),
  ('Zaubermond', 'https://www.amazon.de/s?k=Helene+Fischer+Zaubermond+Platin+Edition&i=popular', 'https://music.apple.com/de/album/zaubermond/1544490364'),
  ('So wie ich bin', 'https://www.amazon.de/s?k=Helene+Fischer+So+wie+ich+bin+Platin+Edition&i=popular', 'https://music.apple.com/de/album/so-wie-ich-bin/1544489964'),
  ('Für einen Tag', 'https://www.amazon.de/s?k=5099968047825&i=popular', 'https://music.apple.com/de/album/f%C3%BCr-einen-tag/1544490125'),
  ('Farbenspiel', 'https://www.amazon.de/s?k=Helene+Fischer+Farbenspiel+Special+Edition+Bonustitel&i=popular', 'https://music.apple.com/de/album/farbenspiel/6809509217'),
  ('Weihnachten', 'https://www.amazon.de/s?k=0602557079364&i=popular', 'https://music.apple.com/de/album/weihnachten/1441545546'),
  ('Helene Fischer', 'https://www.amazon.de/s?k=0602557456615&i=popular', 'https://music.apple.com/de/album/helene-fischer-deluxe-version/1441541107'),
  ('Rausch', 'https://www.amazon.de/s?k=0602438290789&i=popular', 'https://music.apple.com/de/album/rausch-deluxe/1582796363'),
  ('Die schönsten Kinderlieder', 'https://www.amazon.de/s?k=Helene+Fischer+Die+sch%C3%B6nsten+Kinderlieder+CD&i=popular', 'https://music.apple.com/de/album/die-sch%C3%B6nsten-kinderlieder/1769362558'),
  ('Die schönsten Kinderlieder – Tanzen & Feiern', 'https://www.amazon.de/s?k=Helene+Fischer+Die+sch%C3%B6nsten+Kinderlieder+Tanzen+Feiern&i=popular', 'https://music.apple.com/de/album/die-sch%C3%B6nsten-kinderlieder-tanzen-feiern/1830500000'),
  ('Die schönsten Kinderlieder – Winter- und Weihnachtszeit', 'https://www.amazon.de/s?k=Helene+Fischer+Die+sch%C3%B6nsten+Kinderlieder+Winter-+und+Weihnachtszeit&i=popular', 'https://music.apple.com/de/album/die-sch%C3%B6nsten-kinderlieder-winter-und-weihnachtszeit/1850760214'),
  ('WIR', 'https://www.amazon.de/s?k=Helene+Fischer+Wir+Limitierte+Deluxe+Edition&i=popular', 'https://music.apple.com/de/album/wir/6824513570'),
  ('iTunes Live aus München', null, 'https://music.apple.com/de/album/itunes-live-aus-m%C3%BCnchen/716743518'),
  ('Best of Helene Fischer Live: So wie ich bin', 'https://www.amazon.de/s?k=5099994905724&i=popular', 'https://music.apple.com/de/album/best-of-live-so-wie-ich-bin-die-tournee/713486847'),
  ('Für einen Tag: Live 2012', 'https://www.amazon.de/s?k=Helene+Fischer+F%C3%BCr+einen+Tag+Live+2012+2CD&i=popular', 'https://music.apple.com/de/album/f%C3%BCr-einen-tag-live-2012/716787088'),
  ('Farbenspiel: Live aus dem Deutschen Theater München', 'https://www.amazon.de/s?k=Helene+Fischer+Farbenspiel+Live+aus+dem+Deutschen+Theater+M%C3%BCnchen&i=popular', 'https://music.apple.com/de/album/farbenspiel-live-aus-dem-deutschen-theater-m%C3%BCnchen/1441542304'),
  ('Das Konzert aus dem Kesselhaus', 'https://www.amazon.de/s?k=Helene+Fischer+Das+Konzert+aus+dem+Kesselhaus+CD&i=popular', 'https://music.apple.com/de/album/helene-fischer-das-konzert-aus-dem-kesselhaus/1441546804'),
  ('Helene Fischer Live – Die Arena-Tournee', 'https://www.amazon.de/s?k=Helene+Fischer+Live+Die+Arena-Tournee+2CD&i=popular', 'https://music.apple.com/de/album/helene-fischer-live-die-arena-tournee/1441541401'),
  ('Helene Fischer Live – Die Stadion-Tour', 'https://www.amazon.de/s?k=0602508332050&i=popular', 'https://music.apple.com/de/album/helene-fischer-die-stadion-tour-live/1479700316'),
  ('Rausch Live – Das größte Konzert ungekürzt live aus München', 'https://www.amazon.de/s?k=0602448248558&i=popular', 'https://music.apple.com/de/album/rausch-live/1649951070'),
  ('Rausch Live – die Arena Tour', 'https://www.amazon.de/s?k=Helene+Fischer+Rausch+Live+die+Arena+Tour&i=popular', 'https://music.apple.com/de/album/rausch-live-die-arena-tour/1726011664'),
  ('Best of Helene Fischer', 'https://www.amazon.de/s?k=Best+of+Helene+Fischer+Platin+Edition&i=popular', 'https://music.apple.com/de/album/best-of-helene-fischer-bonus-edition/1439012962'),
  ('The English Ones', 'https://www.amazon.de/s?k=Helene+Fischer+The+English+Ones+CD&i=popular', 'https://music.apple.com/de/album/the-english-ones/714027387'),
  ('Best of Live – Die schönsten Live-Momente', 'https://www.amazon.de/s?k=Helene+Fischer+Best+of+Live+Die+sch%C3%B6nsten+Live-Momente&i=popular', null),
  ('Die Helene Fischer Show – Meine schönsten Momente (Vol. 1)', 'https://www.amazon.de/s?k=0602435251530&i=popular', 'https://music.apple.com/de/album/die-helene-fischer-show-meine-sch%C3%B6nsten-momente-vol-1/1537957071'),
  ('Das ultimative Best Of', 'https://www.amazon.de/s?k=Helene+Fischer+Das+ultimative+Best+Of+20+Jahre+Tour+Edition&i=popular', 'https://music.apple.com/de/album/best-of-das-ultimative-die-20-jahre-tour-edition/6775877843')
)
update public.releases r
   set kauf_url   = coalesce(nullif(btrim(r.kauf_url), ''), l.kauf),
       stream_url = coalesce(nullif(btrim(r.stream_url), ''), l.stream)
  from links l
 where lower(btrim(r.titel)) = lower(btrim(l.titel))
   and nullif(btrim(r.cover_url), '') is not null;

-- Übersicht: Alle Veröffentlichungen MIT Cover und ihre Links
select titel,
       case when nullif(kauf_url, '')   is not null then '✓' else '–' end as kaufen,
       case when nullif(stream_url, '') is not null then '✓' else '–' end as streamen
  from public.releases
 where nullif(btrim(cover_url), '') is not null
 order by erscheinungsdatum desc nulls last;
