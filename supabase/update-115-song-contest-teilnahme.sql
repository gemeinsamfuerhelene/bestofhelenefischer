-- =====================================================================
--  UPDATE 115: Song Contest – Zähler „Schon X Mitglieder haben abgestimmt“
--  Verrät nur die ANZAHL der Stimmzettel einer Runde – keine Punkte,
--  keinen Zwischenstand. Lesbar für angemeldete Mitglieder.
--  Kann gefahrlos mehrmals ausgeführt werden.
-- =====================================================================

create or replace function public.hfsc_teilnahme(p_runde bigint) returns int
language sql stable security definer set search_path = public as $$
  select count(*)::int from public.hfsc_stimmen where runde_id = p_runde;
$$;
revoke all on function public.hfsc_teilnahme(bigint) from public, anon;
grant execute on function public.hfsc_teilnahme(bigint) to authenticated;

notify pgrst, 'reload schema';
select 'Song-Contest-Zähler bereit 🗳️' as status;
