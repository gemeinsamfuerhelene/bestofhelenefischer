-- =====================================================================
--  UPDATE 138: News „Euer Weihnachts-Fanpass ist da!“
--  Wird als Entwurf angelegt und HEUTE (26.12.) um 13:00 Uhr automatisch veröffentlicht
--  (zeitgleich mit dem Insta-Beitrag). Vorher img/news-weihnachts-fanpass-2026.jpg hochladen.
--  Darf mehrfach ausgeführt werden.
-- =====================================================================
drop table if exists pg_temp.neue_news;
create temporary table neue_news as
select 'Euer Weihnachts-Fanpass ist da! 🎄✨'::text as titel,
'Über die Feiertage gibt es euren Fanpass in einer ganz besonderen Ausgabe: der Weihnachtsedition 2026!

🎄 WAS IST ANDERS?
Der Weihnachts-Fanpass kommt im festlichen Look – mit eurem Namen, eurer Fanpass-Nummer und eurem Lieblings-Weihnachtssong, den ihr selbst aussuchen könnt.

✨ EURE KUGEL VOM BAUM
Wer bis Heiligabend eine Kugel für unseren Fanwelt-Weihnachtsbaum gestaltet hat, findet sie jetzt auf seinem Pass. Ein schönes Andenken an unser erstes gemeinsames Weihnachten in der Fanwelt. 💛

📲 SO GEHT''S
Einfach „Mein Fanpass“ öffnen – die Weihnachtsedition ist schon voreingestellt. Lieblingssong auswählen, fertig! Ihr könnt den Pass ausdrucken oder als Story-Bild speichern.

📸 TEILEN ERWÜNSCHT
Postet euren Weihnachts-Fanpass gern in eurer Instagram-Story und markiert uns mit @helene_fischer_fanwelt – die schönsten Pässe teilen wir!

Die Weihnachtsedition gibt es nur bis zum 6. Januar. 🎁'::text as inhalt,
'img/news-weihnachts-fanpass-2026.jpg'::text as bild_url,
'Grafik: Helene Fischer Fanwelt (Beispiel-Pass)'::text as bild_quelle,
'🎄 Zu meinem Fanpass'::text as knopf1_text, 'fanpass.html'::text as knopf1_url,
'🎟️ Meine Tickets'::text as knopf2_text, 'fanpass.html#tickets'::text as knopf2_url;

update public.news n set inhalt = x.inhalt, bild_url = x.bild_url, bild_quelle = x.bild_quelle, knopf1_text = x.knopf1_text, knopf1_url = x.knopf1_url,
       knopf2_text = x.knopf2_text, knopf2_url = x.knopf2_url
  from neue_news x where n.titel = x.titel;

insert into public.news (titel, inhalt, bild_url, bild_quelle, knopf1_text, knopf1_url, knopf2_text, knopf2_url, veroeffentlicht, created_at)
select titel, inhalt, bild_url, bild_quelle, knopf1_text, knopf1_url, knopf2_text, knopf2_url, false, '2026-12-26 13:00+01' from neue_news x
 where not exists (select 1 from public.news n where n.titel = x.titel);

-- Zeitplan: 26.12. um 13:00 Uhr deutscher Zeit = 12:00 UTC
create extension if not exists pg_cron with schema pg_catalog;
select cron.unschedule(jobid) from cron.job where jobname = 'news-weihnachts-fanpass-2026';
select cron.schedule('news-weihnachts-fanpass-2026', '0 12 26 12 *', $job$
  update public.news set veroeffentlicht = true, created_at = now()
   where titel = 'Euer Weihnachts-Fanpass ist da! 🎄✨' and not veroeffentlicht;
  select cron.unschedule('news-weihnachts-fanpass-2026');
$job$);

select titel, veroeffentlicht, created_at at time zone 'Europe/Berlin' as erscheint_am from public.news where titel = 'Euer Weihnachts-Fanpass ist da! 🎄✨';
select jobname, schedule as zeitplan_utc from cron.job where jobname = 'news-weihnachts-fanpass-2026';
