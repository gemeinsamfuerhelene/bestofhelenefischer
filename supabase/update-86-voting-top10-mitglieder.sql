-- =====================================================================
--  UPDATE 86: Voting-Ergebnis – die Top 10 nur für Mitglieder
--  Gäste sehen auf der Voting-Seite nur die Plätze 11 bis 20.
--  Darf mehrfach ausgeführt werden.
-- =====================================================================
create or replace function public.voting_ergebnis(p_voting bigint)
returns table (platz int, song text, punkte int, erste int, zweite int, dritte int, nennungen int)
language sql stable security definer set search_path = public as $$
  with v as (select * from public.votings where id = p_voting and now() >= ende_am and (ergebnis_frei or public.is_admin())),
  stimmen as (
    select s.platz1 as song, 3 as p, 1 as e, 0 as z, 0 as d from public.voting_stimmen s, v where s.voting_id = v.id
    union all
    select s.platz2, 2, 0, 1, 0 from public.voting_stimmen s, v where s.voting_id = v.id
    union all
    select s.platz3, 1, 0, 0, 1 from public.voting_stimmen s, v where s.voting_id = v.id
  ), summe as (
    select so.song, coalesce(sum(st.p), 0)::int as punkte, coalesce(sum(st.e), 0)::int as erste,
           coalesce(sum(st.z), 0)::int as zweite, coalesce(sum(st.d), 0)::int as dritte,
           count(st.song)::int as nennungen, so.nr
      from v, public.voting_songs(v.id) so
      left join stimmen st on lower(st.song) = lower(so.song)
     group by so.song, so.nr
  )
  , rangliste as (
    select (rank() over (order by punkte desc, erste desc, zweite desc))::int as platz, song, punkte, erste, zweite, dritte, nennungen, nr
      from summe
  )
  -- Gäste (nicht angemeldet) bekommen nur die Plätze 11 bis 20 – die Top 10 gibt's nur für Mitglieder
  select platz, song, punkte, erste, zweite, dritte, nennungen
    from rangliste
   where auth.uid() is not null or platz > 10
   order by punkte desc, erste desc, zweite desc, nr;
$$;
revoke execute on function public.voting_ergebnis(bigint) from public;
grant execute on function public.voting_ergebnis(bigint) to anon, authenticated;

notify pgrst, 'reload schema';
