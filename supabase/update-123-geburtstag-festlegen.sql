-- =====================================================================
--  UPDATE 123: Geburtstag festlegen 🔒
--  • Das Datum kann nach dem Speichern nicht mehr selbst geändert werden
--    (nur die Häkchen). Korrektur macht das Team (siehe unten).
--  • Wer seinen Geburtstag entfernt, kann ihn ein Jahr lang nicht neu
--    eintragen – gespeichert wird dafür nur, DASS/WANN er entfernt wurde.
--  Enthält auch update-122 (WhatsApp-Häkchen). Mehrfach ausführbar.
-- =====================================================================
alter table public.geburtstage add column if not exists whatsapp boolean not null default false;

create table if not exists public.geburtstag_sperren (
  user_id      uuid primary key references public.profiles(id) on delete cascade,
  geloescht_am timestamptz not null default now()
);
alter table public.geburtstag_sperren enable row level security;
revoke all on public.geburtstag_sperren from anon, authenticated;
-- Einträge nach einem Jahr aufräumen (läuft bei jedem Speichern mit)
create or replace function public.geburtstag_sperren_aufraeumen() returns void language sql security definer set search_path = public as $$
  delete from public.geburtstag_sperren where geloescht_am < now() - interval '1 year';
$$;

drop function if exists public.geburtstag_speichern(int, int, boolean, boolean);
create or replace function public.geburtstag_speichern(p_tag int, p_monat int, p_fanwelt boolean, p_instagram boolean, p_whatsapp boolean default null)
returns jsonb language plpgsql security definer set search_path = public as $$
begin
  perform public.geburtstag_sperren_aufraeumen();
  if auth.uid() is null then raise exception 'Bitte melde dich an.'; end if;
  if p_tag is null or p_monat is null then
    if exists (select 1 from public.geburtstage where user_id = auth.uid()) then
      insert into public.geburtstag_sperren (user_id, geloescht_am) values (auth.uid(), now())
      on conflict (user_id) do update set geloescht_am = now();
    end if;
    delete from public.geburtstage where user_id = auth.uid();
    return null;
  end if;
  -- update-123: Datum ist nach dem Speichern festgelegt
  if exists (select 1 from public.geburtstage g where g.user_id = auth.uid() and (g.tag <> p_tag or g.monat <> p_monat)) then
    raise exception 'Dein Geburtstag ist festgelegt und kann nicht mehr geändert werden. Ist er falsch? Schreib uns an helene-fanwelt@web.de, dann korrigieren wir ihn.';
  end if;
  if not exists (select 1 from public.geburtstage where user_id = auth.uid())
     and exists (select 1 from public.geburtstag_sperren s where s.user_id = auth.uid() and s.geloescht_am > now() - interval '1 year') then
    raise exception 'Du hast deinen Geburtstag entfernt – neu eintragen geht erst ein Jahr später wieder. Bei Fragen schreib uns an helene-fanwelt@web.de.';
  end if;
  if (p_monat not between 1 and 12 or p_tag < 1
      or p_tag > (case when p_monat = 2 then 29 when p_monat in (4, 6, 9, 11) then 30 else 31 end)) then
    raise exception 'Dieses Datum gibt es nicht.';
  end if;
  insert into public.geburtstage (user_id, tag, monat, fanwelt, instagram, whatsapp)
  values (auth.uid(), p_tag, p_monat, coalesce(p_fanwelt, true), coalesce(p_instagram, false), coalesce(p_whatsapp, false))
  on conflict (user_id) do update
     set fanwelt = excluded.fanwelt, instagram = excluded.instagram,
         whatsapp = coalesce(p_whatsapp, geburtstage.whatsapp),      -- alte Seiten ohne Häkchen ändern nichts
         gesetzt_am = case when geburtstage.tag <> excluded.tag or geburtstage.monat <> excluded.monat
                           then now() else geburtstage.gesetzt_am end,
         tag = excluded.tag, monat = excluded.monat;
  return public.mein_geburtstag();
end; $$;
grant execute on function public.geburtstag_speichern(int, int, boolean, boolean, boolean) to authenticated;

-- Für das Team: Geburtstag eines Mitglieds korrigieren (nur Admins)
create or replace function public.admin_geburtstag_korrigieren(p_username text, p_tag int, p_monat int) returns text
language plpgsql security definer set search_path = public as $$
declare uid uuid;
begin
  if not public.is_admin() then raise exception 'Nur für Admins.'; end if;
  select id into uid from public.profiles where username = p_username;
  if uid is null then raise exception 'Mitglied nicht gefunden.'; end if;
  update public.geburtstage set tag = p_tag, monat = p_monat, gesetzt_am = now() where user_id = uid;
  if not found then raise exception 'Dieses Mitglied hat keinen Geburtstag eingetragen.'; end if;
  return 'Geburtstag korrigiert ✓';
end; $$;
grant execute on function public.admin_geburtstag_korrigieren(text, int, int) to authenticated;
-- Beispiel (im SQL-Editor als Admin geht auch direkt):
--   update public.geburtstage set tag = 5, monat = 3 where user_id = (select id from public.profiles where username = 'Name');

notify pgrst, 'reload schema';
select 'Geburtstage sind jetzt festgelegt 🔒' as status;
