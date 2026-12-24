-- =====================================================================
--  UPDATE 126: News „Frohe Weihnachten, liebe Fanwelt!“ (Weihnachtsbrief)
--  Erscheint AUTOMATISCH am 24.12.2026 um 10:00 Uhr (mit Ping im Fan-Chat).
--  Vorher img/news-weihnachtsbrief-2026.jpg hochladen (unsere eigene Grafik).
--  Bis 10 Uhr ist die News ein Entwurf (nur Admins sehen sie). Darf mehrfach ausgeführt werden.
-- =====================================================================
drop table if exists pg_temp.neue_news;
create temporary table neue_news as
select 'Frohe Weihnachten, liebe Fanwelt! 🎄💛'::text as titel,
'Heiligabend ist da – und bevor heute Abend unser Baum zu leuchten beginnt, möchte ich euch einen kleinen Weihnachtsbrief schreiben:

✉️ LIEBE FANWELT,
was für ein Jahr! Aus einer kleinen Idee ist ein Ort geworden, an dem sich so viele Helene-Fans jeden Tag begegnen – im Fan-Chat, beim Mitfiebern, beim Sammeln und jetzt an unserem gemeinsamen Weihnachtsbaum.

Danke, dass ihr dabei seid und diese Fanwelt mit so viel Herz füllt. Jede Nachricht, jede Kugel und jedes Lachen im Chat macht sie zu etwas ganz Besonderem.

Ich wünsche euch und euren Liebsten ein wunderschönes, friedliches Weihnachtsfest – voller Musik, Wärme und Momente, die ins Herz gehen.

🎄 HEUTE UM 18 UHR GEHEN DIE LICHTER AN
93 Weihnachtskugeln hängen an unserem Fanwelt-Baum – jede mit einer ganz persönlichen Botschaft. Heute um 18 Uhr wird der Baum enthüllt, und ihr könnt alle Kugeln anschauen. Für alle Mitglieder wartet dann außerdem eine kleine Überraschung. 🎁

📺 UND MORGEN: DIE HELENE FISCHER-SHOW
Am 1. Weihnachtstag um 20:15 Uhr im ZDF – ab 20 Uhr schauen wir gemeinsam im Fan-Chat.

Frohe Weihnachten & von Herzen,
Euer Mike – Kogario'::text as inhalt,
'img/news-weihnachtsbrief-2026.jpg'::text as bild_url,
null::text as bild_quelle,
'🎄 Zum Weihnachtsbaum'::text as knopf1_text, 'weihnachten.html'::text as knopf1_url,
'💬 Zum Fan-Chat'::text as knopf2_text, 'chat.html'::text as knopf2_url;

update public.news n set inhalt = x.inhalt, bild_url = x.bild_url, bild_quelle = x.bild_quelle, knopf1_text = x.knopf1_text, knopf1_url = x.knopf1_url,
       knopf2_text = x.knopf2_text, knopf2_url = x.knopf2_url
  from neue_news x where n.titel = x.titel;

insert into public.news (titel, inhalt, bild_url, bild_quelle, knopf1_text, knopf1_url, knopf2_text, knopf2_url, veroeffentlicht, created_at)
select titel, inhalt, bild_url, bild_quelle, knopf1_text, knopf1_url, knopf2_text, knopf2_url, false, timestamptz '2026-12-24 10:00:00+01' from neue_news x
 where not exists (select 1 from public.news n where n.titel = x.titel);

-- Zeitplan: 24.12. 09:00 UTC = 10:00 Uhr deutscher Zeit → freischalten, danach Zeitplan löschen
create extension if not exists pg_cron with schema pg_catalog;
select cron.unschedule(jobid) from cron.job where jobname = 'news-weihnachtsbrief-2026';
select cron.schedule('news-weihnachtsbrief-2026', '0 9 24 12 *', $job$
  update public.news set veroeffentlicht = true, created_at = now()
   where titel = 'Frohe Weihnachten, liebe Fanwelt! 🎄💛' and not veroeffentlicht;
  select cron.unschedule('news-weihnachtsbrief-2026');
$job$);

select titel, veroeffentlicht, created_at at time zone 'Europe/Berlin' as erscheint_am from public.news where titel like 'Frohe Weihnachten, liebe Fanwelt%';
select jobname, schedule as zeitplan_utc from cron.job where jobname = 'news-weihnachtsbrief-2026';
