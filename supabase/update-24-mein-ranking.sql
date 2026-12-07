-- =====================================================================
--  UPDATE 24: „Mein Ranking“ – deine persönliche Top 20 (nur für Admins)
--  Einmal im Supabase SQL-Editor ausführen. Mehrfach möglich.
--  Pro Album (bzw. „Alle Studioalben“) wird deine Reihenfolge gespeichert.
--  Niemand außer Admins kann die Rankings lesen oder ändern.
-- =====================================================================
create table if not exists public.admin_rankings (
  album       text primary key,
  songs       jsonb not null default '[]'::jsonb,
  updated_at  timestamptz not null default now()
);
alter table public.admin_rankings enable row level security;

drop policy if exists "Nur Admins" on public.admin_rankings;
create policy "Nur Admins" on public.admin_rankings for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

revoke all on public.admin_rankings from anon;
grant select, insert, update, delete on public.admin_rankings to authenticated;
