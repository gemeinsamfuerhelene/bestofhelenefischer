-- =====================================================================
--  UPDATE 93: Fix Fan-Chat („Da ist leider etwas schiefgelaufen“)
--  Der Chat liest jetzt auch das Autoren-Abzeichen – diese Spalte muss
--  (wie Name und Team-Kennzeichen) für Mitglieder lesbar sein.
-- =====================================================================
grant select (ist_autor) on public.profiles to authenticated;
notify pgrst, 'reload schema';
