-- =====================================================================
--  UPDATE 120: News „Heute Abend: Die Helene Fischer-Show ist zurück!“
--  Erscheint AUTOMATISCH am 25.12.2026 um 00:00 Uhr (mit Ping im Fan-Chat).
--  Jetzt schon ausführen: Die News wird als Entwurf angelegt (nur Admins sehen sie)
--  und ein Zeitplan (pg_cron) schaltet sie um Mitternacht frei.
--  Vorher img/news-zdf-show-2026.jpg hochladen.
--  Pressefoto: ZDF-Presseportal (Archivnr. 98415-0-1), honorarfrei nur für
--  diese Sendung, Nennung „ZDF und Sandra Ludewig“ – Bild unverändert.
--  Darf mehrfach ausgeführt werden.
-- =====================================================================
drop table if exists pg_temp.neue_news;
create temporary table neue_news as
select 'Heute Abend: Die Helene Fischer-Show ist zurück! 📺🎄'::text as titel,
'Nach einem Jahr Pause ist es endlich wieder so weit: Am 1. Weihnachtstag zeigt das ZDF um 20:15 Uhr die neue Helene Fischer-Show – auch im ORF 2 und auf SRF 1 (ab 20:10 Uhr). Aufgezeichnet wurde sie in der Messehalle Düsseldorf.

🎤 DUETTE UND GROSSE GÄSTE
Helene singt mit Nina Chuba, Wincent Weiss und Unheilig – und mit den internationalen Stars Ronan Keating, Josh Groban und Lang Lang.

⭐ AUSSERDEM DABEI
Roland Kaiser, Giovanni Zarrella, Kerstin Ott, Melissa Naschenweng, Jodok Cello, Reinhold Beckmann und Die Prinzen, die sich im nächsten Jahr nach 35 Jahren von der Bühne verabschieden.

✨ SHOWMOMENTE
Zauberkünstler Hans Klok, Carolin Kebekus mit musikalischen Lachern, ein Disney-Prinzessinnen-Special mit jungen Talenten sowie die Ensembles von „MJ – Das Michael Jackson Musical“ und „Cirque du Soleil ALIZÉ“.

🍿 WIR SCHAUEN ZUSAMMEN!
Heute Abend ab 20 Uhr treffen wir uns im Fan-Chat, fiebern gemeinsam mit und teilen die schönsten Momente. Kleiner Tipp: Wer heute während der Show im Fan-Chat schreibt, bekommt die Sammelkarte „Mitgefiebert“. 😉

🔁 VERPASST?
Die Wiederholung läuft an Neujahr um 15:45 Uhr im ZDF, in der ZDF-Mediathek gibt es die Show voraussichtlich bis zum 25. Januar.

Frohe Weihnachten und einen wunderschönen Showabend!
Euer Mike – Kogario'::text as inhalt,
'img/news-zdf-show-2026.jpg'::text as bild_url,
'Foto: ZDF/Sandra Ludewig'::text as bild_quelle,
'💬 Zum Fan-Chat'::text as knopf1_text, 'chat.html'::text as knopf1_url,
'📺 TV-Termine'::text as knopf2_text, 'konzerte.html#tv'::text as knopf2_url;

update public.news n set inhalt = x.inhalt, bild_url = x.bild_url, bild_quelle = x.bild_quelle, knopf1_text = x.knopf1_text, knopf1_url = x.knopf1_url,
       knopf2_text = x.knopf2_text, knopf2_url = x.knopf2_url
  from neue_news x where n.titel = x.titel;

-- als Entwurf anlegen, datiert auf Mitternacht (so steht sie am 25.12. ganz oben)
insert into public.news (titel, inhalt, bild_url, bild_quelle, knopf1_text, knopf1_url, knopf2_text, knopf2_url, veroeffentlicht, created_at)
select titel, inhalt, bild_url, bild_quelle, knopf1_text, knopf1_url, knopf2_text, knopf2_url, false, timestamptz '2026-12-25 00:00:00+01' from neue_news x
 where not exists (select 1 from public.news n where n.titel = x.titel);

-- Zeitplan: 24.12. 23:00 UTC = 25.12. 00:00 Uhr deutscher Zeit → freischalten, danach Zeitplan löschen
create extension if not exists pg_cron with schema pg_catalog;
select cron.unschedule(jobid) from cron.job where jobname = 'news-zdf-show-2026';
select cron.schedule('news-zdf-show-2026', '0 23 24 12 *', $job$
  update public.news set veroeffentlicht = true, created_at = now()
   where titel = 'Heute Abend: Die Helene Fischer-Show ist zurück! 📺🎄' and not veroeffentlicht;
  select cron.unschedule('news-zdf-show-2026');
$job$);

-- Kontrolle: News (noch Entwurf) + geplanter Zeitpunkt
select titel, veroeffentlicht, created_at at time zone 'Europe/Berlin' as erscheint_am from public.news where titel like 'Heute Abend: Die Helene Fischer-Show%';
select jobname, schedule as zeitplan_utc from cron.job where jobname = 'news-zdf-show-2026';
