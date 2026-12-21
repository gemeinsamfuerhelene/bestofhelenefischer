-- =====================================================================
--  UPDATE 118: Song Contest – Ergebnis-Show als LIVE-Veranstaltung 🔴
--  • Die Punkte gibt es erst ab Showbeginn (z. B. 20:00 Uhr) – auch wenn
--    du die Runde schon vorher freigibst. So startet die Show bei allen
--    gleichzeitig, und niemand kann vorher spicken.
--  • Die Qualifikanten erscheinen auf der Contest-Seite erst 15 Minuten
--    nach Showbeginn (wenn die Live-Show vorbei ist).
--  Kann gefahrlos mehrmals ausgeführt werden.
-- =====================================================================

create or replace function public.hfsc_auswertung(p_runde bigint) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare
  r public.hfsc_runden;
  ergebnis jsonb;
begin
  select * into r from public.hfsc_runden where id = p_runde;
  if r.id is null then return null; end if;
  -- update-118: erst ab Showbeginn (Live-Show um 20 Uhr) – vorher auch nicht, wenn schon freigegeben
  if not public.is_admin() and not (r.ergebnis_frei and now() >= greatest(r.ende_am, coalesce(r.show_am, r.ende_am))) then
    raise exception 'Das Ergebnis gibt es erst in der Show.';
  end if;

  with st as (select * from public.hfsc_stimmen where runde_id = p_runde),
  -- Regionen mit weniger als 5 Stimmzetteln mit dem Nachbarn zusammenlegen
  anzahl as (select region, count(*) n from st group by region),
  jury_name as (
    select a.region,
           case when a.n >= 5 then a.region
                when public.hfsc_partner(a.region) is not null
                     and a.n + coalesce((select n from anzahl b where b.region = public.hfsc_partner(a.region)), 0) >= 5
                  then least(a.region, public.hfsc_partner(a.region)) || ' & ' || greatest(a.region, public.hfsc_partner(a.region))
                else 'Weitere Regionen' end as jury
      from anzahl a
  ),
  -- Paare nur bilden, wenn auch der Partner klein ist; sonst schließt sich die kleine Region dem großen Partner an
  jury_fix as (
    select j.region,
           case when j.jury like '% & %' and (select n from anzahl where region = public.hfsc_partner(j.region)) >= 5
                then public.hfsc_partner(j.region) else j.jury end as jury
      from jury_name j
  ),
  roh as (   -- Punkte jedes Stimmzettels
    select st.region, s.song, public.hfsc_punkte(s.pos::int) as p
      from st, unnest(st.songs) with ordinality as s(song, pos)
  ),
  jury_summe as (
    select jf.jury, roh.song, sum(roh.p) as p, count(*) filter (where roh.p = 12) as zwoelfer
      from roh join jury_fix jf on jf.region = roh.region group by jf.jury, roh.song
  ),
  jury_rang as (
    select jury, song, p, row_number() over (partition by jury order by p desc, zwoelfer desc, song) as rang
      from jury_summe
  ),
  jury_punkte as (
    select jury, song, public.hfsc_punkte(rang::int) as punkte from jury_rang where rang <= 10
  ),
  juries as (select distinct jury from jury_punkte),
  tele_roh as (select song, sum(p) as p from roh group by song),
  tele_gesamt as (select coalesce(sum(p), 0) as summe from tele_roh),
  jury_gesamt as (select coalesce(sum(punkte), 0) as summe from jury_punkte),
  songs as (select song, album from public.hfsc_songs(p_runde)),
  tabelle as (
    select s.song, s.album,
           coalesce((select sum(punkte) from jury_punkte jp where jp.song = s.song), 0)::int as jury,
           coalesce(round((select p from tele_roh t where t.song = s.song) * (select summe from jury_gesamt)
                          / nullif((select summe from tele_gesamt), 0)), 0)::int as tele,
           coalesce((select count(*) from roh where roh.song = s.song and roh.p = 12), 0)::int as zwoelfer
      from songs s
  ),
  platziert as (
    select *, jury + tele as gesamt,
           row_number() over (order by jury + tele desc, tele desc, zwoelfer desc, song) as platz
      from tabelle
  )
  select jsonb_build_object(
    'runde', to_jsonb(r),
    'stimmzettel', (select count(*) from st),
    'songs', coalesce((select jsonb_agg(jsonb_build_object('song', song, 'album', album, 'jury', jury, 'tele', tele,
                         'gesamt', gesamt, 'platz', platz, 'weiter', platz <= r.qualifikanten) order by platz) from platziert), '[]'::jsonb),
    'jurys', coalesce((select jsonb_agg(jsonb_build_object('jury', j.jury,
                         'punkte', (select jsonb_agg(jsonb_build_object('song', jp.song, 'punkte', jp.punkte) order by jp.punkte)
                                      from jury_punkte jp where jp.jury = j.jury)) order by j.jury) from juries j), '[]'::jsonb)
  ) into ergebnis;
  return ergebnis;
end; $$;
grant execute on function public.hfsc_auswertung(bigint) to anon, authenticated;

drop policy if exists "Alle lesen" on public.hfsc_qualifikanten;
create policy "Alle lesen" on public.hfsc_qualifikanten for select to anon, authenticated
  using (exists (select 1 from public.hfsc_runden r where r.id = runde_id and r.ergebnis_frei
                   and now() >= coalesce(r.show_am, r.ende_am) + interval '15 minutes') or public.is_admin());

notify pgrst, 'reload schema';
select 'Live-Show bereit 🔴' as status;
