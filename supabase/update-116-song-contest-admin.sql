-- =====================================================================
--  UPDATE 116: Song Contest – Admin-Regiepult
--  • Stimmzettel prüfen (auffällige Konten) und notfalls löschen
--  • Zeiten einer Runde ändern, Ergebnis freigeben (läuft über die
--    bestehende Admin-Schreibberechtigung auf hfsc_runden)
--  Kann gefahrlos mehrmals ausgeführt werden.
-- =====================================================================

-- Alle Stimmzettel einer Runde mit Hinweisen – nur für Admins
create or replace function public.hfsc_admin_stimmzettel(p_runde bigint) returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Nur für Admins.'; end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'user_id', s.user_id,
      'name', coalesce(p.username, 'Ohne Namen'),
      'region', s.region,
      'zeit', s.created_at,
      'konto_seit', p.created_at,
      'songs', to_jsonb(s.songs),
      -- Hinweis 1: Konto erst kurz vor der Stimme angelegt
      'neues_konto', p.created_at > s.created_at - interval '48 hours',
      -- Hinweis 2: genau gleicher Stimmzettel wie andere (alle 10 Plätze identisch)
      'gleich', (select count(*) from public.hfsc_stimmen x where x.runde_id = s.runde_id and x.user_id <> s.user_id and x.songs = s.songs)::int
    ) order by s.created_at desc)
    from public.hfsc_stimmen s left join public.profiles p on p.id = s.user_id
    where s.runde_id = p_runde), '[]'::jsonb);
end; $$;
revoke all on function public.hfsc_admin_stimmzettel(bigint) from public, anon;
grant execute on function public.hfsc_admin_stimmzettel(bigint) to authenticated;

-- Einen Stimmzettel löschen (z. B. Zweitkonto) – nur vor der Freigabe
create or replace function public.hfsc_admin_stimme_loeschen(p_runde bigint, p_user uuid) returns text
language plpgsql security definer set search_path = public as $$
declare r public.hfsc_runden;
begin
  if not public.is_admin() then raise exception 'Nur für Admins.'; end if;
  select * into r from public.hfsc_runden where id = p_runde;
  if r.abgeschlossen then raise exception 'Die Runde ist schon abgeschlossen.'; end if;
  delete from public.hfsc_stimmen where runde_id = p_runde and user_id = p_user;
  return 'Stimmzettel gelöscht.';
end; $$;
revoke all on function public.hfsc_admin_stimme_loeschen(bigint, uuid) from public, anon;
grant execute on function public.hfsc_admin_stimme_loeschen(bigint, uuid) to authenticated;

notify pgrst, 'reload schema';
select 'Song-Contest-Regiepult bereit 🎛️' as status;
