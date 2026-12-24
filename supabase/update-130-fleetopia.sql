-- =====================================================================
--  UPDATE 130: Fleetopia 2027 – Themenwelt (Stufe 1: Seite, Schiffe, FAQ, Hauptschalter)
--  Die Themenwelt ist AUS (aktiv = false): Mitglieder/Gäste sehen nur „Demnächst“, Admins die Vorschau.
--  Darf mehrfach ausgeführt werden.
-- =====================================================================
create table if not exists public.fleetopia_einstellungen (
  id int primary key default 1 check (id = 1),
  aktiv boolean not null default false,
  event_am timestamptz not null default '2027-09-21 20:00:00+02',
  geaendert_am timestamptz not null default now()
);
insert into public.fleetopia_einstellungen (id) values (1) on conflict (id) do nothing;

create table if not exists public.fleetopia_schiffe (
  id bigint generated always as identity primary key,
  name text not null,
  reise_titel text,
  start_datum date not null,
  end_datum date not null,
  naechte int,
  start_hafen text not null,
  end_hafen text not null,
  haefen text,                 -- angefahrene Häfen in Reihenfolge, durch Komma getrennt
  besonderheit text,
  reise_url text check (reise_url is null or reise_url ~ '^https://(www\.)?meinschiff\.com/'),
  farbe text not null default 'gold' check (farbe in ('gold', 'rose', 'blau')),
  reihenfolge int not null default 0,
  quelle text,
  geprueft_am date
);

create table if not exists public.fleetopia_faq (
  id bigint generated always as identity primary key,
  frage text not null,
  antwort text not null,
  reihenfolge int not null default 0
);

-- öffentlich lesbar, sobald die Themenwelt aktiv ist; Admins immer
create or replace function public.fleetopia_offen() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select aktiv from public.fleetopia_einstellungen where id = 1), false) or public.is_admin();
$$;
grant execute on function public.fleetopia_offen() to anon, authenticated;

alter table public.fleetopia_einstellungen enable row level security;
alter table public.fleetopia_schiffe enable row level security;
alter table public.fleetopia_faq enable row level security;

drop policy if exists "Alle lesen Schalter" on public.fleetopia_einstellungen;
create policy "Alle lesen Schalter" on public.fleetopia_einstellungen for select to anon, authenticated using (true);
drop policy if exists "Admin Schalter" on public.fleetopia_einstellungen;
create policy "Admin Schalter" on public.fleetopia_einstellungen for update to authenticated using (public.is_admin()) with check (public.is_admin());

drop policy if exists "Lesen wenn offen" on public.fleetopia_schiffe;
create policy "Lesen wenn offen" on public.fleetopia_schiffe for select to anon, authenticated using (public.fleetopia_offen());
drop policy if exists "Admin schreibt" on public.fleetopia_schiffe;
create policy "Admin schreibt" on public.fleetopia_schiffe for all to authenticated using (public.is_admin()) with check (public.is_admin());

drop policy if exists "Lesen wenn offen" on public.fleetopia_faq;
create policy "Lesen wenn offen" on public.fleetopia_faq for select to anon, authenticated using (public.fleetopia_offen());
drop policy if exists "Admin schreibt" on public.fleetopia_faq;
create policy "Admin schreibt" on public.fleetopia_faq for all to authenticated using (public.is_admin()) with check (public.is_admin());

grant select on public.fleetopia_einstellungen, public.fleetopia_schiffe, public.fleetopia_faq to anon, authenticated;
grant update on public.fleetopia_einstellungen to authenticated;
grant insert, update, delete on public.fleetopia_schiffe, public.fleetopia_faq to authenticated;

-- Startdaten (offizielle Reiseseiten laut Mike, 24.12.2026; Häfen laut Presse – bitte gegen meinschiff.com prüfen)
insert into public.fleetopia_schiffe (name, reise_titel, start_datum, end_datum, naechte, start_hafen, end_hafen, haefen, besonderheit, reise_url, farbe, reihenfolge, quelle, geprueft_am)
select * from (values
  ('Mein Schiff 2', 'Spaniens und Portugals Küsten voller Entdeckungen', date '2027-09-14', date '2027-09-24', 10, 'Bremerhaven', 'Palma', 'A Coruña, Porto, Lissabon, Málaga, Barcelona', 'Die einzige Fleetopia-Reise ab Deutschland', 'https://www.meinschiff.com/de/trips/10-naechte-fleetopia-spaniens-und-portugals-kuesten-voller-entdeckungen-ab-bremerhavenbis-palma-ZWO2730SEE', 'blau', 1, 'meinschiff.com / Presse', date '2026-12-24'),
  ('Mein Schiff 3', 'Faszination zwischen Atlantik und Mittelmeer', date '2027-09-15', date '2027-09-23', 8, 'Palma', 'Palma', 'Cádiz, Lissabon, Gibraltar, Málaga', 'Helenes Patenschiff – 2014 von ihr getauft', 'https://www.meinschiff.com/de/trips/8-naechte-fleetopia-faszination-zwischen-atlantik-und-mittelmeer-abbis-palma-MSD2721SEE', 'gold', 2, 'meinschiff.com / Presse', date '2026-12-24'),
  ('Mein Schiff Flow', 'Faszinierende Küsten zwischen Marokko und Spanien', date '2027-09-16', date '2027-09-26', 10, 'Palma', 'Palma', 'Tanger, Cádiz, Málaga, Cartagena, Barcelona', 'Zwei Termine (16.–26. und 17.–27.09.), mit Übernachtung in Málaga', 'https://www.meinschiff.com/de/trips/10-naechte-fleetopia-faszinierende-kuesten-zwischen-marokko-und-spanien-abbis-palma-MSN275960SEE', 'rose', 3, 'meinschiff.com / Presse', date '2026-12-24')
) as v(name, reise_titel, start_datum, end_datum, naechte, start_hafen, end_hafen, haefen, besonderheit, reise_url, farbe, reihenfolge, quelle, geprueft_am)
where not exists (select 1 from public.fleetopia_schiffe);

insert into public.fleetopia_faq (frage, antwort, reihenfolge)
select * from (values
  ('Ist Fleetopia eine Reise der Fanwelt?', 'Nein. Fleetopia ist ein Event von TUI Cruises (Mein Schiff). Wir sind eine inoffizielle Fanseite und stellen das Event für unsere Community vor – gebucht wird ausschließlich direkt beim Veranstalter.', 1),
  ('Wann und wo tritt Helene auf?', 'Am 21. September 2027 beim gemeinsamen Finale in Málaga – an Land, nicht an Bord der Schiffe. Mit dabei sind laut Veranstalter auch Álvaro Soler und El Kanka.', 2),
  ('Welche Reisen gehören dazu?', 'Drei Schiffe auf eigenen Routen: Mein Schiff 2 ab Bremerhaven, Mein Schiff 3 und Mein Schiff Flow ab/bis Palma de Mallorca. Alle treffen sich am 21.09.2027 in Málaga.', 3),
  ('Ist das Konzert im Reisepreis enthalten?', 'Das klärst du bitte direkt bei Mein Schiff – maßgeblich sind immer die Angaben des Veranstalters zu deiner Reise.', 4),
  ('Kann ich auch ohne Reise mitmachen?', 'In der Fanwelt auf jeden Fall: Countdown, News und später Sammelkarten und Community-Aktionen sind für alle da – ganz ohne Buchung.', 5),
  ('Bekomme ich Vorteile, wenn ich über die Fanwelt buche?', 'Nein. Falls wir später Buchungslinks anbieten, sind das gekennzeichnete Affiliate-Links. Für Buchungen oder Klicks gibt es keine Sammelpunkte oder sonstigen Vorteile.', 6)
) as v(frage, antwort, reihenfolge)
where not exists (select 1 from public.fleetopia_faq);

notify pgrst, 'reload schema';
select aktiv as themenwelt_aktiv, event_am at time zone 'Europe/Berlin' as konzert from public.fleetopia_einstellungen;
select name, start_datum, end_datum, haefen from public.fleetopia_schiffe order by reihenfolge;
