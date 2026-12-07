-- =====================================================================
--  UPDATE 30: Abgegebene Voting-Stimmen sind endgültig
--  Einmal im Supabase SQL-Editor ausführen. Mehrfach möglich.
--  Nach dem Abgeben kann niemand seine Stimme mehr ändern oder zurückziehen.
--  (Wer schon abgestimmt hat, behält seine Stimme genau so.)
-- =====================================================================
drop policy if exists "Eigene Stimme ändern" on public.voting_stimmen;
drop policy if exists "Eigene Stimme zurückziehen" on public.voting_stimmen;
revoke update, delete on public.voting_stimmen from authenticated, anon;

-- Kontrolle: so viele Mitglieder haben schon abgestimmt
select v.titel, count(s.*) as stimmen
  from public.votings v left join public.voting_stimmen s on s.voting_id = v.id
 group by v.titel;
