-- =====================================================================
--  UPDATE 136: 📺 Offizielle YouTube-Videos (nur nach Klick)
--  • News können YouTube-Videos enthalten (Feld „YouTube-Videos“, ein Link pro Zeile)
--  • Startseiten-Kachel „Neu auf Helenes YouTube-Kanal“ (Admin → Inhalte → YouTube-Kachel)
--  Einmal im Supabase SQL-Editor ausführen. Darf mehrfach ausgeführt werden.
-- =====================================================================
alter table public.news add column if not exists youtube_urls text check (char_length(youtube_urls) <= 2000);

create table if not exists public.video_kachel (
  id         smallint primary key default 1 check (id = 1),
  aktiv      boolean not null default false,
  titel      text not null default 'Neu auf Helenes YouTube-Kanal' check (char_length(titel) <= 80),
  text       text check (char_length(text) <= 300),
  video_urls text check (char_length(video_urls) <= 2000),   -- einzelne Videos (ein Link pro Zeile) – haben Vorrang
  kanal_id   text check (kanal_id ~ '^UC[A-Za-z0-9_-]{22}$'), -- sonst: automatisch die neuesten Uploads des Kanals
  kanal_url  text,
  bis        date,
  geaendert_am timestamptz not null default now()
);
insert into public.video_kachel (id, text, kanal_url)
values (1, 'Die schönsten Momente aus der Helene Fischer Show – direkt vom offiziellen Kanal. 💛', null)
on conflict (id) do nothing;
alter table public.video_kachel enable row level security;
grant select on public.video_kachel to anon, authenticated;
grant update on public.video_kachel to authenticated;
drop policy if exists "Kachel lesen" on public.video_kachel;
create policy "Kachel lesen" on public.video_kachel for select to anon, authenticated
  using ((aktiv and (bis is null or bis >= (now() at time zone 'Europe/Berlin')::date)) or public.is_admin());
drop policy if exists "Kachel bearbeiten" on public.video_kachel;
create policy "Kachel bearbeiten" on public.video_kachel for update to authenticated using (public.is_admin()) with check (public.is_admin());

notify pgrst, 'reload schema';
select aktiv, titel, kanal_url from public.video_kachel;
