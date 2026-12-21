-- =====================================================================
--  UPDATE 117: Neue Final-Termine + Datumsfehler Ostern korrigiert
--  • Song Contest: Auslosung Sa 13.3., 1. Halbfinale Di 16.3.,
--    2. Halbfinale Do 18.3., großes Finale Sa 20.3. (Shows je 20 Uhr)
--  • Ostersonntag 2027 ist der 28. März (nicht der 4. April)
--  • Sammelalbum „Edition 2026/27“ läuft weiter bis Sonntag, 4. April –
--    so bleibt nach dem Finale noch Zeit, das Album zu vervollständigen.
--  Kann gefahrlos mehrmals ausgeführt werden.
-- =====================================================================

-- 1) Fahrplan der Finalwoche
update public.hfsc_runden set start_am = '2027-03-08 00:00+01', ende_am = '2027-03-13 18:00+01', show_am = '2027-03-13 20:00+01' where nr = 10;
update public.hfsc_runden set start_am = '2027-03-14 00:00+01', ende_am = '2027-03-16 18:00+01', show_am = '2027-03-16 20:00+01' where nr = 11;
update public.hfsc_runden set start_am = '2027-03-16 22:00+01', ende_am = '2027-03-18 18:00+01', show_am = '2027-03-18 20:00+01' where nr = 12;
update public.hfsc_runden set start_am = '2027-03-18 22:00+01', ende_am = '2027-03-20 18:00+01', show_am = '2027-03-20 20:00+01' where nr = 13;

-- 2) Sammelkarten
update public.sammelkarten set beschreibung = 'Stimme im großen Finale am 20. März ab.' where code = 'hfsc-finale';
update public.sammelkarten set beschreibung = replace(beschreibung, 'bis Ostersonntag, 4. April 2027', 'bis Sonntag, 4. April 2027')
 where code = 'album-komplett-2026';
update public.sammelkarten set beschreibung = 'Du warst am Ostersonntag in der Fanwelt.', gueltig_von = '2027-03-28', gueltig_bis = '2027-03-28'
 where code = 'geheim-ostern';

-- 3) Bereits veröffentlichte News
update public.news set inhalt = replace(replace(inhalt,
         'das große Finale steigt am Ostersonntag, 4. April 2027', 'das große Finale steigt am Samstag, 20. März 2027'),
         'das große Finale steigt am Sonntag, 4. April 2027', 'das große Finale steigt am Samstag, 20. März 2027')
 where inhalt like '%große Finale steigt am%4. April 2027%';
update public.news set inhalt = replace(replace(replace(inhalt,
         'läuft bis Ostersonntag, 4. April 2027 – dem Tag des großen Song-Contest-Finales.',
         'läuft bis Sonntag, 4. April 2027 – zwei Wochen nach dem großen Song-Contest-Finale, damit ihr danach noch Zeit zum Vervollständigen habt.'),
         'läuft bis Sonntag, 4. April 2027 – dem Tag des großen Song-Contest-Finales.',
         'läuft bis Sonntag, 4. April 2027 – zwei Wochen nach dem großen Song-Contest-Finale, damit ihr danach noch Zeit zum Vervollständigen habt.'),
         '🐣 SAMMELN BIS OSTERN', '🌷 SAMMELN BIS ZUM 4. APRIL')
 where inhalt like '%4. April 2027 – dem Tag des großen%' or inhalt like '%SAMMELN BIS OSTERN%';

-- Kontrolle
select nr, titel, to_char(start_am at time zone 'Europe/Berlin', 'Dy DD.MM. HH24:MI') as start,
       to_char(ende_am at time zone 'Europe/Berlin', 'Dy DD.MM. HH24:MI') as voting_ende,
       to_char(show_am at time zone 'Europe/Berlin', 'Dy DD.MM. HH24:MI') as show
  from public.hfsc_runden where nr >= 9 order by nr;
select count(*) as news_mit_altem_datum from public.news
 where inhalt like '%Ostersonntag, 4. April%' or inhalt like '%Finale steigt am%4. April%' or inhalt like '%dem Tag des großen Song-Contest-Finales%';
