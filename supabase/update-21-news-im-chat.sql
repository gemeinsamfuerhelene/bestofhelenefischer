-- =====================================================================
--  UPDATE 21: Neue News automatisch im Fan-Chat ankündigen („Ping“)
--  Sobald eine News veröffentlicht wird, erscheint im Fan-Chat eine
--  Hinweis-Nachricht vom Team – alle Mitglieder bekommen dann die
--  gewohnte Zahl am Menü, die Einblendung und (falls erlaubt) die
--  Browser-Benachrichtigung.
--  Einmal im Supabase SQL-Editor ausführen. Mehrfach möglich.
-- =====================================================================

alter table public.chat_nachrichten
  add column if not exists news_id bigint references public.news(id) on delete cascade;
create unique index if not exists chat_nachrichten_news_einmal on public.chat_nachrichten (news_id) where news_id is not null;

-- Mitglieder dürfen selbst keine News-Hinweise schreiben (nur der Automatismus)
drop policy if exists "Selbst schreiben" on public.chat_nachrichten;
create policy "Selbst schreiben" on public.chat_nachrichten for insert to authenticated
  with check (user_id = auth.uid() and news_id is null);

-- Spamschutz gilt nicht für News-Hinweise
create or replace function public.chat_spamschutz() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  letzte timestamptz;
  rest   int;
begin
  new.text := btrim(new.text);
  if new.news_id is not null then return new; end if;
  select max(created_at) into letzte from public.chat_nachrichten where user_id = new.user_id and news_id is null;
  if letzte is not null and letzte > now() - interval '15 seconds' then
    rest := greatest(1, ceil(15 - extract(epoch from (now() - letzte)))::int);
    raise exception 'Bitte warte noch % Sekunden, bevor du die nächste Nachricht schickst.', rest;
  end if;
  return new;
end; $$;

-- Beim Veröffentlichen einer News: Hinweis in den Chat
create or replace function public.news_im_chat() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  absender uuid;
begin
  if not coalesce(new.veroeffentlicht, false) then return new; end if;
  if tg_op = 'UPDATE' and coalesce(old.veroeffentlicht, false) then return new; end if;
  if exists (select 1 from public.chat_nachrichten where news_id = new.id) then return new; end if;

  -- Absender: wer die News veröffentlicht (Admin), sonst der erste Admin
  select id into absender from public.profiles where id = auth.uid() and is_admin;
  if absender is null then
    select id into absender from public.profiles where is_admin order by created_at limit 1;
  end if;
  if absender is null then return new; end if;

  insert into public.chat_nachrichten (user_id, text, news_id)
  values (absender, left('📰 Neue News: ' || new.titel, 500), new.id);
  return new;
end; $$;

drop trigger if exists news_im_chat on public.news;
create trigger news_im_chat after insert or update of veroeffentlicht on public.news
  for each row execute function public.news_im_chat();

-- Die Wochenend-News (update-20) nachträglich im Chat ankündigen, falls schon vorhanden
insert into public.chat_nachrichten (user_id, text, news_id)
select (select id from public.profiles where is_admin order by created_at limit 1),
       left('📰 Neue News: ' || n.titel, 500), n.id
from public.news n
where n.titel like 'Was für ein Wochenende: Das ist neu%' and n.veroeffentlicht
  and exists (select 1 from public.profiles where is_admin)
  and not exists (select 1 from public.chat_nachrichten c where c.news_id = n.id);
