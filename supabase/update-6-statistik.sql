-- =====================================================================
--  UPDATE 6: Anonyme Besucherstatistik (ohne Cookies, ohne IP, ohne Personenbezug)
--  Gezählt wird nur: Tag + was aufgerufen wurde + ob angemeldet → eine Zahl.
--  Einmal im Supabase SQL-Editor ausführen (nach update-5). Mehrfach möglich.
-- =====================================================================
create table if not exists public.statistik (
  tag        date    not null,
  art        text    not null check (art in ('besuch','seite','album','link')),
  name       text    not null check (char_length(name) between 1 and 120),
  angemeldet boolean not null default false,
  anzahl     integer not null default 0,
  primary key (tag, art, name, angemeldet)
);

alter table public.statistik enable row level security;
drop policy if exists "Nur Admins lesen" on public.statistik;
create policy "Nur Admins lesen" on public.statistik for select to authenticated using (public.is_admin());
revoke all on public.statistik from anon, authenticated;
grant select on public.statistik to authenticated;

-- Zählen geht nur über diese Funktion – mit festen erlaubten Werten,
-- damit niemand beliebigen Unsinn in die Statistik schreiben kann.
create or replace function public.statistik_zaehlen(p_art text, p_name text) returns void
language plpgsql security definer set search_path = public as $$
declare
  n text := left(trim(coalesce(p_name, '')), 120);
begin
  if p_art = 'besuch' then
    n := 'Besuch';
  elsif p_art = 'seite' then
    if n not in ('start','news','konzerte','erlebnisse','charts','diskografie','auszeichnungen',
                 'gaestebuch','login','profil','impressum','datenschutz') then return; end if;
  elsif p_art = 'album' then
    if not exists (select 1 from public.releases where titel = n) then return; end if;
  elsif p_art = 'link' then
    if n not in ('Spotify','Apple Music','Offizieller Shop','Instagram','Facebook','YouTube','TikTok','Offizielle Webseite') then return; end if;
  else
    return;
  end if;
  insert into public.statistik (tag, art, name, angemeldet, anzahl)
  values ((now() at time zone 'Europe/Berlin')::date, p_art, n, auth.uid() is not null, 1)
  on conflict (tag, art, name, angemeldet) do update set anzahl = public.statistik.anzahl + 1;
end; $$;
revoke execute on function public.statistik_zaehlen(text, text) from public;
grant execute on function public.statistik_zaehlen(text, text) to anon, authenticated;
