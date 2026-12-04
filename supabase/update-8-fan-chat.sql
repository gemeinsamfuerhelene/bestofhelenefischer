-- =====================================================================
--  UPDATE 8: Fan-Chat (live, nur für angemeldete Mitglieder)
--  Einmal im Supabase SQL-Editor ausführen (nach update-7). Mehrfach möglich.
-- =====================================================================
create table if not exists public.chat_nachrichten (
  id         bigint generated always as identity primary key,
  user_id    uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  text       text not null check (char_length(btrim(text)) between 1 and 500),
  created_at timestamptz not null default now()
);
create index if not exists chat_nachrichten_zeit on public.chat_nachrichten (created_at desc);

grant select, insert, delete on public.chat_nachrichten to authenticated;
revoke all on public.chat_nachrichten from anon;

alter table public.chat_nachrichten enable row level security;
drop policy if exists "Mitglieder lesen"  on public.chat_nachrichten;
drop policy if exists "Selbst schreiben"  on public.chat_nachrichten;
drop policy if exists "Eigene oder Admin löschen" on public.chat_nachrichten;
create policy "Mitglieder lesen" on public.chat_nachrichten for select to authenticated using (true);
create policy "Selbst schreiben" on public.chat_nachrichten for insert to authenticated with check (user_id = auth.uid());
create policy "Eigene oder Admin löschen" on public.chat_nachrichten for delete to authenticated
  using (user_id = auth.uid() or public.is_admin());

-- Spamschutz: höchstens 1 Nachricht alle 3 Sekunden und 20 pro 5 Minuten je Person
create or replace function public.chat_spamschutz() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if exists (select 1 from public.chat_nachrichten
             where user_id = new.user_id and created_at > now() - interval '3 seconds') then
    raise exception 'Bitte warte einen Moment, bevor du die nächste Nachricht schickst.';
  end if;
  if (select count(*) from public.chat_nachrichten
      where user_id = new.user_id and created_at > now() - interval '5 minutes') >= 20 then
    raise exception 'Du hast in kurzer Zeit sehr viele Nachrichten geschrieben. Bitte mach eine kleine Pause.';
  end if;
  new.text := btrim(new.text);
  return new;
end; $$;
drop trigger if exists chat_spamschutz on public.chat_nachrichten;
create trigger chat_spamschutz before insert on public.chat_nachrichten
  for each row execute function public.chat_spamschutz();

-- Live-Übertragung (Supabase Realtime) für den Chat einschalten
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    begin
      alter publication supabase_realtime add table public.chat_nachrichten;
    exception when duplicate_object then null;
    end;
  end if;
end $$;

-- Statistik: Chat-Seite mitzählen
create or replace function public.statistik_zaehlen(p_art text, p_name text) returns void
language plpgsql security definer set search_path = public as $$
declare
  n text := left(trim(coalesce(p_name, '')), 120);
begin
  if p_art = 'besuch' then
    n := 'Besuch';
  elsif p_art = 'seite' then
    if n not in ('start','news','konzerte','erlebnisse','charts','diskografie','auszeichnungen',
                 'gaestebuch','chat','login','profil','impressum','datenschutz') then return; end if;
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
