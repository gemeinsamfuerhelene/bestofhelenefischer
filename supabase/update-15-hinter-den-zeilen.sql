-- =====================================================================
--  UPDATE 15: Rubrik „Hinter den Zeilen“ + geheimer Autoren-Fragebogen
--  Einmal im Supabase SQL-Editor ausführen. Mehrfach möglich.
--
--  1) autoren_einladungen – nur der Admin sieht sie. Jede Einladung hat einen
--     geheimen Link (Token). Nur wer den Link kennt, kann den Fragebogen
--     öffnen und ausfüllen – ohne Konto. Lesen kann ihn sonst niemand.
--  2) autoren – die veröffentlichten Beiträge der Rubrik (für Mitglieder).
-- =====================================================================

create extension if not exists pgcrypto;

-- ---------- 1) Einladungen & Antworten (nur Admin) ----------
create table if not exists public.autoren_einladungen (
  id            bigint generated always as identity primary key,
  token         uuid not null unique default gen_random_uuid(),
  name          text not null check (char_length(name) between 1 and 120),
  email         text check (char_length(email) <= 200),
  notiz         text check (char_length(notiz) <= 1000),
  gueltig_bis   timestamptz not null default now() + interval '60 days',
  geoeffnet_am  timestamptz,
  eingereicht_am timestamptz,
  antworten     jsonb not null default '{}'::jsonb,
  created_at    timestamptz not null default now()
);
revoke all on public.autoren_einladungen from anon, public;
grant select, insert, update, delete on public.autoren_einladungen to authenticated;
alter table public.autoren_einladungen enable row level security;
drop policy if exists "Nur Admin" on public.autoren_einladungen;
create policy "Nur Admin" on public.autoren_einladungen for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- Fragebogen über den geheimen Link öffnen (für Autoren, ohne Konto)
create or replace function public.fragebogen_laden(p_token uuid)
returns table (name text, antworten jsonb, eingereicht_am timestamptz)
language plpgsql security definer set search_path = public as $$
begin
  update public.autoren_einladungen e
     set geoeffnet_am = coalesce(e.geoeffnet_am, now())
   where e.token = p_token and e.gueltig_bis > now();
  return query
    select e.name, e.antworten, e.eingereicht_am
      from public.autoren_einladungen e
     where e.token = p_token and e.gueltig_bis > now();
end; $$;

-- Antworten absenden (oder später noch einmal ändern, solange der Link gilt)
create or replace function public.fragebogen_absenden(p_token uuid, p_antworten jsonb)
returns void
language plpgsql security definer set search_path = public as $$
declare
  k text;
  v jsonb;
begin
  if p_antworten is null or jsonb_typeof(p_antworten) <> 'object' then
    raise exception 'Ungültige Antworten.';
  end if;
  if length(p_antworten::text) > 40000 then
    raise exception 'Die Antworten sind zu lang. Bitte kürze sie etwas.';
  end if;
  for k, v in select * from jsonb_each(p_antworten) loop
    if k !~ '^[a-z_]{1,40}$' or jsonb_typeof(v) not in ('string', 'boolean') then
      raise exception 'Ungültige Antworten.';
    end if;
    if jsonb_typeof(v) = 'string' and char_length(v #>> '{}') > 3000 then
      raise exception 'Eine Antwort ist zu lang (höchstens 3000 Zeichen).';
    end if;
  end loop;
  if coalesce(btrim(p_antworten ->> 'name'), '') = '' or coalesce(btrim(p_antworten ->> 'songs'), '') = '' then
    raise exception 'Bitte gib deinen Namen und deinen Song an.';
  end if;
  if coalesce((p_antworten ->> 'ok_veroeffentlichen')::boolean, false) is not true then
    raise exception 'Bitte bestätige das Einverständnis zur Veröffentlichung.';
  end if;

  update public.autoren_einladungen
     set antworten = p_antworten, eingereicht_am = now()
   where token = p_token and gueltig_bis > now();
  if not found then
    raise exception 'Dieser Link ist ungültig oder abgelaufen.';
  end if;
end; $$;

revoke execute on function public.fragebogen_laden(uuid) from public;
revoke execute on function public.fragebogen_absenden(uuid, jsonb) from public;
grant execute on function public.fragebogen_laden(uuid) to anon, authenticated;
grant execute on function public.fragebogen_absenden(uuid, jsonb) to anon, authenticated;

-- ---------- 2) Veröffentlichte Beiträge der Rubrik ----------
create table if not exists public.autoren (
  id            bigint generated always as identity primary key,
  name          text not null check (char_length(name) between 1 and 120),
  rolle         text check (char_length(rolle) <= 120),
  songs         text check (char_length(songs) <= 300),
  bild_url      text,
  bildnachweis  text check (char_length(bildnachweis) <= 160),
  einleitung    text check (char_length(einleitung) <= 1500),
  interview     text check (char_length(interview) <= 40000),
  links         text check (char_length(links) <= 600),
  veroeffentlicht boolean not null default false,
  einladung_id  bigint references public.autoren_einladungen(id) on delete set null,
  created_at    timestamptz not null default now()
);
revoke all on public.autoren from anon, public;
grant select, insert, update, delete on public.autoren to authenticated;
alter table public.autoren enable row level security;
drop policy if exists "Mitglieder lesen veröffentlichte" on public.autoren;
drop policy if exists "Admin verwaltet" on public.autoren;
create policy "Mitglieder lesen veröffentlichte" on public.autoren for select to authenticated
  using (veroeffentlicht or public.is_admin());
create policy "Admin verwaltet" on public.autoren for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- ---------- 3) Statistik: neue Seite mitzählen ----------
create or replace function public.statistik_zaehlen(p_art text, p_name text) returns void
language plpgsql security definer set search_path = public as $$
declare
  n text := left(trim(coalesce(p_name, '')), 120);
begin
  if p_art = 'besuch' then
    n := 'Besuch';
  elsif p_art = 'seite' then
    if n not in ('start','news','konzerte','erlebnisse','charts','diskografie','auszeichnungen',
                 'gaestebuch','chat','hinter-den-zeilen','login','profil','impressum','datenschutz') then return; end if;
  elsif p_art = 'album' then
    if not exists (select 1 from public.releases where titel = n) then return; end if;
  elsif p_art = 'link' then
    if n not in ('Spotify','Apple Music','Offizieller Shop','Instagram','Facebook','YouTube','TikTok','Offizielle Webseite',
                 'Album kaufen','Album streamen') then return; end if;
  else
    return;
  end if;
  insert into public.statistik (tag, art, name, angemeldet, anzahl)
  values ((now() at time zone 'Europe/Berlin')::date, p_art, n, auth.uid() is not null, 1)
  on conflict (tag, art, name, angemeldet) do update set anzahl = public.statistik.anzahl + 1;
end; $$;
revoke execute on function public.statistik_zaehlen(text, text) from public;
grant execute on function public.statistik_zaehlen(text, text) to anon, authenticated;
