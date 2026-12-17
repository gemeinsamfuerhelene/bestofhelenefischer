-- =====================================================================
--  UPDATE 97: Teaser-News „Ab Sonntag: Adventsverlosung“ 🎁
--  Vorher img/news-verlosung-teaser.jpg hochladen. Darf mehrfach ausgeführt werden.
-- =====================================================================
drop table if exists pg_temp.neue_news;
create temporary table neue_news as
select 'Psst … am 4. Advent startet unsere erste Verlosung! 🎁'::text as titel,
'Ihr Lieben, ihr habt die Fanwelt in so kurzer Zeit zu etwas ganz Besonderem gemacht – und dafür möchten wir Danke sagen: Am Sonntag, dem 4. Advent, startet unsere erste Verlosung exklusiv für Mitglieder!

🎁 Zu gewinnen gibt es die neue Single-CD „Was hast du mit mir gemacht“.

💡 Unser Tipp: Gestaltet schon jetzt eure Weihnachtskugel für unseren Baum! Wer eine Kugel am Baum hängen hat, bekommt bei der Verlosung automatisch ein Bonus-Los – also doppelte Gewinnchance. 🎄

Ab Sonntag reicht dann ein Klick auf „Jetzt mitmachen“. Auf der Verlosungsseite läuft schon der Countdown – schaut gern vorbei!

Euer Mike – Kogario'::text as inhalt,
'img/news-verlosung-teaser.jpg'::text as bild_url,
'🎄 Kugel gestalten'::text as knopf1_text, 'weihnachten.html'::text as knopf1_url,
'🎁 Zur Verlosung'::text as knopf2_text, 'verlosung.html'::text as knopf2_url;

update public.news n set inhalt = x.inhalt, bild_url = x.bild_url, knopf1_text = x.knopf1_text, knopf1_url = x.knopf1_url,
       knopf2_text = x.knopf2_text, knopf2_url = x.knopf2_url
  from neue_news x where n.titel = x.titel;

insert into public.news (titel, inhalt, bild_url, knopf1_text, knopf1_url, knopf2_text, knopf2_url, veroeffentlicht, created_at)
select titel, inhalt, bild_url, knopf1_text, knopf1_url, knopf2_text, knopf2_url, true, now() from neue_news x
 where not exists (select 1 from public.news n where n.titel = x.titel);

select id, titel, created_at from public.news order by created_at desc limit 3;
