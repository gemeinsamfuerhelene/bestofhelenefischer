-- =====================================================================
--  UPDATE 5: Diskografie mit 5 Kategorien + Mitwirkende & Credits
--  Einmal im Supabase SQL-Editor ausführen (nach update-4).
--  Kann gefahrlos mehrfach ausgeführt werden.
-- =====================================================================

-- Neue Felder
alter table public.releases
  add column if not exists mitwirkende text,   -- eine Person pro Zeile, z. B. "Jean Frankfurter – Produktion"
  add column if not exists credits     text;   -- z. B. "℗ 2013 Polydor, a division of Universal Music GmbH"

-- Alte Kategorien auf die neuen 5 Kategorien umstellen
alter table public.releases drop constraint if exists releases_typ_check;
update public.releases set typ = case typ
  when 'Studioalbum'     then 'Standard-Album'
  when 'Weihnachtsalbum' then 'Standard-Album'
  when 'Livealbum'       then 'Live-Album'
  when 'Single'          then 'Single/Maxi-CD'
  when 'DVD/Blu-ray'     then 'Besondere Ausgabe'
  when 'Sonstiges'       then 'Besondere Ausgabe'
  else typ end;
alter table public.releases add constraint releases_typ_check
  check (typ in ('Standard-Album','Live-Album','Kompilation','Besondere Ausgabe','Single/Maxi-CD'));
