-- =====================================================================
--  UPDATE 100: Geburtstage in der Fanwelt 🎂
--  - Mitglieder tragen freiwillig Tag + Monat ein (kein Jahr)
--  - eigene Zustimmung: Fan-Chat/Startseite/Steckbrief  bzw.  Instagram
--  - automatische Gratulation im Fan-Chat, Kachel auf der Startseite,
--    🎂 in Mitgliederliste und Steckbrief, Liste im Admin-Bereich
--  - Sammelkarte „Happy Birthday“ am eigenen Geburtstag
--  Einmal im Supabase SQL-Editor ausführen. Mehrfach möglich.
-- =====================================================================

-- 1) Tabelle – nur über die Funktionen unten erreichbar
create table if not exists public.geburtstage (
  user_id     uuid primary key references public.profiles(id) on delete cascade,
  tag         smallint not null check (tag between 1 and 31),
  monat       smallint not null check (monat between 1 and 12),
  fanwelt     boolean not null default true,    -- Fan-Chat, Startseite, Steckbrief
  instagram   boolean not null default false,   -- Gratulation auf Instagram
  gesetzt_am  timestamptz not null default now(),
  check (tag <= case when monat = 2 then 29 when monat in (4, 6, 9, 11) then 30 else 31 end)
);
alter table public.geburtstage enable row level security;
revoke all on public.geburtstage from anon, authenticated;

-- Wer feiert heute? (deutsche Zeit; 29.02. wird in normalen Jahren am 28.02. gefeiert)
create or replace function public.hat_geburtstag(p_user uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.geburtstage g,
         lateral (select (now() at time zone 'Europe/Berlin')::date as heute) h
     where g.user_id = p_user
       and g.monat = extract(month from h.heute)
       and (g.tag = extract(day from h.heute)
            or (g.monat = 2 and g.tag = 29 and extract(day from h.heute) = 28
                and extract(day from (date_trunc('month', h.heute) + interval '1 month - 1 day')) = 28)));
$$;
revoke execute on function public.hat_geburtstag(uuid) from public, anon, authenticated;

-- 2) Eigenen Geburtstag lesen / speichern / löschen
create or replace function public.mein_geburtstag() returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object('tag', tag, 'monat', monat, 'fanwelt', fanwelt, 'instagram', instagram,
                            'heute', public.hat_geburtstag(user_id))
    from public.geburtstage where user_id = auth.uid();
$$;
grant execute on function public.mein_geburtstag() to authenticated;

create or replace function public.geburtstag_speichern(p_tag int, p_monat int, p_fanwelt boolean, p_instagram boolean)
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
  insert into public.geburtstage (user_id, tag, monat, fanwelt, instagram)
  values (auth.uid(), p_tag, p_monat, coalesce(p_fanwelt, true), coalesce(p_instagram, false))
  on conflict (user_id) do update
     set fanwelt = excluded.fanwelt, instagram = excluded.instagram,
         -- wer das Datum ändert, startet die Wartezeit für die Sammelkarte neu
         gesetzt_am = case when geburtstage.tag <> excluded.tag or geburtstage.monat <> excluded.monat
                           then now() else geburtstage.gesetzt_am end,
         tag = excluded.tag, monat = excluded.monat;
  return public.mein_geburtstag();
end; $$;
grant execute on function public.geburtstag_speichern(int, int, boolean, boolean) to authenticated;

-- 3) Wer hat heute Geburtstag? (nur Mitglieder, nur mit Zustimmung)
create or replace function public.geburtstage_heute() returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', p.id, 'username', p.username) order by p.username), '[]'::jsonb)
    from public.geburtstage g join public.profiles p on p.id = g.user_id
   where auth.uid() is not null and g.fanwelt and public.hat_geburtstag(g.user_id);
$$;
grant execute on function public.geburtstage_heute() to authenticated;

-- 4) Gratulation im Fan-Chat (einmal pro Person und Tag; ausgelöst beim ersten Seitenaufruf des Tages)
-- (bewusst KEIN Verweis auf profiles, sonst wird die Abfrage profiles(...) im Chat mehrdeutig)
alter table public.chat_nachrichten add column if not exists geburtstag_von uuid;
alter table public.chat_nachrichten drop constraint if exists chat_nachrichten_geburtstag_von_fkey;
alter table public.chat_nachrichten add constraint chat_nachrichten_geburtstag_von_fkey
  foreign key (geburtstag_von) references auth.users(id) on delete cascade;
create table if not exists public.geburtstag_gruesse (
  user_id uuid not null references public.profiles(id) on delete cascade,
  datum   date not null,
  primary key (user_id, datum)
);
alter table public.geburtstag_gruesse enable row level security;
revoke all on public.geburtstag_gruesse from anon, authenticated;

drop policy if exists "Selbst schreiben" on public.chat_nachrichten;
create policy "Selbst schreiben" on public.chat_nachrichten for insert to authenticated
  with check (user_id = auth.uid() and news_id is null and geburtstag_von is null);

create or replace function public.chat_spamschutz() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  letzte timestamptz;
  rest   int;
begin
  new.text := btrim(new.text);
  if new.news_id is not null or new.geburtstag_von is not null then return new; end if;
  select max(created_at) into letzte from public.chat_nachrichten
   where user_id = new.user_id and news_id is null and geburtstag_von is null;
  if letzte is not null and letzte > now() - interval '15 seconds' then
    rest := greatest(1, ceil(15 - extract(epoch from (now() - letzte)))::int);
    raise exception 'Bitte warte noch % Sekunden, bevor du die nächste Nachricht schickst.', rest;
  end if;
  return new;
end; $$;

create or replace function public.geburtstag_tick() returns int
language plpgsql security definer set search_path = public as $$
declare
  heute date := (now() at time zone 'Europe/Berlin')::date;
  absender uuid;
  g record;
  n int := 0;
begin
  if auth.uid() is null then return 0; end if;
  select id into absender from public.profiles where is_admin order by created_at limit 1;
  if absender is null then return 0; end if;
  for g in
    select p.id, p.username from public.geburtstage b join public.profiles p on p.id = b.user_id
     where b.fanwelt and public.hat_geburtstag(b.user_id)
       and not exists (select 1 from public.geburtstag_gruesse x where x.user_id = b.user_id and x.datum = heute)
  loop
    insert into public.geburtstag_gruesse (user_id, datum) values (g.id, heute) on conflict do nothing;
    if found then
      insert into public.chat_nachrichten (user_id, text, geburtstag_von)
      values (absender, left('🎂 Heute hat ' || g.username || ' Geburtstag! Alles Liebe und Gute – lasst uns gemeinsam gratulieren! 🥳', 500), g.id);
      n := n + 1;
    end if;
  end loop;
  return n;
end; $$;
grant execute on function public.geburtstag_tick() to authenticated;

-- 5) Admin: kommende Geburtstage (für Instagram-Posts)
create or replace function public.geburtstage_admin(p_tage int default 31) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare heute date := (now() at time zone 'Europe/Berlin')::date;
begin
  if not public.is_admin() then raise exception 'Nur für Admins.'; end if;
  return (
    select coalesce(jsonb_agg(x order by x->>'in_tagen' collate "C", (x->>'username')), '[]'::jsonb) from (
      select jsonb_build_object(
               'username', p.username, 'instagram_name', p.instagram, 'tag', g.tag, 'monat', g.monat,
               'fanwelt', g.fanwelt, 'instagram', g.instagram,
               'in_tagen', lpad(d.in_tagen::text, 3, '0')) as x
        from public.geburtstage g join public.profiles p on p.id = g.user_id,
        lateral (
          select min(((make_date(j, g.monat, case when g.monat = 2 and g.tag = 29
                         and not (j % 4 = 0 and (j % 100 <> 0 or j % 400 = 0)) then 28 else g.tag end)) - heute)) as in_tagen
            from generate_series(extract(year from heute)::int, extract(year from heute)::int + 1) j
           where make_date(j, g.monat, case when g.monat = 2 and g.tag = 29
                   and not (j % 4 = 0 and (j % 100 <> 0 or j % 400 = 0)) then 28 else g.tag end) >= heute
        ) d
       where (g.fanwelt or g.instagram) and d.in_tagen <= p_tage
    ) s);
end; $$;
grant execute on function public.geburtstage_admin(int) to authenticated;

create or replace function public.geburtstage_anzahl() returns int
language sql stable security definer set search_path = public as $$
  select case when public.is_admin() then (select count(*)::int from public.geburtstage) end;
$$;
grant execute on function public.geburtstage_anzahl() to authenticated;

-- 6) 🎂 in Mitgliederliste und Steckbrief
do $$
declare d text; f regprocedure;
begin
  foreach f in array array['public.mitglieder_liste()'::regprocedure, 'public.mitglied_steckbrief(uuid,bigint)'::regprocedure] loop
    d := pg_get_functiondef(f);
    if position('''geburtstag''' in d) = 0 and position('''team'', p.is_admin,' in d) > 0 then
      execute replace(d, '''team'', p.is_admin,',
        '''team'', p.is_admin, ''geburtstag'', (public.hat_geburtstag(p.id) and exists (select 1 from public.geburtstage gb where gb.user_id = p.id and gb.fanwelt)),');
    end if;
  end loop;
end $$;

-- 7) Sammelkarte „Happy Birthday“ – am eigenen Geburtstag, wenn das Datum seit mind. 7 Tagen eingetragen ist
create or replace function public.sammel_fortschritt(p_user uuid) returns jsonb
language sql stable security definer set search_path = public as $$
  select public.sammel_fortschritt_basis(p_user) || jsonb_build_object(
    'eingeladen', (select count(*) from public.einladungen where einlader_id = p_user and status = 'bestaetigt' and eingeladener_id is not null),
    'eingeladen_worden', (select count(*) from public.einladungen where eingeladener_id = p_user and status = 'bestaetigt'),
    'geburtstag', case when public.hat_geburtstag(p_user)
                        and exists (select 1 from public.geburtstage where user_id = p_user and gesetzt_am <= now() - interval '7 days')
                       then 1 else 0 end);
$$;

alter table public.sammelkarten drop constraint if exists sammelkarten_bedingung;
alter table public.sammelkarten add constraint sammelkarten_bedingung check (bedingung in (
  'registriert','mitglied_tage','fanpass_nummer','besuchstage','besuch_serie','besuch_im_zeitraum','toplisten','voting',
  'erlebnisse','touren','chat','gaestebuch','profil','manuell','topliste_album','topliste_geteilt_album','lieblingssong_album',
  'voting_album','tour','quiz','edition_komplett','seiten','news','artikel','steckbriefe','fanpass','nachteule','fruehaufsteher',
  'wochenende','chattage','steckbrief_komplett','lieblingssongs','hof_platz','eingeladen','eingeladen_worden','geburtstag'));

update public.sammelkarten set titel = 'Happy Birthday', untertitel = 'Dein Geburtstag in der Fanwelt',
       beschreibung = 'Heute ist dein Tag! Die ganze Fanwelt feiert mit dir – alles Liebe zum Geburtstag und ganz viele Momente voller Musik. 🎂',
       bedingung = 'geburtstag', bedingung_wert = 1, punkte = 75, seltenheit = 'Episch',
       bedingung_text = 'Am eigenen Geburtstag die Fanwelt besuchen (Geburtstag im Profil mind. 7 Tage vorher eingetragen)',
       bild_url = 'img/karten/geburtstag.svg',
       kategorie_id = (select id from public.sammel_kategorien where name = 'Gemeinsam WIR')
 where code = 'geburtstag';
insert into public.sammelkarten (code, titel, untertitel, beschreibung, kategorie_id, bedingung, bedingung_wert, punkte, seltenheit, bild_url, reihenfolge, bedingung_text)
select 'geburtstag', 'Happy Birthday', 'Dein Geburtstag in der Fanwelt',
       'Heute ist dein Tag! Die ganze Fanwelt feiert mit dir – alles Liebe zum Geburtstag und ganz viele Momente voller Musik. 🎂',
       (select id from public.sammel_kategorien where name = 'Gemeinsam WIR'), 'geburtstag', 1, 75, 'Episch',
       'img/karten/geburtstag.svg', 1060,
       'Am eigenen Geburtstag die Fanwelt besuchen (Geburtstag im Profil mind. 7 Tage vorher eingetragen)'
 where not exists (select 1 from public.sammelkarten where code = 'geburtstag');

notify pgrst, 'reload schema';
select 'Geburtstage bereit 🎂' as status, (select count(*) from public.sammelkarten where code = 'geburtstag') as karte;
