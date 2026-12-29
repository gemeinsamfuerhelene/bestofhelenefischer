-- =====================================================================
--  UPDATE 151: News „Morgen geht's los: Der Song Contest startet!“
--  Wird jetzt angelegt, aber NOCH NICHT angezeigt – sie erscheint automatisch
--  am Sonntag, 3. Januar 2027, um 9:00 Uhr (mit Hinweis im Fan-Chat).
--  Vorher img/news-hfsc-start-2027.jpg hochladen. Darf mehrfach ausgeführt werden.
-- =====================================================================
drop table if exists pg_temp.neue_news;
create temporary table neue_news as
select 'Morgen geht''s los: Der Helene Fischer Song Contest startet! 🎤'::text as titel,
'Ihr Lieben, morgen ist es so weit: Am Montag, 4. Januar, startet der Helene Fischer Song Contest 2027! 🎤

🪶 RUNDE 1: „VON HIER BIS UNENDLICH“ (2006)
Wir beginnen mit Helenes erstem Album. Abstimmen könnt ihr ab Montag, 0 Uhr, bis Sonntag, 10. Januar, 18 Uhr. Ihr vergebt 12, 10, 8, 7 … bis 1 Punkt an zehn Songs – wie beim ESC.

📍 BEIM ERSTEN MAL: DEIN BUNDESLAND
Vor eurer ersten Stimme wählt ihr, aus welchem Bundesland (oder Land) ihr abstimmt. Jede Region ergibt eine eigene Jury-Wertung. Diese Angabe gilt für den ganzen Contest und lässt sich danach nicht mehr ändern.

📺 SONNTAG, 20 UHR: DIE LIVE-ERGEBNIS-SHOW
Die Punkte werden live verkündet – bei allen gleichzeitig. Also pünktlich dabei sein und im Fan-Chat mitfiebern! 🥁

❄️ NEU: FANPUNKTE IM FANWELT-PASS
Jede Stimme bringt euch +30 Fanpunkte – und an jedem Showtag zählt alles, was ihr in der Fanwelt macht, doppelt.

🗓️ SO GEHT ES WEITER
Jede Woche ist ein neues Album dran, bis alle zehn an der Reihe waren. Danach folgen die Auslosung am 13. März, die Halbfinals am 16. und 18. März und das große Finale am Samstag, 20. März 2027. 🏆

Mitmachen können alle Mitglieder der Fanwelt, kostenlos.

Zehn Federn. Ein Herz. Gemeinsam WIR.
Euer Mike – Kogario

Eine inoffizielle Aktion der Helene Fischer Fanwelt – keine Aktion von Helene Fischer, ihrem Label oder der EBU.'::text as inhalt,
'img/news-hfsc-start-2027.jpg'::text as bild_url,
'🎤 Zum Song Contest'::text as knopf1_text, 'song-contest.html'::text as knopf1_url,
'💬 Zum Fan-Chat'::text as knopf2_text, 'chat.html'::text as knopf2_url;

update public.news n set inhalt = x.inhalt, bild_url = x.bild_url, knopf1_text = x.knopf1_text, knopf1_url = x.knopf1_url, knopf2_text = x.knopf2_text, knopf2_url = x.knopf2_url
  from neue_news x where n.titel = x.titel;
insert into public.news (titel, inhalt, bild_url, bild_quelle, knopf1_text, knopf1_url, knopf2_text, knopf2_url, veroeffentlicht, created_at)
select titel, inhalt, bild_url, null, knopf1_text, knopf1_url, knopf2_text, knopf2_url, false, timestamptz '2027-01-03 09:00+01' from neue_news x
 where not exists (select 1 from public.news n where n.titel = x.titel);

-- Automatisch veröffentlichen: So 3.1.2027, 9:00 Uhr deutscher Zeit (= 8:00 UTC)
create or replace function public.news_hfsc_start_veroeffentlichen() returns void
language plpgsql security definer set search_path = public as $$
begin
  if now() < timestamptz '2027-01-03 09:00:00+01' then return; end if;
  update public.news set veroeffentlicht = true, created_at = now()
   where titel = 'Morgen geht''s los: Der Helene Fischer Song Contest startet! 🎤' and not veroeffentlicht;
end $$;
revoke all on function public.news_hfsc_start_veroeffentlichen() from public, anon, authenticated;

create extension if not exists pg_cron with schema pg_catalog;
select cron.unschedule(jobid) from cron.job where jobname = 'news-hfsc-start';
select cron.schedule('news-hfsc-start', '0 8 3 1 *', $job$
  select public.news_hfsc_start_veroeffentlichen();
  select cron.unschedule('news-hfsc-start');
$job$);

-- Kontrolle: veroeffentlicht = false (bis 3.1.), Zeitplan „0 8 3 1 *“
select n.titel, n.veroeffentlicht, (select schedule from cron.job where jobname = 'news-hfsc-start') as zeitplan_utc
  from public.news n where n.titel like 'Morgen geht''s los: Der Helene Fischer Song Contest%';
