-- =====================================================================
--  UPDATE 83: Live-Zähler „Noch X von 300 Gründungsplätzen frei“
--  Für Gäste auf Startseite und Anmeldeseite. Zählt automatisch runter.
--  Einmal im Supabase SQL-Editor ausführen.
-- =====================================================================
create or replace function public.gruendungsplaetze()
returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'mitglieder', (select count(*) from public.profiles),
    -- Die Karte hängt an der Mitgliedsnummer (#0001–#0300). Nummern werden nie neu vergeben,
    -- deshalb zählt die höchste vergebene Nummer – nicht die Anzahl der Konten.
    'naechste', coalesce((select max(mitgliedsnummer) from public.profiles), 0) + 1,
    'frei', greatest(0, 300 - coalesce((select max(mitgliedsnummer) from public.profiles), 0)),
    'grenze', 300);
$$;
revoke all on function public.gruendungsplaetze() from public;
grant execute on function public.gruendungsplaetze() to anon, authenticated;

notify pgrst, 'reload schema';
select public.gruendungsplaetze();
