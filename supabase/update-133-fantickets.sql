-- =====================================================================
--  UPDATE 133: 🎟️ Fantickets für Fanwelt-Events + geheime Karte „Showabend 2026“
--              + Gerüchte für geheime Karten
--  • Jedes Event (Watch-Party, Silvester, Song-Contest-Finale …) bekommt
--    persönliche Tickets: Name, Fanpass-Nr., Reihe, Platz, Ticketnummer.
--  • Erstes Event: Watch-Party „Die Helene Fischer Show 2026“ (25.12.).
--  • Tickets werden im Admin mit „Tickets vergeben“ ausgestellt (nichts automatisch).
--  Einmal im Supabase SQL-Editor ausführen. Darf mehrfach ausgeführt werden.
-- =====================================================================

-- ---------- Events ----------
create table if not exists public.fanwelt_events (
  id              bigint generated always as identity primary key,
  code            text not null unique check (code ~ '^[A-Z0-9]{2,12}$'),     -- z. B. HFS26, steht in der Ticketnummer
  titel           text not null check (char_length(titel) between 2 and 80),
  untertitel      text check (char_length(untertitel) <= 60),                  -- z. B. „Watch-Party“
  event_datum     date not null,
  einlass         text check (char_length(einlass) <= 20),                     -- z. B. „20:00 Uhr“
  ort             text not null default 'Fan-Chat · helene-fanwelt.de' check (char_length(ort) <= 60),
  von             timestamptz not null,                                        -- Zeitfenster für die Teilnahme
  bis             timestamptz not null,
  min_nachrichten int  not null default 1 check (min_nachrichten >= 1),
  reihe1_ab       int  not null default 20 check (reihe1_ab >= 1),             -- ab so vielen Nachrichten: Reihe 1
  reihe2_ab       int  not null default 10 check (reihe2_ab >= 1),             -- ab so vielen: Reihe 2, sonst Reihe 3
  bonus_karte     text,                                                        -- Code einer Sammelkarte (optional)
  bonus_ab        int  check (bonus_ab >= 1),                                  -- ab so vielen Nachrichten gibt's die Karte
  farbe           text not null default 'bordeaux' check (farbe in ('bordeaux','nacht','navy','rose')),
  spruch          text not null default 'Ich war dabei!' check (char_length(spruch) <= 40),
  aktiv           boolean not null default true,
  vergeben_am     timestamptz,
  created_at      timestamptz not null default now(),
  check (bis > von)
);
alter table public.fanwelt_events enable row level security;
grant select on public.fanwelt_events to authenticated;
grant insert, update, delete on public.fanwelt_events to authenticated;
revoke all on public.fanwelt_events from anon;
drop policy if exists "Events lesen" on public.fanwelt_events;
create policy "Events lesen" on public.fanwelt_events for select to authenticated using (aktiv or public.is_admin());
drop policy if exists "Events verwalten" on public.fanwelt_events;
create policy "Events verwalten" on public.fanwelt_events for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- ---------- Tickets ----------
-- Fremdschlüssel bewusst auf auth.users (nicht profiles): sonst hält PostgREST die Tabelle
-- für eine Verbindungstabelle profiles↔events und Embeds können mehrdeutig werden (Lehre aus update-127).
create table if not exists public.fantickets (
  id          bigint generated always as identity primary key,
  event_id    bigint not null references public.fanwelt_events(id) on delete restrict,
  user_id     uuid   not null references auth.users(id) on delete cascade,
  ticket_nr   text   not null unique,
  reihe       int    not null,
  platz       int    not null,
  nachrichten int    not null default 0,
  name        text   not null,           -- Stand bei der Ausstellung (historisches Ticket)
  fanpass_nr  bigint,
  gesehen     boolean not null default false,
  created_at  timestamptz not null default now(),
  unique (event_id, user_id)
);
create index if not exists fantickets_user on public.fantickets (user_id);
alter table public.fantickets enable row level security;
grant select on public.fantickets to authenticated;
revoke all on public.fantickets from anon;
drop policy if exists "Eigene Tickets" on public.fantickets;
create policy "Eigene Tickets" on public.fantickets for select to authenticated using (user_id = auth.uid() or public.is_admin());

-- Meine Tickets (mit Event-Daten) – neueste zuerst
create or replace function public.meine_tickets()
returns jsonb language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'id', t.id, 'ticket_nr', t.ticket_nr, 'reihe', t.reihe, 'platz', t.platz, 'nachrichten', t.nachrichten,
    'name', t.name, 'fanpass_nr', t.fanpass_nr, 'gesehen', t.gesehen,
    'code', e.code, 'titel', e.titel, 'untertitel', e.untertitel, 'datum', e.event_datum, 'einlass', e.einlass,
    'ort', e.ort, 'farbe', e.farbe, 'spruch', e.spruch) order by e.event_datum desc, t.id desc), '[]'::jsonb)
  from public.fantickets t join public.fanwelt_events e on e.id = t.event_id
  where t.user_id = auth.uid();
$$;
revoke all on function public.meine_tickets() from public, anon;
grant execute on function public.meine_tickets() to authenticated;

create or replace function public.tickets_gesehen(p_ids bigint[])
returns void language sql security definer set search_path = public as $$
  update public.fantickets set gesehen = true where user_id = auth.uid() and id = any(p_ids);
$$;
revoke all on function public.tickets_gesehen(bigint[]) from public, anon;
grant execute on function public.tickets_gesehen(bigint[]) to authenticated;

-- Admin: Vorschau, wer wie viele Nachrichten im Zeitfenster geschrieben hat (ohne Namen)
create or replace function public.admin_event_vorschau(p_event bigint)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare e public.fanwelt_events;
begin
  if not public.is_admin() then raise exception 'Nur für Admins'; end if;
  select * into e from public.fanwelt_events where id = p_event;
  if not found then raise exception 'Event nicht gefunden'; end if;
  return (with z as (
      select c.user_id, count(*)::int as n from public.chat_nachrichten c
       where c.created_at >= e.von and c.created_at < e.bis group by c.user_id)
    select jsonb_build_object(
      'teilnehmer', count(*) filter (where n >= e.min_nachrichten),
      'reihe1', count(*) filter (where n >= e.reihe1_ab),
      'reihe2', count(*) filter (where n >= e.reihe2_ab and n < e.reihe1_ab),
      'reihe3', count(*) filter (where n >= e.min_nachrichten and n < least(e.reihe2_ab, e.reihe1_ab)),
      'bonus', case when e.bonus_karte is null or e.bonus_ab is null then 0 else count(*) filter (where n >= e.bonus_ab) end,
      'nachrichten', coalesce(sum(n), 0),
      'schon_vergeben', (select count(*) from public.fantickets t where t.event_id = e.id),
      'verteilung', coalesce((select jsonb_agg(jsonb_build_object('nachrichten', n, 'fans', f) order by n desc)
                                from (select n, count(*) f from z group by n) v), '[]'::jsonb))
    from z);
end $$;
revoke all on function public.admin_event_vorschau(bigint) from public, anon;
grant execute on function public.admin_event_vorschau(bigint) to authenticated;

-- Admin: Tickets ausstellen (und ggf. Bonuskarte). Wer schon ein Ticket hat, behält es unverändert.
create or replace function public.admin_event_vergeben(p_event bigint)
returns jsonb language plpgsql security definer set search_path = public as $$
declare e public.fanwelt_events; k public.sammelkarten; neu int := 0; karten int := 0;
begin
  if not public.is_admin() then raise exception 'Nur für Admins'; end if;
  select * into e from public.fanwelt_events where id = p_event for update;
  if not found then raise exception 'Event nicht gefunden'; end if;
  if now() < e.bis then raise exception 'Das Event läuft noch – Tickets erst nach dem Ende (%) vergeben.', to_char(e.bis at time zone 'Europe/Berlin', 'DD.MM. HH24:MI'); end if;

  with z as (
    select c.user_id, count(*)::int as n, min(c.created_at) as erste from public.chat_nachrichten c
     where c.created_at >= e.von and c.created_at < e.bis group by c.user_id having count(*) >= e.min_nachrichten),
  sortiert as (
    select z.*, case when n >= e.reihe1_ab then 1 when n >= e.reihe2_ab then 2 else 3 end as reihe,
           row_number() over (order by erste, user_id) as nr
      from z where exists (select 1 from auth.users u where u.id = z.user_id)),
  platz as (
    select s.*, row_number() over (partition by reihe order by erste, user_id) as platz from sortiert s),
  ein as (
    insert into public.fantickets (event_id, user_id, ticket_nr, reihe, platz, nachrichten, name, fanpass_nr)
    select e.id, p.user_id, e.code || '-' || lpad(p.nr::text, 3, '0'), p.reihe, p.platz, p.n,
           coalesce(nullif(btrim(pr.username), ''), 'Fan'), pr.mitgliedsnummer
      from platz p left join public.profiles pr on pr.id = p.user_id
    on conflict (event_id, user_id) do nothing
    returning 1)
  select count(*) into neu from ein;

  if e.bonus_karte is not null and e.bonus_ab is not null then
    select * into k from public.sammelkarten where code = e.bonus_karte;
    if found then
      with ein as (
        insert into public.sammel_freischaltungen (user_id, karte_id, punkte, manuell, gesehen)
        select c.user_id, k.id, k.punkte, true, false
          from public.chat_nachrichten c
         where c.created_at >= e.von and c.created_at < e.bis
           and exists (select 1 from public.profiles pr where pr.id = c.user_id)
         group by c.user_id having count(*) >= e.bonus_ab
        on conflict do nothing
        returning 1)
      select count(*) into karten from ein;
    end if;
  end if;

  update public.fanwelt_events set vergeben_am = now() where id = e.id;
  return jsonb_build_object('tickets_neu', neu, 'tickets_gesamt', (select count(*) from public.fantickets where event_id = e.id), 'karten_neu', karten);
end $$;
revoke all on function public.admin_event_vergeben(bigint) from public, anon;
grant execute on function public.admin_event_vergeben(bigint) to authenticated;

-- ---------- Gerüchte für geheime Karten ----------
alter table public.sammelkarten add column if not exists geruecht text check (char_length(geruecht) <= 160);
alter table public.sammelkarten add column if not exists geruecht_tage int not null default 5 check (geruecht_tage between 0 and 60);

-- Für Fans: nur der Gerücht-Text (kein Titel, keine Bedingung) – ab X Tagen vorher bis zum letzten Tag,
-- und nur, solange man die Karte noch nicht hat
create or replace function public.geheime_geruechte()
returns jsonb language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object('text', k.geruecht, 'ab', k.gueltig_von, 'bis', k.gueltig_bis) order by k.gueltig_von), '[]'::jsonb)
    from public.sammelkarten k
   where k.aktiv and k.geheim and k.geruecht is not null and k.gueltig_von is not null
     and (now() at time zone 'Europe/Berlin')::date between k.gueltig_von - k.geruecht_tage and coalesce(k.gueltig_bis, k.gueltig_von)
     and not exists (select 1 from public.sammel_freischaltungen f where f.karte_id = k.id and f.user_id = auth.uid());
$$;
revoke all on function public.geheime_geruechte() from public, anon;
grant execute on function public.geheime_geruechte() to authenticated;

update public.sammelkarten set geruecht = 'Man munkelt: Wer um Mitternacht im Fan-Chat aufs neue Jahr anstößt, erlebt eine Überraschung … 🥂', geruecht_tage = 6
 where code = 'geheim-mitternacht' and geruecht is null;
update public.sammelkarten set geruecht = 'Am Tag der Liebe lohnt sich ein Besuch in der Fanwelt … 💗', geruecht_tage = 5
 where code = 'geheim-valentin' and geruecht is null;
update public.sammelkarten set geruecht = 'Zu Ostern hat sich etwas in der Fanwelt versteckt … 🐣', geruecht_tage = 5
 where code = 'geheim-ostern' and geruecht is null;
update public.sammelkarten set geruecht = 'Am 5. August feiern wir jemanden ganz Besonderen – schau unbedingt vorbei … 🎂', geruecht_tage = 7
 where code = 'geheim-helene-geburtstag' and geruecht is null;

-- ---------- Geheime Bonuskarte „Showabend 2026“ ----------
insert into public.sammelkarten (code, titel, untertitel, beschreibung, kategorie_id, bedingung, bedingung_wert, bedingung_text,
                                 punkte, seltenheit, bild_url, gueltig_von, gueltig_bis, geheim, bonus, reihenfolge, aktiv)
select 'geheim-showabend-2026', 'Showabend 2026', 'Geheime Karte',
       'Du hast bei unserer Watch-Party zur Helene Fischer Show am 25. Dezember 2026 richtig mitgefiebert – danke, dass du dabei warst!',
       c.id, 'manuell', 1, null, 75, 'Episch', 'img/karten/geheim-showabend-2026.svg', '2026-12-25', '2026-12-25', true, true, 1095, true
  from public.sammel_kategorien c where c.name = 'Geheime Karten'
on conflict (code) do nothing;

-- ---------- Erstes Event: Watch-Party Helene Fischer Show ----------
insert into public.fanwelt_events (code, titel, untertitel, event_datum, einlass, ort, von, bis, min_nachrichten, reihe1_ab, reihe2_ab, bonus_karte, bonus_ab, farbe)
values ('HFS26', 'Die Helene Fischer Show 2026', 'Watch-Party', '2026-12-25', '20:00 Uhr', 'Fan-Chat · helene-fanwelt.de',
        '2026-12-25 20:00+01', '2026-12-26 00:30+01', 1, 10, 3, 'geheim-showabend-2026', 3, 'bordeaux')
on conflict (code) do nothing;

notify pgrst, 'reload schema';

-- Kontrolle: Event, Karte und Gerüchte sind da
select (select count(*) from public.fanwelt_events where code = 'HFS26') as event,
       (select count(*) from public.sammelkarten where code = 'geheim-showabend-2026') as bonuskarte,
       (select count(*) from public.sammelkarten where geruecht is not null) as geruechte;
