-- =====================================================================
--  UPDATE 19: Fan-Voting „Deine Top 3“
--  Einmal im Supabase SQL-Editor ausführen. Mehrfach möglich.
--
--  - Den Zeitraum stellst du im Admin ein (Reiter „Voting“).
--  - Die Songs kommen automatisch aus der Titelliste des Albums (z. B. „WIR“).
--  - Abstimmen dürfen nur angemeldete Mitglieder: eine Stimme pro Konto,
--    bis zum Ende änderbar. Platz 1 = 3 Punkte, Platz 2 = 2, Platz 3 = 1.
--  - KEIN Zwischenstand: Das Ergebnis gibt die Datenbank erst nach dem Ende
--    heraus – an niemanden vorher, auch nicht an den Admin.
--    Der Admin sieht vorher nur, WIE VIELE abgestimmt haben.
-- =====================================================================

-- ---------- 1) Votings (Einstellungen) ----------
create table if not exists public.votings (
  id            bigint generated always as identity primary key,
  titel         text not null default 'Deine Top 3 aus „WIR“' check (char_length(titel) <= 120),
  beschreibung  text check (char_length(beschreibung) <= 1500),
  album         text not null default 'WIR' check (char_length(album) <= 200),
  start_am      timestamptz not null,
  ende_am       timestamptz not null,
  created_at    timestamptz not null default now(),
  check (ende_am > start_am)
);
revoke all on public.votings from anon, public;
grant select on public.votings to anon, authenticated;
grant insert, update, delete on public.votings to authenticated;
alter table public.votings enable row level security;
drop policy if exists "Alle sehen Votings" on public.votings;
drop policy if exists "Admin verwaltet Votings" on public.votings;
create policy "Alle sehen Votings" on public.votings for select to anon, authenticated using (true);
create policy "Admin verwaltet Votings" on public.votings for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- ---------- 2) Songs eines Votings (aus der Titelliste des Albums) ----------
--  Nummern („1.“, „01 -“), Laufzeiten („3:45“) und Überschriften („CD 1“, „Bonus:“) werden entfernt.
create or replace function public.voting_songs(p_voting bigint)
returns table (nr int, song text)
language sql stable security definer set search_path = public as $$
  with album as (
    select r.trackliste from public.releases r
      join public.votings v on lower(btrim(r.titel)) = lower(btrim(v.album))
     where v.id = p_voting
     order by r.erscheinungsdatum desc nulls last limit 1
  ), zeilen as (
    select z.zeile, z.ord
      from album, regexp_split_to_table(coalesce(album.trackliste, ''), E'\n') with ordinality as z(zeile, ord)
  ), sauber as (
    select ord,
           btrim(regexp_replace(regexp_replace(btrim(zeile),
             '^\s*\d{1,3}\s*[\.\):\-–]?\s*', ''),          -- Nummer vorne
             '\s*[\(\[]?\d{1,2}:\d{2}[\)\]]?\s*$', '')) as song   -- Laufzeit hinten
      from zeilen
     where btrim(zeile) <> ''
       and btrim(zeile) !~* '^(cd|disc|disk|dvd|blu-?ray|bonus|bonustitel|bonustracks?|seite\s*[ab12])\s*[0-9]*\s*:?$'
  ), eindeutig as (
    select distinct on (lower(song)) song, ord from sauber where song <> '' order by lower(song), ord
  )
  select (row_number() over (order by ord))::int as nr, song from eindeutig order by ord;
$$;

-- ---------- 3) Stimmen ----------
create table if not exists public.voting_stimmen (
  id          bigint generated always as identity primary key,
  voting_id   bigint not null references public.votings(id) on delete cascade,
  user_id     uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  platz1      text not null,
  platz2      text not null,
  platz3      text not null,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  constraint voting_eine_stimme unique (voting_id, user_id)
);
revoke all on public.voting_stimmen from anon, public;
grant select (id, voting_id, user_id, platz1, platz2, platz3, created_at, updated_at) on public.voting_stimmen to authenticated;
grant insert (voting_id, platz1, platz2, platz3) on public.voting_stimmen to authenticated;
grant update (platz1, platz2, platz3) on public.voting_stimmen to authenticated;
grant delete on public.voting_stimmen to authenticated;
alter table public.voting_stimmen enable row level security;
drop policy if exists "Eigene Stimme sehen" on public.voting_stimmen;
drop policy if exists "Abstimmen" on public.voting_stimmen;
drop policy if exists "Eigene Stimme ändern" on public.voting_stimmen;
drop policy if exists "Eigene Stimme zurückziehen" on public.voting_stimmen;
-- Jeder sieht NUR seine eigene Stimme (auch der Admin sieht keine fremden Stimmen)
create policy "Eigene Stimme sehen" on public.voting_stimmen for select to authenticated using (user_id = auth.uid());
create policy "Abstimmen" on public.voting_stimmen for insert to authenticated with check (user_id = auth.uid());
create policy "Eigene Stimme ändern" on public.voting_stimmen for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "Eigene Stimme zurückziehen" on public.voting_stimmen for delete to authenticated
  using (user_id = auth.uid() and exists (select 1 from public.votings v where v.id = voting_id and now() < v.ende_am));

-- Prüfung: läuft das Voting? drei verschiedene Songs aus dem Album?
create or replace function public.voting_stimme_pruefen() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  v public.votings;
begin
  select * into v from public.votings where id = new.voting_id;
  if not found then raise exception 'Dieses Voting gibt es nicht.'; end if;
  if now() < v.start_am then raise exception 'Das Voting hat noch nicht begonnen.'; end if;
  if now() >= v.ende_am then raise exception 'Das Voting ist bereits beendet.'; end if;
  if tg_op = 'UPDATE' and (new.voting_id <> old.voting_id or new.user_id <> old.user_id) then
    raise exception 'Ungültige Stimme.';
  end if;
  new.platz1 := btrim(new.platz1); new.platz2 := btrim(new.platz2); new.platz3 := btrim(new.platz3);
  if lower(new.platz1) in (lower(new.platz2), lower(new.platz3)) or lower(new.platz2) = lower(new.platz3) then
    raise exception 'Bitte wähle drei verschiedene Songs.';
  end if;
  if (select count(*) from public.voting_songs(new.voting_id) s
       where lower(s.song) in (lower(new.platz1), lower(new.platz2), lower(new.platz3))) < 3 then
    raise exception 'Bitte wähle nur Songs aus der Liste.';
  end if;
  new.updated_at := now();
  return new;
end; $$;
drop trigger if exists voting_stimme_pruefen on public.voting_stimmen;
create trigger voting_stimme_pruefen before insert or update on public.voting_stimmen
  for each row execute function public.voting_stimme_pruefen();

-- (Zurückziehen geht nur, solange das Voting läuft – siehe Regel oben)
drop trigger if exists voting_stimme_loeschen_pruefen on public.voting_stimmen;
drop function if exists public.voting_stimme_loeschen_pruefen();

-- ---------- 4) Ergebnis – erst NACH dem Ende, für alle ----------
create or replace function public.voting_ergebnis(p_voting bigint)
returns table (platz int, song text, punkte int, erste int, zweite int, dritte int, nennungen int)
language sql stable security definer set search_path = public as $$
  with v as (select * from public.votings where id = p_voting and now() >= ende_am),
  stimmen as (
    select s.platz1 as song, 3 as p, 1 as e, 0 as z, 0 as d from public.voting_stimmen s, v where s.voting_id = v.id
    union all
    select s.platz2, 2, 0, 1, 0 from public.voting_stimmen s, v where s.voting_id = v.id
    union all
    select s.platz3, 1, 0, 0, 1 from public.voting_stimmen s, v where s.voting_id = v.id
  ), summe as (
    select so.song, coalesce(sum(st.p), 0)::int as punkte, coalesce(sum(st.e), 0)::int as erste,
           coalesce(sum(st.z), 0)::int as zweite, coalesce(sum(st.d), 0)::int as dritte,
           count(st.song)::int as nennungen, so.nr
      from v, public.voting_songs(v.id) so
      left join stimmen st on lower(st.song) = lower(so.song)
     group by so.song, so.nr
  )
  select (rank() over (order by punkte desc, erste desc, zweite desc))::int, song, punkte, erste, zweite, dritte, nennungen
    from summe order by punkte desc, erste desc, zweite desc, nr;
$$;

-- Teilnehmerzahl: nach dem Ende für alle, vorher nur für den Admin
create or replace function public.voting_teilnehmer(p_voting bigint)
returns int
language sql stable security definer set search_path = public as $$
  select case when public.is_admin() or exists (select 1 from public.votings where id = p_voting and now() >= ende_am)
              then (select count(*)::int from public.voting_stimmen where voting_id = p_voting)
              else null end;
$$;

revoke execute on function public.voting_songs(bigint) from public;
revoke execute on function public.voting_ergebnis(bigint) from public;
revoke execute on function public.voting_teilnehmer(bigint) from public;
grant execute on function public.voting_songs(bigint) to anon, authenticated;
grant execute on function public.voting_ergebnis(bigint) to anon, authenticated;
grant execute on function public.voting_teilnehmer(bigint) to anon, authenticated;

-- ---------- 5) Statistik: Voting-Seite mitzählen ----------
create or replace function public.statistik_zaehlen(p_art text, p_name text) returns void
language plpgsql security definer set search_path = public as $$
declare
  n text := left(trim(coalesce(p_name, '')), 120);
begin
  if p_art = 'besuch' then
    n := 'Besuch';
  elsif p_art = 'seite' then
    if n not in ('start','news','konzerte','erlebnisse','charts','diskografie','auszeichnungen',
                 'gaestebuch','chat','hinter-den-zeilen','voting','login','profil','impressum','datenschutz') then return; end if;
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
