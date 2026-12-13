-- =====================================================================
--  UPDATE 74: Voting-Ergebnis erst nach Freigabe sichtbar
--  Nach dem Ende sehen die Fans nur „Das Ergebnis wird bald verkündet 🥁“.
--  Nur du als Admin siehst das Ergebnis schon vorher – im Adminbereich
--  unter „Votings“ gibst du es mit „🎉 Ergebnis veröffentlichen“ frei.
--  WICHTIG: vor dem Ende des Votings (So, 13.12., 23:59) ausführen!
-- =====================================================================
alter table public.votings add column if not exists ergebnis_frei boolean not null default false;

-- Ältere, schon beendete Votings bleiben sichtbar wie bisher
update public.votings set ergebnis_frei = true where ende_am < now() and not ergebnis_frei;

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
  select (rank() over (order by punkte desc, erste desc, zweite desc))::int, song, punkte, erste, zweite, dritte, nennungen
    from summe order by punkte desc, erste desc, zweite desc, nr;
$$;
revoke execute on function public.voting_ergebnis(bigint) from public;
grant execute on function public.voting_ergebnis(bigint) to anon, authenticated;

notify pgrst, 'reload schema';
select id, titel, ende_am, ergebnis_frei from public.votings order by ende_am desc;
