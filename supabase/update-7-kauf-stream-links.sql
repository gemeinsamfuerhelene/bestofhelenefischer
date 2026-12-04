-- =====================================================================
--  UPDATE 7: Kauf- und Streaming-Link je Album
--  Einmal im Supabase SQL-Editor ausführen (nach update-6). Mehrfach möglich.
-- =====================================================================
alter table public.releases
  add column if not exists kauf_url   text,   -- physisch: CD / Vinyl / Box (z. B. offizieller Shop)
  add column if not exists stream_url text;   -- Streaming (z. B. Spotify oder ein Link für alle Dienste)

-- Statistik: auch Klicks auf "Album kaufen" / "Album streamen" zählen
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
