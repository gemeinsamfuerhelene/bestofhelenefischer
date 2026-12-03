-- =====================================================================
--  UPDATE 3: TV-Termine
--  Einmal im Supabase SQL-Editor ausführen (nach update-2).
-- =====================================================================
create table if not exists public.tv_termine (
  id            bigint generated always as identity primary key,
  datum         date not null,
  uhrzeit       text,                       -- z. B. 20:15
  sender        text not null,              -- z. B. ZDF, ORF 2, SRF 1
  sendung       text not null,              -- z. B. Die Helene Fischer Show
  art           text check (art in ('Auftritt','Eigene Show','Interview','Dokumentation','Wiederholung','Sonstiges')),  -- freiwillig
  hinweis       text,
  mediathek_url text,
  created_at    timestamptz not null default now()
);
create index if not exists tv_termine_datum on public.tv_termine (datum);

grant select on public.tv_termine to authenticated;
grant insert, update, delete on public.tv_termine to authenticated;
revoke all on public.tv_termine from anon;

alter table public.tv_termine enable row level security;
drop policy if exists "Mitglieder lesen" on public.tv_termine;
drop policy if exists "Admins schreiben" on public.tv_termine;
create policy "Mitglieder lesen" on public.tv_termine for select to authenticated using (true);
create policy "Admins schreiben" on public.tv_termine for all to authenticated
  using (public.is_admin()) with check (public.is_admin());
