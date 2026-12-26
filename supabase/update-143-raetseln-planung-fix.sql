-- =====================================================================
--  UPDATE 143: Korrektur – Admin-Planung von WIR RÄTSELN (Fehler beim Anzeigen)
--  Einmal im Supabase SQL-Editor ausführen.
-- =====================================================================
-- ---------- Admin: Planung der nächsten Tage ----------
create or replace function public.admin_raetsel_planung()
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare heute date := public.raetsel_heute();
begin
  if not public.is_admin() then raise exception 'Nur für Admins'; end if;
  return jsonb_build_object(
    'heute', heute,
    'tage', coalesce((select jsonb_agg(jsonb_build_object('datum', g.d, 'id', t.id, 'wort', t.wort, 'kategorie', t.kategorie, 'info', t.info,
        'doppelt', t.wort is not null and exists (select 1 from public.raetsel_tage x where x.wort = t.wort and x.id <> t.id),
        'spieler', (select count(*) from public.raetsel_spiele s where s.tag_id = t.id),
        'geloest', (select count(*) from public.raetsel_spiele s where s.tag_id = t.id and s.geloest)) order by g.d)
      from (select d0::date as d from generate_series((heute - 3)::timestamp, (heute + 30)::timestamp, interval '1 day') as x(d0)) g
      left join public.raetsel_tage t on t.datum = g.d), '[]'::jsonb),
    'fehlend_14', (select count(*) from generate_series(heute::timestamp, (heute + 13)::timestamp, interval '1 day') as g(d)
                    where not exists (select 1 from public.raetsel_tage t where t.datum = g.d::date)),
    'woerter', (select count(*) from public.raetsel_woerter));
end $$;

select 'Planung repariert ✓' as status;
