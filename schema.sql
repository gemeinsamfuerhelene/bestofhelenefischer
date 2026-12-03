-- =====================================================================
--  Helene Fischer Fanwelt – Datenbank-Schema für Supabase
--  Einmal komplett im Supabase SQL-Editor ausführen.
-- =====================================================================

-- ---------- Profile (zu jedem Login gehört ein Profil) ----------------
create table public.profiles (
  id            uuid primary key references auth.users(id) on delete cascade,
  username      text unique check (char_length(username) between 2 and 30),
  lieblingssong text check (char_length(lieblingssong) <= 100),
  bio           text check (char_length(bio) <= 1000),
  is_admin      boolean not null default false,
  created_at    timestamptz not null default now()
);

-- Hilfsfunktion: Ist der aktuell angemeldete Nutzer Admin?
create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select is_admin from public.profiles where id = auth.uid()), false);
$$;

-- Profil automatisch anlegen, sobald sich jemand registriert
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  begin
    insert into public.profiles (id, username)
    values (new.id, left(nullif(trim(new.raw_user_meta_data->>'username'), ''), 30));
  exception when unique_violation or check_violation then
    insert into public.profiles (id) values (new.id);   -- Name vergeben/ungültig -> ohne Namen
  end;
  return new;
end; $$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------- Inhalte, die nur Admins pflegen ---------------------------
create table public.news (
  id              bigint generated always as identity primary key,
  titel           text not null,
  inhalt          text not null,
  bild_url        text,
  veroeffentlicht boolean not null default true,
  created_at      timestamptz not null default now()
);

create table public.konzerte (
  id         bigint generated always as identity primary key,
  datum      date not null,
  uhrzeit    text,
  stadt      text not null,
  location   text,
  land       text default 'Deutschland',
  tour       text,
  ticket_url text,
  hinweis    text,
  created_at timestamptz not null default now()
);

-- Diskografie
create table public.releases (
  id                bigint generated always as identity primary key,
  titel             text not null,
  typ               text not null check (typ in ('Studioalbum','Livealbum','Kompilation','Weihnachtsalbum','Single','DVD/Blu-ray','Sonstiges')),
  erscheinungsdatum date,
  label             text,
  cover_url         text,
  beschreibung      text,
  trackliste        text,          -- ein Titel pro Zeile
  created_at        timestamptz not null default now()
);

-- Chartplatzierungen
create table public.chartplatzierungen (
  id         bigint generated always as identity primary key,
  release_id bigint references public.releases(id) on delete set null,
  titel      text not null,
  typ        text not null check (typ in ('Album','Single')),
  land       text not null default 'DE',
  chart      text default 'Offizielle Deutsche Charts',
  position   int  not null check (position > 0),
  datum      date not null,                 -- Chartwoche
  wochen     int  check (wochen >= 0),      -- Wochen in den Charts
  hinweis    text,
  created_at timestamptz not null default now()
);

-- Gold- & Platin-Datenbank
create table public.auszeichnungen (
  id         bigint generated always as identity primary key,
  release_id bigint not null references public.releases(id) on delete cascade,
  land       text not null default 'DE',
  verband    text default 'BVMI',
  stufe      text not null check (stufe in ('Gold','Platin','Diamant')),
  anzahl     smallint not null default 1 check (anzahl >= 1),   -- z. B. 3 = 3× Platin
  datum      date,
  einheiten  int,
  quelle_url text,
  created_at timestamptz not null default now()
);

-- Werbung (Banner mit Klickzähler)
create table public.werbung (
  id         bigint generated always as identity primary key,
  titel      text not null,
  bild_url   text,
  ziel_url   text not null,
  platz      text not null default 'oben' check (platz in ('oben','unten')),
  aktiv      boolean not null default true,
  klicks     int not null default 0,
  created_at timestamptz not null default now()
);

-- ---------- Inhalte von Fans ------------------------------------------
create table public.konzert_berichte (
  id          bigint generated always as identity primary key,
  konzert_id  bigint references public.konzerte(id) on delete set null,
  user_id     uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  titel       text not null check (char_length(titel) between 3 and 120),
  text        text not null check (char_length(text) between 10 and 5000),
  bewertung   smallint not null check (bewertung between 1 and 5),
  freigegeben boolean not null default true,
  created_at  timestamptz not null default now()
);

create table public.berichte_bilder (
  id         bigint generated always as identity primary key,
  bericht_id bigint not null references public.konzert_berichte(id) on delete cascade,
  user_id    uuid not null default auth.uid(),
  pfad       text not null,
  created_at timestamptz not null default now()
);

create table public.gaestebuch (
  id         bigint generated always as identity primary key,
  user_id    uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  nachricht  text not null check (char_length(nachricht) between 2 and 2000),
  sichtbar   boolean not null default true,
  created_at timestamptz not null default now()
);

create index on public.konzerte (datum);
create index on public.konzert_berichte (konzert_id, created_at desc);
create index on public.berichte_bilder (bericht_id);
create index on public.chartplatzierungen (datum desc);
create index on public.auszeichnungen (release_id);

-- ---------- Zugriffsrechte (Data API) ---------------------------------
grant usage on schema public to anon, authenticated;
grant select on all tables in schema public to anon, authenticated;
grant insert, update, delete on all tables in schema public to authenticated;
grant usage on all sequences in schema public to authenticated;
-- Nutzer dürfen sich NICHT selbst zum Admin machen:
revoke update on public.profiles from authenticated;
grant update (username, lieblingssong, bio) on public.profiles to authenticated;
revoke insert, delete on public.profiles from authenticated;

-- ---------- Row Level Security ----------------------------------------
alter table public.profiles enable row level security;
create policy "Profile sind öffentlich" on public.profiles for select using (true);
create policy "Eigenes Profil bearbeiten" on public.profiles for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid());

-- Admin-Tabellen: alle lesen, nur Admins schreiben
do $$
declare t text;
begin
  foreach t in array array['konzerte','releases','chartplatzierungen','auszeichnungen'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('create policy "Öffentlich lesen" on public.%I for select using (true)', t);
    execute format('create policy "Admins schreiben" on public.%I for all to authenticated using (public.is_admin()) with check (public.is_admin())', t);
  end loop;
end $$;

alter table public.news enable row level security;
create policy "Veröffentlichte News lesen" on public.news for select using (veroeffentlicht or public.is_admin());
create policy "Admins schreiben" on public.news for all to authenticated using (public.is_admin()) with check (public.is_admin());

alter table public.werbung enable row level security;
create policy "Aktive Werbung lesen" on public.werbung for select using (aktiv or public.is_admin());
create policy "Admins schreiben" on public.werbung for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- Fan-Berichte
alter table public.konzert_berichte enable row level security;
create policy "Berichte lesen" on public.konzert_berichte for select
  using (freigegeben or user_id = auth.uid() or public.is_admin());
create policy "Eigene Berichte schreiben" on public.konzert_berichte for insert to authenticated
  with check (user_id = auth.uid() and freigegeben);
create policy "Admins moderieren" on public.konzert_berichte for update to authenticated
  using (public.is_admin()) with check (public.is_admin());
create policy "Eigene oder als Admin löschen" on public.konzert_berichte for delete to authenticated
  using (user_id = auth.uid() or public.is_admin());

alter table public.berichte_bilder enable row level security;
create policy "Bilder sichtbarer Berichte" on public.berichte_bilder for select
  using (exists (select 1 from public.konzert_berichte b where b.id = bericht_id));
create policy "Bilder zu eigenem Bericht" on public.berichte_bilder for insert to authenticated
  with check (user_id = auth.uid() and exists (
    select 1 from public.konzert_berichte b where b.id = bericht_id and b.user_id = auth.uid()));
create policy "Eigene oder als Admin löschen" on public.berichte_bilder for delete to authenticated
  using (user_id = auth.uid() or public.is_admin());

-- Gästebuch
alter table public.gaestebuch enable row level security;
create policy "Gästebuch lesen" on public.gaestebuch for select
  using (sichtbar or user_id = auth.uid() or public.is_admin());
create policy "Eintrag schreiben" on public.gaestebuch for insert to authenticated
  with check (user_id = auth.uid() and sichtbar);
create policy "Admins moderieren" on public.gaestebuch for update to authenticated
  using (public.is_admin()) with check (public.is_admin());
create policy "Eigene oder als Admin löschen" on public.gaestebuch for delete to authenticated
  using (user_id = auth.uid() or public.is_admin());

-- ---------- Werbe-Klickzähler -----------------------------------------
create or replace function public.werbung_klick(ad_id bigint) returns void
language sql security definer set search_path = public as $$
  update public.werbung set klicks = klicks + 1 where id = ad_id and aktiv;
$$;
revoke execute on function public.werbung_klick(bigint) from public;
grant execute on function public.werbung_klick(bigint) to anon, authenticated;

-- ---------- Speicher für Bilder ---------------------------------------
-- fanbilder: Fotos der Fans (jeder nur in seinen eigenen Ordner)
-- medien:    Cover, News-Bilder, Werbebanner (nur Admins)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
  ('fanbilder', 'fanbilder', true, 5242880, array['image/jpeg','image/png','image/webp']),
  ('medien',    'medien',    true, 5242880, array['image/jpeg','image/png','image/webp','image/gif'])
on conflict (id) do nothing;

create policy "Fanbilder hochladen (eigener Ordner)" on storage.objects for insert to authenticated
  with check (bucket_id = 'fanbilder' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "Fanbilder löschen (eigene oder Admin)" on storage.objects for delete to authenticated
  using (bucket_id = 'fanbilder' and ((storage.foldername(name))[1] = auth.uid()::text or public.is_admin()));
create policy "Medien hochladen (Admin)" on storage.objects for insert to authenticated
  with check (bucket_id = 'medien' and public.is_admin());
create policy "Medien löschen (Admin)" on storage.objects for delete to authenticated
  using (bucket_id = 'medien' and public.is_admin());
