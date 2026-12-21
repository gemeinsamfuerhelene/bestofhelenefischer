-- =====================================================================
--  UPDATE 117: Datumsfehler Ostern korrigiert 🐣
--  Ostersonntag 2027 ist der 28. März – nicht der 4. April.
--  Das Song-Contest-Finale und das Ende der Sammelalbum-Edition bleiben
--  am Sonntag, 4. April 2027; nur die falsche Bezeichnung „Ostersonntag“ fliegt raus.
--  Die geheime Osterkarte gibt es jetzt am echten Ostersonntag (28.3.).
--  Kann gefahrlos mehrmals ausgeführt werden.
-- =====================================================================

-- Sammelkarten
update public.sammelkarten set beschreibung = 'Stimme im großen Finale am 4. April ab.'
 where code = 'hfsc-finale';
update public.sammelkarten set beschreibung = replace(beschreibung, 'bis Ostersonntag, 4. April 2027', 'bis Sonntag, 4. April 2027')
 where code = 'album-komplett-2026';
update public.sammelkarten
   set beschreibung = 'Du warst am Ostersonntag in der Fanwelt.',
       gueltig_von = '2027-03-28', gueltig_bis = '2027-03-28'
 where code = 'geheim-ostern';

-- Bereits veröffentlichte News
update public.news set inhalt = replace(replace(replace(inhalt,
         'am Ostersonntag, 4. April 2027', 'am Sonntag, 4. April 2027'),
         'bis Ostersonntag, 4. April 2027', 'bis Sonntag, 4. April 2027'),
         '🐣 SAMMELN BIS OSTERN', '🌷 SAMMELN BIS ZUM 4. APRIL')
 where inhalt like '%Ostersonntag, 4. April%' or inhalt like '%SAMMELN BIS OSTERN%';

select code, beschreibung, gueltig_von, gueltig_bis from public.sammelkarten
 where code in ('hfsc-finale', 'album-komplett-2026', 'geheim-ostern');
select count(*) as news_mit_falschem_datum from public.news where inhalt like '%Ostersonntag, 4. April%';
