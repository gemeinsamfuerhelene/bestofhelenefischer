-- =====================================================================
--  UPDATE 75: News „Neu für dich“ und Archiv
--  Die Seite merkt sich, welche News ein Mitglied schon geöffnet hat –
--  im Konto, damit es auf Handy und PC gleich ist.
--  Einmal im Supabase SQL-Editor ausführen.
-- =====================================================================
create table if not exists public.news_gelesen (
  user_id    uuid   not null references auth.users(id) on delete cascade,
  news_id    bigint not null references public.news(id) on delete cascade,
  gelesen_am timestamptz not null default now(),
  primary key (user_id, news_id)
);
alter table public.news_gelesen enable row level security;

drop policy if exists "Gelesen eigene lesen" on public.news_gelesen;
create policy "Gelesen eigene lesen" on public.news_gelesen for select to authenticated using (user_id = auth.uid());
drop policy if exists "Gelesen eigene eintragen" on public.news_gelesen;
create policy "Gelesen eigene eintragen" on public.news_gelesen for insert to authenticated with check (user_id = auth.uid());
drop policy if exists "Gelesen eigene löschen" on public.news_gelesen;
create policy "Gelesen eigene löschen" on public.news_gelesen for delete to authenticated using (user_id = auth.uid());

grant select, insert, delete on public.news_gelesen to authenticated;
revoke all on public.news_gelesen from anon;

notify pgrst, 'reload schema';
select 'News-Archiv bereit ✓' as status;
