-- =====================================================================
--  GOLD & PLATIN: Auszeichnungen der Alben (Deutschland, Österreich, Schweiz)
--  Quelle: https://en.wikipedia.org/wiki/Helene_Fischer_discography (Stand der Quelle, ohne Verleihungsdatum)
--  Erst NACH daten-1-diskografie.sql ausführen. Doppelte werden übersprungen.
--  Tipp: Die offiziellen Daten findest du in der BVMI-Datenbank
--  (musikindustrie.de) und bei IFPI Austria / IFPI Schweiz.
-- =====================================================================

insert into public.auszeichnungen (release_id, land, verband, stufe, anzahl, quelle_url)
select r.id, v.land, v.verband, v.stufe, v.anzahl, 'https://en.wikipedia.org/wiki/Helene_Fischer_discography' from (values
  ('Von hier bis unendlich', 'Standard-Album', 'DE', 'BVMI', 'Gold', 5),
  ('Von hier bis unendlich', 'Standard-Album', 'AT', 'IFPI Austria', 'Platin', 1),
  ('So nah wie du', 'Standard-Album', 'DE', 'BVMI', 'Gold', 5),
  ('So nah wie du', 'Standard-Album', 'AT', 'IFPI Austria', 'Platin', 1),
  ('So nah wie du', 'Standard-Album', 'CH', 'IFPI Schweiz', 'Gold', 1),
  ('Zaubermond', 'Standard-Album', 'DE', 'BVMI', 'Platin', 2),
  ('Zaubermond', 'Standard-Album', 'AT', 'IFPI Austria', 'Platin', 2),
  ('Zaubermond', 'Standard-Album', 'CH', 'IFPI Schweiz', 'Gold', 1),
  ('So wie ich bin', 'Standard-Album', 'DE', 'BVMI', 'Gold', 3),
  ('So wie ich bin', 'Standard-Album', 'AT', 'IFPI Austria', 'Platin', 1),
  ('So wie ich bin', 'Standard-Album', 'CH', 'IFPI Schweiz', 'Gold', 1),
  ('Für einen Tag', 'Standard-Album', 'DE', 'BVMI', 'Platin', 4),
  ('Für einen Tag', 'Standard-Album', 'AT', 'IFPI Austria', 'Platin', 3),
  ('Für einen Tag', 'Standard-Album', 'CH', 'IFPI Schweiz', 'Gold', 1),
  ('Farbenspiel', 'Standard-Album', 'DE', 'BVMI', 'Platin', 13),
  ('Farbenspiel', 'Standard-Album', 'AT', 'IFPI Austria', 'Platin', 18),
  ('Farbenspiel', 'Standard-Album', 'CH', 'IFPI Schweiz', 'Platin', 4),
  ('Weihnachten', 'Standard-Album', 'DE', 'BVMI', 'Platin', 6),
  ('Weihnachten', 'Standard-Album', 'AT', 'IFPI Austria', 'Platin', 8),
  ('Weihnachten', 'Standard-Album', 'CH', 'IFPI Schweiz', 'Platin', 2),
  ('Helene Fischer', 'Standard-Album', 'DE', 'BVMI', 'Platin', 5),
  ('Helene Fischer', 'Standard-Album', 'AT', 'IFPI Austria', 'Platin', 6),
  ('Helene Fischer', 'Standard-Album', 'CH', 'IFPI Schweiz', 'Platin', 2),
  ('Rausch', 'Standard-Album', 'DE', 'BVMI', 'Platin', 2),
  ('Rausch', 'Standard-Album', 'AT', 'IFPI Austria', 'Platin', 2),
  ('Rausch', 'Standard-Album', 'CH', 'IFPI Schweiz', 'Gold', 1),
  ('Best of Helene Fischer', 'Kompilation', 'DE', 'BVMI', 'Platin', 10),
  ('Best of Helene Fischer', 'Kompilation', 'AT', 'IFPI Austria', 'Platin', 9),
  ('Best of Helene Fischer', 'Kompilation', 'CH', 'IFPI Schweiz', 'Gold', 1)
) as v(titel, typ, land, verband, stufe, anzahl)
join public.releases r on r.titel = v.titel and r.typ = v.typ
where not exists (select 1 from public.auszeichnungen a where a.release_id = r.id and a.land = v.land and a.stufe = v.stufe);

