-- =====================================================================
--  UPDATE 121: Spotify-Album-Links für „Reinhören“ beim Song Contest 🎧
--  Neue Spalte releases.spotify_url – eintragen in der Verwaltung unter
--  💿 Musik → Diskografie → Album bearbeiten → „Spotify-Album-Link“.
--  Mehrfach ausführbar.
-- =====================================================================
alter table public.releases add column if not exists spotify_url text;
notify pgrst, 'reload schema';

-- Kontrolle: welche Song-Contest-Alben haben schon einen Spotify-Link?
select r.titel as album, (select spotify_url from public.releases x where lower(btrim(x.titel)) = lower(btrim(r.album)) and x.spotify_url is not null limit 1) as spotify
  from public.hfsc_runden r where r.art = 'vorrunde' and r.nr > 0 order by r.nr;
