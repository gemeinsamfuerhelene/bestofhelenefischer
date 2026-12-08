-- =====================================================================
--  UPDATE 32: Neue Seite „Mein Bereich“ in der Statistik mitzählen
--  Einmal im Supabase SQL-Editor ausführen (mehrfach möglich).
-- =====================================================================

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
                 'fanpass','ueber-uns','ranking','mein-bereich') then return; end if;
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

