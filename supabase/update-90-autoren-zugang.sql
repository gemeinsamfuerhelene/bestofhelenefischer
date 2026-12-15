-- =====================================================================
--  UPDATE 90: Autoren-Zugang für „Hinter den Zeilen“ ✒️
--
--  • Autorinnen und Autoren bekommen über ihren persönlichen Link
--    (login.html?autor=<code>) ein Fanwelt-Konto mit der Rolle „Autor/in“.
--  • Im Autorenbereich füllen sie den Fragebogen aus, laden ihr Foto hoch,
--    sehen die Vorschau und veröffentlichen ihren Beitrag selbst.
--  • Sie entscheiden selbst, ob sie in der Mitgliederliste erscheinen und ob
--    ihr Fanwelt-Profil im Beitrag verlinkt wird.
--  • Der Admin kann jeden Beitrag jederzeit wieder offline nehmen.
--
--  Darf mehrfach ausgeführt werden.
-- =====================================================================

-- 1) Rolle + Verknüpfungen
alter table public.profiles add column if not exists ist_autor boolean not null default false;
alter table public.autoren_einladungen add column if not exists user_id uuid references public.profiles(id) on delete set null;
create unique index if not exists autoren_einladungen_user_key on public.autoren_einladungen (user_id) where user_id is not null;
alter table public.autoren add column if not exists user_id uuid references public.profiles(id) on delete set null;
create unique index if not exists autoren_user_key on public.autoren (user_id) where user_id is not null;
alter table public.autoren add column if not exists konto_zeigen boolean not null default false;
alter table public.autoren add column if not exists aktualisiert_am timestamptz;

-- Autoren sehen ihren eigenen Beitrag auch als Entwurf
drop policy if exists "Autor liest eigenen Beitrag" on public.autoren;
create policy "Autor liest eigenen Beitrag" on public.autoren for select to authenticated using (user_id = auth.uid());

-- Wer bin ich? (Name aus dem Link für die Login-Seite – auch für Gäste)
create or replace function public.autor_link_info(p_token uuid) returns text
language sql stable security definer set search_path = public as $$
  select name from public.autoren_einladungen
   where token = p_token and gueltig_bis > now() and (user_id is null or user_id = auth.uid());
$$;
grant execute on function public.autor_link_info(uuid) to anon, authenticated;

-- 2) Mit dem Link Autor/in werden (nach Registrierung bzw. Anmeldung)
create or replace function public.autor_werden(p_token uuid) returns boolean
language plpgsql security definer set search_path = public as $$
declare
  uid uuid := auth.uid(); e public.autoren_einladungen%rowtype;
begin
  if uid is null then raise exception 'Bitte melde dich zuerst an.'; end if;
  select * into e from public.autoren_einladungen where token = p_token and gueltig_bis > now() for update;
  if not found then raise exception 'Dieser Autoren-Link ist ungültig oder abgelaufen. Bitte melde dich bei uns.'; end if;
  if e.user_id is not null and e.user_id <> uid then raise exception 'Dieser Autoren-Link wurde schon mit einem anderen Konto verbunden.'; end if;
  if exists (select 1 from public.autoren_einladungen where user_id = uid and id <> e.id) then
    raise exception 'Dein Konto ist bereits mit einem anderen Autoren-Link verbunden.';
  end if;

  update public.autoren_einladungen set user_id = uid, geoeffnet_am = coalesce(geoeffnet_am, now()) where id = e.id;
  update public.profiles set ist_autor = true where id = uid;

  -- Beitrag anlegen bzw. einen schon übernommenen Beitrag dem Konto zuordnen
  if not exists (select 1 from public.autoren where user_id = uid) then
    if exists (select 1 from public.autoren where einladung_id = e.id and user_id is null) then
      update public.autoren set user_id = uid where id = (select min(id) from public.autoren where einladung_id = e.id and user_id is null);
    else
      insert into public.autoren (name, veroeffentlicht, einladung_id, user_id) values (e.name, false, e.id, uid);
    end if;
  end if;
  return true;
end; $$;
grant execute on function public.autor_werden(uuid) to authenticated;

-- Registrierung über den Autoren-Link: sofort verbinden (auch wenn die Bestätigungs-Mail auf einem anderen Gerät geöffnet wird)
create or replace function public.autor_bei_registrierung() returns trigger
language plpgsql security definer set search_path = public as $$
declare tok text; e public.autoren_einladungen%rowtype;
begin
  select raw_user_meta_data ->> 'autor' into tok from auth.users where id = new.id;
  if tok is null or tok !~* '^[0-9a-f-]{36}$' then return new; end if;
  select * into e from public.autoren_einladungen where token = tok::uuid and gueltig_bis > now() and user_id is null for update;
  if not found then return new; end if;
  update public.autoren_einladungen set user_id = new.id, geoeffnet_am = coalesce(geoeffnet_am, now()) where id = e.id;
  update public.profiles set ist_autor = true where id = new.id;
  if exists (select 1 from public.autoren where einladung_id = e.id and user_id is null) then
    update public.autoren set user_id = new.id where id = (select min(id) from public.autoren where einladung_id = e.id and user_id is null);
  else
    insert into public.autoren (name, veroeffentlicht, einladung_id, user_id) values (e.name, false, e.id, new.id);
  end if;
  return new;
exception when others then return new;   -- die Registrierung darf daran nie scheitern
end; $$;
drop trigger if exists autor_bei_registrierung on public.profiles;
create trigger autor_bei_registrierung after insert on public.profiles
  for each row execute function public.autor_bei_registrierung();

-- 3) Mein Autorenbereich laden
create or replace function public.mein_autorenbereich() returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare uid uuid := auth.uid();
begin
  if uid is null then raise exception 'Bitte melde dich an.'; end if;
  if not exists (select 1 from public.profiles where id = uid and (ist_autor or is_admin)) then return null; end if;
  return jsonb_build_object(
    'antworten', coalesce((select antworten from public.autoren_einladungen where user_id = uid), '{}'::jsonb),
    'beitrag', (select to_jsonb(a) from public.autoren a where a.user_id = uid),
    'in_mitgliederliste', (select in_mitgliederliste from public.profiles where id = uid),
    'nummer', (select mitgliedsnummer from public.profiles where id = uid));
end; $$;
grant execute on function public.mein_autorenbereich() to authenticated;

-- 4) Speichern (und auf Wunsch veröffentlichen) – alles in einem Schritt
create or replace function public.autor_speichern(p_antworten jsonb, p_beitrag jsonb, p_veroeffentlichen boolean) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  uid uuid := auth.uid(); k text; v jsonb; bild text; aid bigint;
begin
  if uid is null or not exists (select 1 from public.profiles where id = uid and ist_autor) then
    raise exception 'Nur für Autorinnen und Autoren.';
  end if;
  -- Antworten prüfen (gleiche Regeln wie der Fragebogen)
  if p_antworten is null or jsonb_typeof(p_antworten) <> 'object' or length(p_antworten::text) > 40000 then
    raise exception 'Die Antworten sind ungültig oder zu lang.';
  end if;
  for k, v in select * from jsonb_each(p_antworten) loop
    if k !~ '^[a-z_]{1,40}$' or jsonb_typeof(v) not in ('string', 'boolean') then raise exception 'Ungültige Antworten.'; end if;
    if jsonb_typeof(v) = 'string' and char_length(v #>> '{}') > 3000 then raise exception 'Eine Antwort ist zu lang (höchstens 3000 Zeichen).'; end if;
  end loop;

  update public.autoren_einladungen set antworten = p_antworten, eingereicht_am = now() where user_id = uid;

  -- Foto nur aus dem eigenen Ordner im Medien-Speicher
  bild := nullif(btrim(p_beitrag ->> 'bild_url'), '');
  if bild is not null and position('/storage/v1/object/public/medien/autoren/' || uid::text || '/' in bild) = 0 then
    raise exception 'Das Foto konnte nicht zugeordnet werden – bitte lade es noch einmal hoch.';
  end if;

  if p_veroeffentlichen then
    if coalesce(btrim(p_antworten ->> 'name'), '') = '' or coalesce(btrim(p_antworten ->> 'songs'), '') = '' then
      raise exception 'Bitte gib deinen Namen und deinen Song an.';
    end if;
    if coalesce((p_antworten ->> 'ok_veroeffentlichen')::boolean, false) is not true then
      raise exception 'Bitte bestätige das Einverständnis zur Veröffentlichung.';
    end if;
    if bild is not null and coalesce(btrim(p_beitrag ->> 'bildnachweis'), '') = '' then
      raise exception 'Bitte gib den Bildnachweis für dein Foto an.';
    end if;
  end if;

  select id into aid from public.autoren where user_id = uid;
  if aid is null then
    insert into public.autoren (name, user_id, einladung_id, veroeffentlicht)
    values (coalesce(nullif(btrim(p_antworten ->> 'name'), ''), 'Autor/in'), uid,
            (select id from public.autoren_einladungen where user_id = uid), false) returning id into aid;
  end if;

  update public.autoren set
    name         = left(coalesce(nullif(btrim(p_antworten ->> 'name'), ''), name), 120),
    rolle        = left(nullif(btrim(p_antworten ->> 'rolle'), ''), 120),
    songs        = left(nullif(btrim(p_antworten ->> 'songs'), ''), 300),
    einleitung   = left(nullif(btrim(p_beitrag ->> 'einleitung'), ''), 1500),
    interview    = left(coalesce(p_beitrag ->> 'interview', ''), 40000),
    links        = case when coalesce((p_antworten ->> 'ok_links')::boolean, false) then left(nullif(btrim(p_antworten ->> 'links'), ''), 600) end,
    bild_url     = bild,
    bildnachweis = left(nullif(btrim(p_beitrag ->> 'bildnachweis'), ''), 160),
    konto_zeigen = coalesce((p_beitrag ->> 'konto_zeigen')::boolean, false),
    veroeffentlicht = case when p_veroeffentlichen then true else veroeffentlicht end,
    aktualisiert_am = now()
  where id = aid;

  if p_beitrag ? 'in_mitgliederliste' then
    update public.profiles set in_mitgliederliste = coalesce((p_beitrag ->> 'in_mitgliederliste')::boolean, true) where id = uid;
  end if;
  return (select to_jsonb(a) from public.autoren a where a.id = aid);
end; $$;
grant execute on function public.autor_speichern(jsonb, jsonb, boolean) to authenticated;

-- Beitrag selbst wieder offline nehmen
create or replace function public.autor_zurueckziehen() returns void
language sql security definer set search_path = public as $$
  update public.autoren set veroeffentlicht = false, aktualisiert_am = now() where user_id = auth.uid();
$$;
grant execute on function public.autor_zurueckziehen() to authenticated;

-- 5) Fotos: Autoren dürfen in ihren eigenen Ordner medien/autoren/<id>/ hochladen
drop policy if exists "Autoren laden eigenes Foto hoch" on storage.objects;
create policy "Autoren laden eigenes Foto hoch" on storage.objects for insert to authenticated
  with check (bucket_id = 'medien' and (storage.foldername(name))[1] = 'autoren' and (storage.foldername(name))[2] = auth.uid()::text
              and exists (select 1 from public.profiles where id = auth.uid() and ist_autor));
drop policy if exists "Autoren löschen eigenes Foto" on storage.objects;
create policy "Autoren löschen eigenes Foto" on storage.objects for delete to authenticated
  using (bucket_id = 'medien' and (storage.foldername(name))[1] = 'autoren' and (storage.foldername(name))[2] = auth.uid()::text);

-- 6) Abzeichen „Autor/in“ in Mitgliederliste und Steckbrief
do $$
declare d text; f regprocedure;
begin
  foreach f in array array['public.mitglieder_liste()'::regprocedure, 'public.mitglied_steckbrief(uuid,bigint)'::regprocedure] loop
    d := pg_get_functiondef(f);
    if position('''autor''' in d) = 0 and position('''team'', p.is_admin,' in d) > 0 then
      execute replace(d, '''team'', p.is_admin,', '''team'', p.is_admin, ''autor'', p.ist_autor,');
    end if;
  end loop;
end $$;

notify pgrst, 'reload schema';
