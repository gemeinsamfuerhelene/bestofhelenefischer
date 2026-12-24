-- =====================================================================
--  UPDATE 127: Reaktionen im Fan-Chat (❤️ 👏 😂 😍 🥳 😮 😢 🔥)
--  Jedes Mitglied kann pro Nachricht jedes Emoji einmal vergeben (antippen = an/aus).
--  Darf mehrfach ausgeführt werden.
-- =====================================================================
create table if not exists public.chat_reaktionen (
  nachricht_id bigint not null references public.chat_nachrichten(id) on delete cascade,
  user_id      uuid   not null default auth.uid() references auth.users(id) on delete cascade,   -- bewusst nicht profiles (sonst lädt der Chat nicht)
  emoji        text   not null check (emoji in ('❤️','👏','😂','😍','🥳','😮','😢','🔥')),
  created_at   timestamptz not null default now(),
  primary key (nachricht_id, user_id, emoji)
);
create index if not exists chat_reaktionen_nachricht on public.chat_reaktionen (nachricht_id);

alter table public.chat_reaktionen enable row level security;
alter table public.chat_reaktionen force row level security;

drop policy if exists "Mitglieder lesen Reaktionen" on public.chat_reaktionen;
create policy "Mitglieder lesen Reaktionen" on public.chat_reaktionen for select to authenticated using (true);

drop policy if exists "Selbst reagieren" on public.chat_reaktionen;
create policy "Selbst reagieren" on public.chat_reaktionen for insert to authenticated
  with check (user_id = auth.uid()
    and exists (select 1 from public.chat_nachrichten n where n.id = nachricht_id and n.news_id is null and n.geburtstag_von is null));

drop policy if exists "Eigene Reaktion entfernen" on public.chat_reaktionen;
create policy "Eigene Reaktion entfernen" on public.chat_reaktionen for delete to authenticated
  using (user_id = auth.uid() or public.is_admin());

grant select, insert, delete on public.chat_reaktionen to authenticated;
revoke all on public.chat_reaktionen from anon;

-- Höchstens 30 Reaktionen pro Minute und Mitglied (gegen Dauer-Antippen)
create or replace function public.chat_reaktion_bremse() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if (select count(*) from public.chat_reaktionen where user_id = new.user_id and created_at > now() - interval '1 minute') >= 30 then
    raise exception 'Kurz durchatmen – du hast gerade sehr viele Reaktionen vergeben. 😊';
  end if;
  return new;
end $$;
drop trigger if exists chat_reaktion_bremse on public.chat_reaktionen;
create trigger chat_reaktion_bremse before insert on public.chat_reaktionen for each row execute function public.chat_reaktion_bremse();

-- Live-Übertragung
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    begin
      alter publication supabase_realtime add table public.chat_reaktionen;
    exception when duplicate_object then null;
    end;
  end if;
end $$;

notify pgrst, 'reload schema';
select 'Reaktionen bereit' as status, count(*) as reaktionen from public.chat_reaktionen;
