-- =====================================================================
--  UPDATE 135: 🎟️ Echtheitsprüfung per QR-Code + Ticket-Gutscheine
--  • Jedes Ticket bekommt einen geheimen Prüfcode (steckt im QR-Code).
--    ticket.html?t=… zeigt allen: „✓ Echtes Fanticket“ – oder „gibt es nicht“.
--  • Gutscheine: z. B. für Fans, die ihr Bingo auf Instagram geteilt haben.
--    Link ticket.html?g=… → kostenlos anmelden → Ticket abholen.
--  Einmal im Supabase SQL-Editor ausführen. Darf mehrfach ausgeführt werden.
-- =====================================================================

-- ---------- Prüfcode ----------
alter table public.fantickets add column if not exists pruef_code text;
update public.fantickets set pruef_code = substr(md5(random()::text || clock_timestamp()::text || id::text), 1, 16) where pruef_code is null;
alter table public.fantickets alter column pruef_code set default substr(md5(random()::text || clock_timestamp()::text), 1, 16);
alter table public.fantickets alter column pruef_code set not null;
create unique index if not exists fantickets_pruef_code on public.fantickets (pruef_code);

create or replace function public.meine_tickets()
returns jsonb language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'id', t.id, 'ticket_nr', t.ticket_nr, 'reihe', t.reihe, 'platz', t.platz, 'nachrichten', t.nachrichten,
    'name', t.name, 'fanpass_nr', t.fanpass_nr, 'gesehen', t.gesehen, 'pruef_code', t.pruef_code,
    'code', e.code, 'titel', e.titel, 'untertitel', e.untertitel, 'datum', e.event_datum, 'einlass', e.einlass,
    'ort', e.ort, 'farbe', e.farbe, 'spruch', e.spruch, 'dankeschoen', e.dankeschoen) order by e.event_datum desc, t.id desc), '[]'::jsonb)
  from public.fantickets t join public.fanwelt_events e on e.id = t.event_id
  where t.user_id = auth.uid();
$$;

-- Öffentliche Prüfung (auch ohne Anmeldung) – nur Event, Fan-Name, Reihe, Platz; keine Kontaktdaten
create or replace function public.ticket_pruefen(p_code text)
returns jsonb language sql stable security definer set search_path = public as $$
  select coalesce((select jsonb_build_object('gueltig', true,
      'ticket_nr', t.ticket_nr, 'reihe', t.reihe, 'platz', t.platz, 'nachrichten', t.nachrichten, 'name', t.name, 'fanpass_nr', t.fanpass_nr,
      'pruef_code', t.pruef_code, 'code', e.code, 'titel', e.titel, 'untertitel', e.untertitel, 'datum', e.event_datum,
      'einlass', e.einlass, 'ort', e.ort, 'farbe', e.farbe, 'spruch', e.spruch, 'ausgestellt', t.created_at)
    from public.fantickets t join public.fanwelt_events e on e.id = t.event_id
    where t.pruef_code = lower(btrim(p_code)) and char_length(btrim(p_code)) = 16), jsonb_build_object('gueltig', false));
$$;
revoke all on function public.ticket_pruefen(text) from public;
grant execute on function public.ticket_pruefen(text) to anon, authenticated;

-- ---------- Gutscheine ----------
create table if not exists public.fanticket_gutscheine (
  id             bigint generated always as identity primary key,
  event_id       bigint not null references public.fanwelt_events(id) on delete restrict,
  code           text not null unique,
  notiz          text check (char_length(notiz) <= 80),      -- nur für dich, z. B. „Bingo auf Insta“
  reihe          int  not null default 3 check (reihe between 1 and 9),
  mit_bonuskarte boolean not null default true,
  erstellt_am    timestamptz not null default now(),
  eingeloest_von uuid references auth.users(id) on delete set null,
  eingeloest_am  timestamptz
);
alter table public.fanticket_gutscheine enable row level security;
revoke all on public.fanticket_gutscheine from anon;
grant select, update, delete on public.fanticket_gutscheine to authenticated;
drop policy if exists "Gutscheine verwalten" on public.fanticket_gutscheine;
create policy "Gutscheine verwalten" on public.fanticket_gutscheine for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- Admin: neuen Gutschein anlegen → Code zurück
create or replace function public.admin_gutschein_erstellen(p_event bigint, p_notiz text default null)
returns text language plpgsql security definer set search_path = public as $$
declare e public.fanwelt_events; z text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; c text; i int;
begin
  if not public.is_admin() then raise exception 'Nur für Admins'; end if;
  select * into e from public.fanwelt_events where id = p_event;
  if not found then raise exception 'Event nicht gefunden'; end if;
  loop
    c := e.code || '-';
    for i in 1..8 loop c := c || substr(z, 1 + floor(random() * length(z))::int, 1); if i = 4 then c := c || '-'; end if; end loop;
    exit when not exists (select 1 from public.fanticket_gutscheine where code = c);
  end loop;
  insert into public.fanticket_gutscheine (event_id, code, notiz) values (e.id, c, nullif(btrim(p_notiz), ''));
  return c;
end $$;
revoke all on function public.admin_gutschein_erstellen(bigint, text) from public, anon;
grant execute on function public.admin_gutschein_erstellen(bigint, text) to authenticated;

-- Öffentlich: Gibt es den Gutschein? (für die Abholseite, ohne persönliche Daten)
create or replace function public.gutschein_pruefen(p_code text)
returns jsonb language sql stable security definer set search_path = public as $$
  select coalesce((select jsonb_build_object('gueltig', true, 'eingeloest', g.eingeloest_von is not null,
      'mein', g.eingeloest_von is not null and g.eingeloest_von = auth.uid(),
      'titel', e.titel, 'untertitel', e.untertitel, 'datum', e.event_datum, 'farbe', e.farbe)
    from public.fanticket_gutscheine g join public.fanwelt_events e on e.id = g.event_id
    where g.code = upper(btrim(p_code))), jsonb_build_object('gueltig', false));
$$;
revoke all on function public.gutschein_pruefen(text) from public;
grant execute on function public.gutschein_pruefen(text) to anon, authenticated;

-- Mitglied löst ein → persönliches Ticket (+ ggf. Bonuskarte des Events)
create or replace function public.gutschein_einloesen(p_code text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare g public.fanticket_gutscheine; e public.fanwelt_events; uid uuid := auth.uid(); pr public.profiles; nr int; pl int; k public.sammelkarten;
begin
  if uid is null then raise exception 'Bitte zuerst anmelden'; end if;
  select * into g from public.fanticket_gutscheine where code = upper(btrim(p_code)) for update;
  if not found then return jsonb_build_object('ok', false, 'grund', 'unbekannt'); end if;
  if g.eingeloest_von is not null and g.eingeloest_von <> uid then return jsonb_build_object('ok', false, 'grund', 'vergeben'); end if;
  select * into e from public.fanwelt_events where id = g.event_id;
  if exists (select 1 from public.fantickets where event_id = e.id and user_id = uid) then
    update public.fanticket_gutscheine set eingeloest_von = uid, eingeloest_am = coalesce(eingeloest_am, now()) where id = g.id;
    return jsonb_build_object('ok', true, 'schon', true);
  end if;
  select * into pr from public.profiles where id = uid;
  perform pg_advisory_xact_lock(e.id);                     -- Ticketnummern nacheinander vergeben
  select coalesce(max(nullif(regexp_replace(ticket_nr, '^.*-', ''), '')::int), 0) + 1 into nr from public.fantickets where event_id = e.id;
  select coalesce(max(platz), 0) + 1 into pl from public.fantickets where event_id = e.id and reihe = g.reihe;
  insert into public.fantickets (event_id, user_id, ticket_nr, reihe, platz, nachrichten, name, fanpass_nr)
  values (e.id, uid, e.code || '-' || lpad(nr::text, 3, '0'), g.reihe, pl, 0, coalesce(nullif(btrim(pr.username), ''), 'Fan'), pr.mitgliedsnummer);
  if g.mit_bonuskarte and e.bonus_karte is not null then
    select * into k from public.sammelkarten where code = e.bonus_karte;
    if found then
      insert into public.sammel_freischaltungen (user_id, karte_id, punkte, manuell, gesehen) values (uid, k.id, k.punkte, true, false) on conflict do nothing;
    end if;
  end if;
  update public.fanticket_gutscheine set eingeloest_von = uid, eingeloest_am = now() where id = g.id;
  return jsonb_build_object('ok', true, 'schon', false);
end $$;
revoke all on function public.gutschein_einloesen(text) from public, anon;
grant execute on function public.gutschein_einloesen(text) to authenticated;

notify pgrst, 'reload schema';
select (select count(*) from public.fantickets where pruef_code is not null) as tickets_mit_pruefcode,
       (select count(*) from public.fanticket_gutscheine) as gutscheine;
