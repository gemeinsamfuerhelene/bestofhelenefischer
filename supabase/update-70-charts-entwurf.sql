-- =====================================================================
--  UPDATE 70: Chart-Einträge als Entwurf
--  „Für nächste Woche kopieren“ legt die neue Woche als ENTWURF an –
--  unsichtbar für die Fans, bis du Platz und Bewegung eingetragen
--  und den Haken „Entwurf“ entfernt hast.
--  Einmal im Supabase SQL-Editor ausführen.
-- =====================================================================
alter table public.chartplatzierungen add column if not exists entwurf boolean not null default false;
notify pgrst, 'reload schema';
select 'Chart-Entwürfe bereit ✓' as status;
