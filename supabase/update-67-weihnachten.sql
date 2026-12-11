-- =====================================================================
--  UPDATE 67: Fanwelt-Weihnachtsbaum 🎄
--  • Jedes Mitglied gestaltet EINE Weihnachtskugel (15.–23. Dezember)
--  • Der Baum mit allen Kugeln bleibt bis zur Enthüllung geheim –
--    gesperrt auf dem Server, nicht nur auf der Seite
--  • Moderation im Adminbereich, Wortfilter, freiwillige Namensanzeige
--  • Limitierte Sammelkarte wird automatisch vergeben
--  • Jedes Jahr ein neuer Baum – alte Bäume bleiben im Archiv
--  Einmal im Supabase SQL-Editor ausführen (mehrfach möglich).
-- =====================================================================

-- ---------- 1) Zeitplan pro Jahr (änderbar) ----------
create table if not exists public.weihnachten (
  jahr         int primary key,
  start        timestamptz not null,   -- ab dann: Kugeln gestalten
  einsendeschluss timestamptz not null, -- bis dann: Kugeln gestalten/ändern
  enthuellung  timestamptz not null,   -- ab dann: Baum für alle sichtbar
  archiv_ab    timestamptz not null    -- ab dann: Baum im Archiv
);
insert into public.weihnachten values
  (2026, '2026-12-15 00:00 Europe/Berlin', '2026-12-24 00:00 Europe/Berlin',
         '2026-12-24 18:00 Europe/Berlin', '2027-01-01 00:00 Europe/Berlin')
on conflict (jahr) do nothing;
alter table public.weihnachten enable row level security;
drop policy if exists "Zeitplan lesen" on public.weihnachten;
drop policy if exists "Admins verwalten" on public.weihnachten;
create policy "Zeitplan lesen" on public.weihnachten for select using (true);
create policy "Admins verwalten" on public.weihnachten for all to authenticated using (public.is_admin()) with check (public.is_admin());
grant select on public.weihnachten to anon, authenticated;
grant insert, update, delete on public.weihnachten to authenticated;

-- ---------- 2) Die Kugeln ----------
create table if not exists public.weihnachtskugeln (
  id          bigint generated always as identity primary key,
  jahr        int    not null references public.weihnachten(jahr),
  user_id     uuid   not null default auth.uid() references auth.users(id) on delete cascade,
  farbe       text   not null check (farbe ~ '^#[0-9a-fA-F]{6}$'),
  farbe2      text   not null check (farbe2 ~ '^#[0-9a-fA-F]{6}$'),
  muster      text   not null check (muster in ('schlicht','streifen','punkte','sterne','schneeflocken','herzen','zickzack','noten')),
  verzierung  text   not null check (verzierung in ('keine','glitzer','goldrand','schleife','perlen')),
  kappe       text   not null default 'gold' check (kappe in ('gold','silber','rot')),
  name        text   check (char_length(name) <= 30),
  name_zeigen boolean not null default false,       -- Name nur, wenn ausdrücklich gewünscht
  botschaft   text   not null check (char_length(trim(botschaft)) between 3 and 200),
  ausgeblendet boolean not null default false,      -- Moderation durch das Team
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  unique (jahr, user_id)                            -- eine Kugel pro Mitglied und Jahr
);
create index if not exists weihnachtskugeln_jahr on public.weihnachtskugeln (jahr, id);

alter table public.weihnachtskugeln enable row level security;
drop policy if exists "Eigene Kugel lesen"    on public.weihnachtskugeln;
drop policy if exists "Eigene Kugel anlegen"  on public.weihnachtskugeln;
drop policy if exists "Eigene Kugel ändern"   on public.weihnachtskugeln;
drop policy if exists "Admins verwalten"      on public.weihnachtskugeln;
-- Bis zur Enthüllung sieht jedes Mitglied NUR seine eigene Kugel. Den Baum gibt es nur über weihnachtsbaum().
create policy "Eigene Kugel lesen"   on public.weihnachtskugeln for select to authenticated using (user_id = auth.uid());
create policy "Eigene Kugel anlegen" on public.weihnachtskugeln for insert to authenticated
  with check (user_id = auth.uid() and not ausgeblendet and exists (
    select 1 from public.weihnachten w where w.jahr = weihnachtskugeln.jahr and now() between w.start and w.einsendeschluss));
create policy "Eigene Kugel ändern"  on public.weihnachtskugeln for update to authenticated
  using (user_id = auth.uid() and exists (
    select 1 from public.weihnachten w where w.jahr = weihnachtskugeln.jahr and now() between w.start and w.einsendeschluss))
  with check (user_id = auth.uid());
create policy "Admins verwalten"     on public.weihnachtskugeln for all to authenticated using (public.is_admin()) with check (public.is_admin());
revoke all on public.weihnachtskugeln from anon;
grant select, insert, update, delete on public.weihnachtskugeln to authenticated;

-- Mitglieder dürfen „ausgeblendet“ nicht selbst ändern; Wortfilter; Zeitstempel
create or replace function public.weihnachtskugel_pruefen() returns trigger
language plpgsql as $$
begin
  if not public.is_admin() then
    if tg_op = 'UPDATE' then new.ausgeblendet := old.ausgeblendet; new.jahr := old.jahr; end if;
    perform public.text_pruefen(new.botschaft);
    perform public.text_pruefen(new.name);
  end if;
  new.botschaft := trim(new.botschaft);
  new.name := nullif(trim(coalesce(new.name, '')), '');
  new.updated_at := now();
  return new;
end; $$;
drop trigger if exists weihnachtskugel_pruefen on public.weihnachtskugeln;
create trigger weihnachtskugel_pruefen before insert or update on public.weihnachtskugeln
  for each row execute function public.weihnachtskugel_pruefen();

-- ---------- 3) Status für die Seite: Zeitplan, Zähler, eigene Kugel ----------
create or replace function public.weihnachts_status(p_jahr int default null)
returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'jahr', w.jahr, 'start', w.start, 'einsendeschluss', w.einsendeschluss,
    'enthuellung', w.enthuellung, 'archiv_ab', w.archiv_ab, 'jetzt', now(),
    'anzahl', (select count(*) from public.weihnachtskugeln k where k.jahr = w.jahr and not k.ausgeblendet),
    'jahre', (select jsonb_agg(x.jahr order by x.jahr desc) from public.weihnachten x where x.enthuellung <= now())
  )
  from public.weihnachten w
  where w.jahr = coalesce(p_jahr, (select max(jahr) from public.weihnachten where start <= now() + interval '60 days'),
                                  (select min(jahr) from public.weihnachten));
$$;
grant execute on function public.weihnachts_status(int) to anon, authenticated;

-- ---------- 4) Der Baum – erst ab der Enthüllung (Team: Vorschau) ----------
create or replace function public.weihnachtsbaum(p_jahr int)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare w public.weihnachten;
begin
  if auth.uid() is null then return null; end if;                       -- nur Mitglieder
  select * into w from public.weihnachten where jahr = p_jahr;
  if not found then return null; end if;
  if now() < w.enthuellung and not public.is_admin() then
    raise exception 'Der Weihnachtsbaum ist noch geheim 🎄';
  end if;
  return coalesce((select jsonb_agg(jsonb_build_object(
      'id', k.id, 'farbe', k.farbe, 'farbe2', k.farbe2, 'muster', k.muster, 'verzierung', k.verzierung, 'kappe', k.kappe,
      'botschaft', k.botschaft,
      'name', case when k.name_zeigen then coalesce(k.name, p.username) end,
      'nummer', case when k.name_zeigen then p.mitgliedsnummer end,
      'eigene', k.user_id = auth.uid()) order by k.id)
    from public.weihnachtskugeln k left join public.profiles p on p.id = k.user_id
    where k.jahr = p_jahr and not k.ausgeblendet), '[]'::jsonb);
end; $$;
revoke all on function public.weihnachtsbaum(int) from public, anon;
grant execute on function public.weihnachtsbaum(int) to authenticated;

-- ---------- 5) Limitierte Sammelkarte – automatisch für jede gestaltete Kugel ----------
insert into public.sammelkarten (code, titel, untertitel, beschreibung, kategorie_id, bedingung, bedingung_wert, punkte, seltenheit, gueltig_von, gueltig_bis, bild_url, reihenfolge)
select 'weihnachtskugel-2026', 'Ein Licht am Baum', 'Limitiert · Fanwelt-Weihnacht 2026',
       'Gestalte zwischen dem 15. und 23. Dezember 2026 deine eigene Kugel für den Fanwelt-Weihnachtsbaum.',
       (select id from public.sammel_kategorien where name = 'Exklusive Sondereditionen'),
       'manuell', 1, 50, 'Legendär', '2026-12-15', '2026-12-23', 'img/karten/weihnachtskugel-2026.svg', 113
on conflict (code) do nothing;

create or replace function public.weihnachtskugel_karte() returns trigger
language plpgsql security definer set search_path = public as $$
declare k public.sammelkarten;
begin
  select * into k from public.sammelkarten where code = 'weihnachtskugel-' || new.jahr and aktiv;
  if found then
    insert into public.sammel_freischaltungen (user_id, karte_id, punkte)
    select new.user_id, k.id, k.punkte where exists (select 1 from public.profiles where id = new.user_id)
    on conflict (user_id, karte_id) do nothing;
  end if;
  return new;
end; $$;
drop trigger if exists weihnachtskugel_karte on public.weihnachtskugeln;
create trigger weihnachtskugel_karte after insert on public.weihnachtskugeln
  for each row execute function public.weihnachtskugel_karte();

-- ---------- 6) Statistik: neue Seite erlauben ----------
create or replace function public.statistik_zaehlen(p_art text, p_name text) returns void
language plpgsql security definer set search_path = public as $$
declare
  n text := left(trim(coalesce(p_name, '')), 120);
begin
  if p_art = 'besuch' then
    n := 'Besuch';
  elsif p_art = 'seite' then
    if n not in ('start','news','konzerte','erlebnisse','charts','diskografie','auszeichnungen',
                 'gaestebuch','chat','hinter-den-zeilen','voting','login','profil','impressum','datenschutz',
                 'fanpass','ueber-uns','ranking','mein-bereich','musikpreise','erfolge','sammelalbum',
                 'mitglieder','mitglied','hall-of-fame','urkunde','weihnachten') then return; end if;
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

notify pgrst, 'reload schema';
select 'Weihnachtsbaum bereit 🎄' as status, (select enthuellung from public.weihnachten where jahr = 2026) as enthuellung;
