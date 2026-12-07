-- =====================================================================
--  UPDATE 26: Fanpass – feste Mitgliedsnummer für jedes Mitglied
--  Einmal im Supabase SQL-Editor ausführen. Mehrfach möglich.
--  Jedes Mitglied bekommt NUR die eigenen Daten (Name, Beitritt, Nummer).
-- =====================================================================
-- Feste Mitgliedsnummer: wird EINMAL vergeben und ändert sich nie wieder –
-- auch nicht, wenn ein anderes Mitglied sein Konto löscht.
create sequence if not exists public.mitgliedsnummer_seq;
alter table public.profiles add column if not exists mitgliedsnummer bigint unique;

-- Bisherige Mitglieder nach Anmeldereihenfolge durchnummerieren (nur wer noch keine Nummer hat)
with offen as (
  select id, row_number() over (order by created_at, id) as rn from public.profiles where mitgliedsnummer is null
), start as (select coalesce(max(mitgliedsnummer), 0) as s from public.profiles)
update public.profiles p set mitgliedsnummer = start.s + offen.rn from offen, start where p.id = offen.id;
select setval('public.mitgliedsnummer_seq', greatest(coalesce((select max(mitgliedsnummer) from public.profiles), 0), 1),
              (select max(mitgliedsnummer) from public.profiles) is not null);

-- Neue Mitglieder bekommen automatisch die nächste Nummer
create or replace function public.mitgliedsnummer_vergeben() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.mitgliedsnummer is null then new.mitgliedsnummer := nextval('public.mitgliedsnummer_seq'); end if;
  return new;
end; $$;
drop trigger if exists mitgliedsnummer_vergeben on public.profiles;
create trigger mitgliedsnummer_vergeben before insert on public.profiles
  for each row execute function public.mitgliedsnummer_vergeben();

-- Niemand kann seine Nummer selbst ändern
revoke update (mitgliedsnummer) on public.profiles from authenticated;

create or replace function public.mein_fanpass()
returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object('username', p.username, 'seit', p.created_at, 'nummer', p.mitgliedsnummer)
    from public.profiles p where p.id = auth.uid();
$$;
revoke execute on function public.mein_fanpass() from public, anon;
grant execute on function public.mein_fanpass() to authenticated;

-- Statistik: neue Seiten (Fanpass, Über uns, Top-Listen) mitzählen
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
                 'fanpass','ueber-uns','ranking') then return; end if;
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
