-- =====================================================================
--  UPDATE 155: TV- und Live-Termine am Tag selbst im Fan-Chat ankündigen
--  Jeden Morgen um 8:00 Uhr (Sommerzeit: 9:00 Uhr) schaut die Datenbank nach,
--  ob heute ein TV-Termin (Termine → TV) oder ein Konzert (Termine → Live)
--  ansteht, und schreibt dafür eine Erinnerung in den Fan-Chat.
--  Alle Mitglieder bekommen dann die Zahl am Menü, die Einblendung und
--  (falls erlaubt) die Browser-Benachrichtigung – wie bei den News.
--  Jeder Termin wird nur EINMAL angekündigt. Darf mehrfach ausgeführt werden.
-- =====================================================================

alter table public.chat_nachrichten add column if not exists termin_key text;
create unique index if not exists chat_nachrichten_termin_einmal on public.chat_nachrichten (termin_key) where termin_key is not null;

-- Mitglieder dürfen selbst keine automatischen Hinweise schreiben
drop policy if exists "Selbst schreiben" on public.chat_nachrichten;
create policy "Selbst schreiben" on public.chat_nachrichten for insert to authenticated
  with check (user_id = auth.uid() and news_id is null and geburtstag_von is null and termin_key is null);

-- Spamschutz gilt nicht für automatische Hinweise
create or replace function public.chat_spamschutz() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  letzte timestamptz;
  rest   int;
begin
  new.text := btrim(new.text);
  if new.news_id is not null or new.geburtstag_von is not null or new.termin_key is not null then return new; end if;
  select max(created_at) into letzte from public.chat_nachrichten
   where user_id = new.user_id and news_id is null and geburtstag_von is null and termin_key is null;
  if letzte is not null and letzte > now() - interval '15 seconds' then
    rest := greatest(1, ceil(15 - extract(epoch from (now() - letzte)))::int);
    raise exception 'Bitte warte noch % Sekunden, bevor du die nächste Nachricht schickst.', rest;
  end if;
  return new;
end; $$;

-- Heutige Termine (deutsche Zeit) in den Chat schreiben
create or replace function public.termine_im_chat() returns int
language plpgsql security definer set search_path = public as $$
declare
  heute    date := (now() at time zone 'Europe/Berlin')::date;
  absender uuid;
  anzahl   int := 0;
  r        record;
  zeile    text;
begin
  select id into absender from public.profiles where is_admin order by created_at limit 1;
  if absender is null then return 0; end if;

  for r in select * from public.tv_termine where datum = heute order by uhrzeit nulls last loop
    zeile := '📺 Heute im TV: ' || r.sendung
          || coalesce(' · ' || nullif(btrim(r.uhrzeit), '') || ' Uhr', '')
          || ' · ' || r.sender
          || coalesce(' – ' || nullif(btrim(r.hinweis), ''), '');
    insert into public.chat_nachrichten (user_id, text, termin_key)
    values (absender, left(zeile, 500), 'tv:' || r.id)
    on conflict do nothing;
    if found then anzahl := anzahl + 1; end if;
  end loop;

  for r in select * from public.konzerte where datum = heute order by uhrzeit nulls last loop
    zeile := '🎤 Heute live: ' || coalesce(nullif(btrim(r.tour), '') || ' in ', 'Konzert in ') || r.stadt
          || coalesce(' (' || nullif(btrim(r.location), '') || ')', '')
          || coalesce(' · ' || nullif(btrim(r.uhrzeit), '') || ' Uhr', '')
          || coalesce(' – ' || nullif(btrim(r.hinweis), ''), '');
    insert into public.chat_nachrichten (user_id, text, termin_key)
    values (absender, left(zeile, 500), 'live:' || r.id)
    on conflict do nothing;
    if found then anzahl := anzahl + 1; end if;
  end loop;
  return anzahl;
end; $$;
revoke all on function public.termine_im_chat() from public, anon, authenticated;

-- Täglich um 7:00 UTC (= 8:00 Uhr im Winter, 9:00 Uhr im Sommer)
create extension if not exists pg_cron with schema pg_catalog;
select cron.unschedule(jobid) from cron.job where jobname = 'termine-im-chat';
select cron.schedule('termine-im-chat', '0 7 * * *', $job$ select public.termine_im_chat(); $job$);

-- Kontrolle: Zeitplan „0 7 * * *“ und die nächsten Termine, an die erinnert wird
select 'Zeitplan (UTC)' as was, (select schedule from cron.job where jobname = 'termine-im-chat') as wert
union all
select 'Nächste Erinnerung', coalesce((select min(d)::text from (
  select datum d from public.tv_termine union all select datum from public.konzerte) x
  where d >= (now() at time zone 'Europe/Berlin')::date), 'noch kein Termin eingetragen');
