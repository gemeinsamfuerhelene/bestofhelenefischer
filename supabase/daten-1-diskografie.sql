-- =====================================================================
--  DISKOGRAFIE: Alben (Studio, Live, Kompilationen) – Stand 4. Dezember 2026
--  Quelle: https://en.wikipedia.org/wiki/Helene_Fischer_discography
--  Einmal im Supabase SQL-Editor ausführen – NACH update-5-diskografie-kategorien.sql. Doppelte Einträge werden
--  übersprungen – die Datei kann also gefahrlos mehrfach laufen.
-- =====================================================================

insert into public.releases (titel, typ, erscheinungsdatum, label)
select v.titel, v.typ, v.datum::date, v.label from (values
  ('Von hier bis unendlich', 'Standard-Album', '2006-02-02', 'EMI'),
  ('So nah wie du', 'Standard-Album', '2007-06-29', 'EMI'),
  ('Zaubermond', 'Standard-Album', '2008-06-27', 'EMI'),
  ('So wie ich bin', 'Standard-Album', '2009-10-09', 'EMI'),
  ('Für einen Tag', 'Standard-Album', '2011-10-14', 'EMI'),
  ('Farbenspiel', 'Standard-Album', '2013-10-04', 'Polydor'),
  ('Weihnachten', 'Standard-Album', '2015-11-13', 'Polydor'),
  ('Helene Fischer', 'Standard-Album', '2017-05-12', 'Polydor'),
  ('Rausch', 'Standard-Album', '2021-10-15', 'Polydor'),
  ('Die schönsten Kinderlieder', 'Standard-Album', '2024-11-01', 'Polydor'),
  ('Die schönsten Kinderlieder – Tanzen & Feiern', 'Standard-Album', '2025-09-12', 'Polydor'),
  ('Die schönsten Kinderlieder – Winter- und Weihnachtszeit', 'Standard-Album', '2025-11-12', 'Polydor'),
  ('WIR', 'Standard-Album', '2026-12-04', null),
  ('iTunes Live aus München', 'Live-Album', '2009-10-23', 'EMI'),
  ('Best of Helene Fischer Live: So wie ich bin', 'Live-Album', '2010-12-10', 'EMI'),
  ('Für einen Tag: Live 2012', 'Live-Album', '2012-12-14', 'EMI'),
  ('Farbenspiel: Live aus dem Deutschen Theater München', 'Live-Album', '2013-11-15', 'Polydor'),
  ('Das Konzert aus dem Kesselhaus', 'Live-Album', '2017-09-08', 'Polydor'),
  ('Helene Fischer Live – Die Arena-Tournee', 'Live-Album', '2018-04-27', 'Polydor'),
  ('Helene Fischer Live – Die Stadion-Tour', 'Live-Album', '2019-08-23', 'Polydor'),
  ('Rausch Live – Das größte Konzert ungekürzt live aus München', 'Live-Album', '2022-10-21', 'Polydor'),
  ('Rausch Live – die Arena Tour', 'Live-Album', '2024-01-26', 'Polydor'),
  ('Best of Helene Fischer', 'Kompilation', '2010-06-04', 'EMI'),
  ('The English Ones', 'Kompilation', '2010-07-16', 'EMI'),
  ('Best of Live – Die schönsten Live-Momente', 'Kompilation', '2014-10-25', 'Polydor/Island'),
  ('Die Helene Fischer Show – Meine schönsten Momente (Vol. 1)', 'Kompilation', '2020-12-11', 'Polydor'),
  ('Das ultimative Best Of', 'Kompilation', '2023-05-12', 'Polydor')
) as v(titel, typ, datum, label)
where not exists (select 1 from public.releases r where r.titel = v.titel and r.typ = v.typ);

