-- =====================================================================
--  UPDATE 11: „Melden“-Knopf im Fan-Chat
--  Einmal im Supabase SQL-Editor ausführen (nach update-10). Mehrfach möglich.
--  Mitglieder können fremde Chat-Nachrichten melden. Nur der Admin sieht die Meldungen.
--  Text und Verfasser werden beim Melden gesichert – auch wenn die Nachricht danach
--  gelöscht wird, kann das Team sie noch prüfen.
-- =====================================================================
create table if not exists public.chat_meldungen (
  id             bigint generated always as identity primary key,
  nachricht_id   bigint references public.chat_nachrichten(id) on delete set null,
  gemeldet_von   uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  melder_name    text,
  grund          text not null check (grund in ('Rassismus / Diskriminierung', 'Beleidigung / Hass', 'Belästigung',
                                                'Spam / Werbung', 'Private Daten', 'Sonstiges')),
  anmerkung      text check (char_length(anmerkung) <= 300),
  nachricht_text text,
  verfasser_id   uuid references public.profiles(id) on delete set null,
  verfasser_name text,
  nachricht_zeit timestamptz,
  erledigt       boolean not null default false,
  created_at     timestamptz not null default now(),
  constraint chat_meldung_einmal unique (nachricht_id, gemeldet_von)
);
create index if not exists chat_meldungen_offen on public.chat_meldungen (erledigt, created_at desc);

revoke all on public.chat_meldungen from anon, public;
grant select, delete on public.chat_meldungen to authenticated;
grant insert (nachricht_id, grund, anmerkung) on public.chat_meldungen to authenticated;
grant update (erledigt) on public.chat_meldungen to authenticated;

alter table public.chat_meldungen enable row level security;
drop policy if exists "Melden"                      on public.chat_meldungen;
drop policy if exists "Eigene Meldungen oder Admin" on public.chat_meldungen;
drop policy if exists "Admin bearbeitet"            on public.chat_meldungen;
drop policy if exists "Admin löscht"                on public.chat_meldungen;
create policy "Melden" on public.chat_meldungen for insert to authenticated
  with check (gemeldet_von = auth.uid());
create policy "Eigene Meldungen oder Admin" on public.chat_meldungen for select to authenticated
  using (gemeldet_von = auth.uid() or public.is_admin());
create policy "Admin bearbeitet" on public.chat_meldungen for update to authenticated
  using (public.is_admin()) with check (public.is_admin());
create policy "Admin löscht" on public.chat_meldungen for delete to authenticated
  using (public.is_admin());

-- Beim Melden: prüfen und die Nachricht sichern
create or replace function public.chat_meldung_vorbereiten() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  n record;
begin
  new.gemeldet_von := auth.uid();
  new.erledigt := false;
  new.anmerkung := nullif(btrim(coalesce(new.anmerkung, '')), '');

  select c.id, c.text, c.user_id, c.created_at, p.username into n
    from public.chat_nachrichten c left join public.profiles p on p.id = c.user_id
   where c.id = new.nachricht_id;
  if not found then
    raise exception 'Diese Nachricht gibt es nicht mehr.';
  end if;
  if n.user_id = new.gemeldet_von then
    raise exception 'Eigene Nachrichten kannst du nicht melden.';
  end if;
  if (select count(*) from public.chat_meldungen
       where gemeldet_von = new.gemeldet_von and created_at > now() - interval '1 hour') >= 10 then
    raise exception 'Du hast in kurzer Zeit sehr viele Meldungen geschickt. Bitte versuche es später erneut.';
  end if;

  new.nachricht_text := n.text;
  new.verfasser_id   := n.user_id;
  new.verfasser_name := n.username;
  new.nachricht_zeit := n.created_at;
  new.melder_name    := (select username from public.profiles where id = new.gemeldet_von);
  return new;
end; $$;
drop trigger if exists chat_meldung_vorbereiten on public.chat_meldungen;
create trigger chat_meldung_vorbereiten before insert on public.chat_meldungen
  for each row execute function public.chat_meldung_vorbereiten();
