-- =====================================================================
--  UPDATE 66: Hall of Fame zählt alle Punkte des Monats
--  Bisher fehlten im Monats- und Jahresranking die rückwirkend
--  geschenkten Karten – dadurch wich der Punktestand vom Sammelalbum ab.
--  Jetzt zählt jede Karte in dem Monat, in dem sie ins Album kam.
--  Einmal im Supabase SQL-Editor ausführen. (Nach update-59 und update-60.)
-- =====================================================================

create or replace function public.hof_punkte(p_art text, p_stichtag date)
returns table (user_id uuid, punkte bigint, karten bigint, zuletzt timestamptz)
language sql stable security definer set search_path = public as $$
  with grenzen as (
    select case p_art when 'monat' then date_trunc('month', p_stichtag)::date
                      when 'jahr'  then date_trunc('year',  p_stichtag)::date end as von,
           case p_art when 'monat' then (date_trunc('month', p_stichtag) + interval '1 month')::date
                      when 'jahr'  then (date_trunc('year',  p_stichtag) + interval '1 year')::date end as bis
  ), ereignisse as (
    select f.user_id, f.punkte::bigint as punkte, 1 as karte, f.freigeschaltet_am as zeit
      from public.sammel_freischaltungen f, grenzen g
     where p_art = 'ewig' or ((f.freigeschaltet_am at time zone 'Europe/Berlin')::date >= g.von
                          and (f.freigeschaltet_am at time zone 'Europe/Berlin')::date <  g.bis)
    union all
    select c.user_id, c.punkte::bigint, 0, c.created_at
      from public.sammel_korrekturen c, grenzen g
     where p_art = 'ewig' or ((c.created_at at time zone 'Europe/Berlin')::date >= g.von
                          and (c.created_at at time zone 'Europe/Berlin')::date <  g.bis)
  )
  select user_id, sum(punkte), sum(karte), max(zeit) from ereignisse group by user_id;
$$;
revoke execute on function public.hof_punkte(text, date) from public, anon, authenticated;

select 'Hall of Fame zählt jetzt alle Punkte ✓' as status;
