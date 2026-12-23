-- =====================================================================
--  UPDATE 122: Geburtstage – drittes Häkchen „Im WhatsApp-Kanal gratulieren“ 💬
--  Mitglieder entscheiden selbst; im Admin-Reiter erscheint eine eigene Spalte.
--  Mehrfach ausführbar.
-- =====================================================================
alter table public.geburtstage add column if not exists whatsapp boolean not null default false;

create or replace function public.mein_geburtstag() returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object('tag', tag, 'monat', monat, 'fanwelt', fanwelt, 'instagram', instagram, 'whatsapp', whatsapp,
                            'heute', public.hat_geburtstag(user_id))
    from public.geburtstage where user_id = auth.uid();
$$;
grant execute on function public.mein_geburtstag() to authenticated;

drop function if exists public.geburtstag_speichern(int, int, boolean, boolean);
create or replace function public.geburtstag_speichern(p_tag int, p_monat int, p_fanwelt boolean, p_instagram boolean, p_whatsapp boolean default null)
returns jsonb language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'Bitte melde dich an.'; end if;
  if p_tag is null or p_monat is null then
    delete from public.geburtstage where user_id = auth.uid();
    return null;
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

create or replace function public.geburtstage_admin(p_tage int default 31) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare heute date := (now() at time zone 'Europe/Berlin')::date;
begin
  if not public.is_admin() then raise exception 'Nur für Admins.'; end if;
  return (
    select coalesce(jsonb_agg(x order by x->>'in_tagen' collate "C", (x->>'username')), '[]'::jsonb) from (
      select jsonb_build_object(
               'username', p.username, 'instagram_name', p.instagram, 'tag', g.tag, 'monat', g.monat,
               'fanwelt', g.fanwelt, 'instagram', g.instagram, 'whatsapp', g.whatsapp,
               'in_tagen', lpad(d.in_tagen::text, 3, '0')) as x
        from public.geburtstage g join public.profiles p on p.id = g.user_id,
        lateral (
          select min(((make_date(j, g.monat, case when g.monat = 2 and g.tag = 29
                         and not (j % 4 = 0 and (j % 100 <> 0 or j % 400 = 0)) then 28 else g.tag end)) - heute)) as in_tagen
            from generate_series(extract(year from heute)::int, extract(year from heute)::int + 1) j
           where make_date(j, g.monat, case when g.monat = 2 and g.tag = 29
                   and not (j % 4 = 0 and (j % 100 <> 0 or j % 400 = 0)) then 28 else g.tag end) >= heute
        ) d
       where (g.fanwelt or g.instagram or g.whatsapp) and d.in_tagen <= p_tage
    ) s);
end; $$;
grant execute on function public.geburtstage_admin(int) to authenticated;

notify pgrst, 'reload schema';
select 'WhatsApp-Häkchen bei Geburtstagen bereit 💬' as status;
