-- =====================================================================
--  UPDATE 113: Admin-Statistik „Fanwelt in Zahlen“
--  (Sammelkarten, Fanpässe, Song Contest, Newsletter, Geburtstage, Verlosung, Kugeln)
--  Nur für Admins. Darf mehrfach ausgeführt werden.
-- =====================================================================
create or replace function public.admin_fanwelt_zahlen() returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare r jsonb;
begin
  if not public.is_admin() then raise exception 'Nur für Admins'; end if;
  select jsonb_build_object(
    'mitglieder',          (select count(*) from public.profiles),
    'karten_verteilt',     (select count(*) from public.sammel_freischaltungen),
    'karten_heute',        (select count(*) from public.sammel_freischaltungen
                             where (freigeschaltet_am at time zone 'Europe/Berlin')::date = (now() at time zone 'Europe/Berlin')::date),
    'sammler',             (select count(distinct user_id) from public.sammel_freischaltungen),
    'punkte',              coalesce((select sum(punkte) from public.sammel_freischaltungen), 0),
    'karten_aktiv',        (select count(*) from public.sammelkarten where aktiv),
    'album_komplett',      (select count(*) from public.sammel_freischaltungen f join public.sammelkarten k on k.id = f.karte_id where k.code = 'album-komplett-2026'),
    'fanpass',             (select count(distinct user_id) from public.sammel_ereignisse where art = 'fanpass'),
    'newsletter',          (select count(*) from public.profiles where mitgliederinfo),
    'geburtstage',         (select count(*) from public.geburtstage),
    'kugeln',              (select count(*) from public.weihnachtskugeln),
    'verlosung',           (select count(*) from public.verlosung_teilnahmen t join public.verlosungen v on v.id = t.verlosung_id
                             where v.id = (select id from public.verlosungen order by start_am desc limit 1)),
    'hfsc_regionen',       (select count(*) from public.hfsc_regionen_mitglieder),
    'hfsc_stimmzettel',    (select count(*) from public.hfsc_stimmen),
    'top_karten', coalesce((select jsonb_agg(x order by x.n desc) from (
                     select k.titel, k.seltenheit, count(*) as n from public.sammel_freischaltungen f join public.sammelkarten k on k.id = f.karte_id
                      group by k.id, k.titel, k.seltenheit order by count(*) desc limit 5) x), '[]'::jsonb),
    'seltenste', coalesce((select jsonb_agg(x order by x.n) from (
                     select k.titel, k.seltenheit, count(f.user_id) as n from public.sammelkarten k
                       left join public.sammel_freischaltungen f on f.karte_id = k.id
                      where k.aktiv and not k.geheim and k.bedingung <> 'manuell'
                      group by k.id, k.titel, k.seltenheit order by count(f.user_id) asc, k.reihenfolge limit 5) x), '[]'::jsonb),
    'top_sammler', coalesce((select jsonb_agg(x order by x.punkte desc) from (
                     select p.username, count(*) as karten, sum(f.punkte) as punkte from public.sammel_freischaltungen f
                       join public.profiles p on p.id = f.user_id group by p.username order by sum(f.punkte) desc limit 5) x), '[]'::jsonb)
  ) into r;
  return r;
end; $$;
revoke execute on function public.admin_fanwelt_zahlen() from public, anon;
grant execute on function public.admin_fanwelt_zahlen() to authenticated;
notify pgrst, 'reload schema';
