-- =====================================================================
--  UPDATE 10: Fan-Chat – 15 Sekunden Wartezeit & Chat nur für Mitglieder
--  Einmal im Supabase SQL-Editor ausführen (nach update-9). Mehrfach möglich.
-- =====================================================================

-- 1) Spamschutz: höchstens 1 Nachricht alle 15 Sekunden je Person
--    (gilt in der Datenbank – lässt sich auch an der Webseite vorbei nicht umgehen)
create or replace function public.chat_spamschutz() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  letzte timestamptz;
  rest   int;
begin
  select max(created_at) into letzte from public.chat_nachrichten where user_id = new.user_id;
  if letzte is not null and letzte > now() - interval '15 seconds' then
    rest := greatest(1, ceil(15 - extract(epoch from (now() - letzte)))::int);
    raise exception 'Bitte warte noch % Sekunden, bevor du die nächste Nachricht schickst.', rest;
  end if;
  new.text := btrim(new.text);
  return new;
end; $$;
drop trigger if exists chat_spamschutz on public.chat_nachrichten;
create trigger chat_spamschutz before insert on public.chat_nachrichten
  for each row execute function public.chat_spamschutz();

-- 2) Chat nur für registrierte Mitglieder – noch einmal ausdrücklich festgezurrt
revoke all on public.chat_nachrichten from anon;
revoke all on public.chat_nachrichten from public;
grant select, insert, delete on public.chat_nachrichten to authenticated;
alter table public.chat_nachrichten enable row level security;
alter table public.chat_nachrichten force row level security;

-- 3) Live-Kanal „fan-chat“ (wer ist online) nur für angemeldete Mitglieder
do $$
begin
  if to_regclass('realtime.messages') is not null then
    execute 'drop policy if exists "Fan-Chat: Mitglieder empfangen" on realtime.messages';
    execute 'drop policy if exists "Fan-Chat: Mitglieder senden" on realtime.messages';
    execute $p$create policy "Fan-Chat: Mitglieder empfangen" on realtime.messages
               for select to authenticated using (realtime.topic() = 'fan-chat')$p$;
    execute $p$create policy "Fan-Chat: Mitglieder senden" on realtime.messages
               for insert to authenticated with check (realtime.topic() = 'fan-chat')$p$;
  end if;
end $$;
