-- =====================================================================
--  UPDATE 17: Zwei fehlende Live-Alben zur „Farbenspiel“-Tournee
--  Einmal im Supabase SQL-Editor ausführen. Mehrfach möglich –
--  es wird nur angelegt, was es noch nicht gibt.
--
--  - Farbenspiel Live – Die Tournee (Live in Hamburg 2014), erschienen 05.12.2014
--  - Farbenspiel Live – Die Stadion-Tournee (Live aus dem Olympiastadion Berlin 2015),
--    erschienen 04.09.2015
--  Titelliste, Cover, Auszeichnungen & Credits trägst du wie gewohnt im Admin ein.
-- =====================================================================
alter table public.releases
  add column if not exists kauf_url   text,
  add column if not exists stream_url text;

insert into public.releases (titel, typ, erscheinungsdatum, label, kauf_url, stream_url)
select v.titel, 'Live-Album', v.datum::date, 'Polydor', v.kauf, v.stream
  from (values
    ('Farbenspiel Live – Die Tournee', '2014-12-05',
     'https://www.amazon.de/s?k=0602547110411&i=popular',
     'https://music.apple.com/de/search?term=Helene%20Fischer%20Farbenspiel%20Live%20Die%20Tournee'),
    ('Farbenspiel Live – Die Stadion-Tournee', '2015-09-04',
     'https://www.amazon.de/s?k=0602547539052&i=popular',
     'https://music.apple.com/de/search?term=Helene%20Fischer%20Farbenspiel%20Live%20Die%20Stadion-Tournee')
  ) as v(titel, datum, kauf, stream)
 where not exists (
   select 1 from public.releases r
    where lower(replace(replace(r.titel, '–', '-'), ' ', '')) = lower(replace(replace(v.titel, '–', '-'), ' ', ''))
 );

select titel, typ, erscheinungsdatum from public.releases
 where titel ilike 'Farbenspiel%' order by erscheinungsdatum;
