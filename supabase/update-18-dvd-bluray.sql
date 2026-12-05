-- =====================================================================
--  UPDATE 18: Neue Diskografie-Kategorie „DVD & Blu-ray“
--  Einmal im Supabase SQL-Editor ausführen. Mehrfach möglich.
--
--  Aufgenommen werden Veröffentlichungen, die NUR als DVD / Blu-ray
--  erschienen sind (ohne eigene CD). Konzerte, die es auch als CD gibt
--  (z. B. Farbenspiel Live – Die Tournee), stehen weiter bei den Live-Alben.
--  Cover, Titelliste & Credits trägst du wie gewohnt im Admin ein.
-- =====================================================================

-- 1) Kategorie erlauben
alter table public.releases drop constraint if exists releases_typ_check;
alter table public.releases add constraint releases_typ_check
  check (typ in ('Standard-Album','Live-Album','Kompilation','Besondere Ausgabe','Single/Maxi-CD','DVD & Blu-ray'));

-- 2) Die Video-Veröffentlichungen anlegen (nur, wenn es sie noch nicht gibt)
insert into public.releases (titel, typ, erscheinungsdatum, label)
select v.titel, 'DVD & Blu-ray', v.datum::date, v.label
  from (values
    ('So nah, so fern',                                  '2007-09-14', 'EMI'),
    ('Mut zum Gefühl – Live',                            '2008-03-14', 'EMI'),
    ('Zaubermond – Live',                                '2009-06-19', 'EMI'),
    ('Live – Zum ersten Mal mit Band und Orchester',     '2011-12-02', 'EMI'),
    ('Weihnachten – Live aus der Wiener Hofburg',        '2015-12-04', 'Polydor')
  ) as v(titel, datum, label)
 where not exists (
   select 1 from public.releases r
    where lower(regexp_replace(r.titel, '[^[:alnum:]]', '', 'g')) = lower(regexp_replace(v.titel, '[^[:alnum:]]', '', 'g'))
 );

select titel, erscheinungsdatum from public.releases where typ = 'DVD & Blu-ray' order by erscheinungsdatum;
