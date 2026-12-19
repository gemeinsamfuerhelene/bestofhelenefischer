-- =====================================================================
--  UPDATE 106: News „Helene Fischer Song Contest 2027“ mit Trailer 🎤
--  Vorher img/news-hfsc-2027.jpg und video/hfsc-2027-trailer.mp4 hochladen.
--  Darf mehrfach ausgeführt werden.
-- =====================================================================
drop table if exists pg_temp.neue_news;
create temporary table neue_news as
select 'Der Helene Fischer Song Contest 2027 kommt! 🎤'::text as titel,
'Ihr Lieben, jetzt wird''s groß: Ab dem 4. Januar startet der Helene Fischer Song Contest 2027 – unser großes Fan-Voting über alle zehn Studioalben, ganz im Stil des Eurovision Song Contests!

🪶 Jede Woche ein Album: Los geht''s mit „Von hier bis unendlich“ (2006), bis zum Finale kommen alle Alben an die Reihe. Die besten Songs jeder Runde ziehen weiter – insgesamt 42 Songs kämpfen danach in zwei Halbfinalen um den Einzug ins große Finale.

🗳️ Abgestimmt wird wie beim ESC: Ihr vergebt 12, 10, 8, 7 … bis 1 Punkt an zehn Songs.

🎙️ Jurys aus jedem Bundesland: Die Stimmen jeder Region ergeben eine eigene Jury-Wertung, dazu kommt das Televoting aus allen Stimmen. Im Halbfinale und Finale verkünden Fans aus den Bundesländern die Punkte ihrer Region.

📺 Jeden Sonntag um 20 Uhr gibt es die Ergebnis-Show – und das große Finale steigt am Ostersonntag, 4. April 2027. 🏆

Mitmachen können alle Mitglieder der Fanwelt, kostenlos. Alle Infos, den Fahrplan und den Countdown findet ihr ab sofort auf der Song-Contest-Seite.

Zehn Federn. Ein Herz. Gemeinsam WIR.

Euer Mike – Kogario

Eine inoffizielle Aktion der Helene Fischer Fanwelt – keine Aktion von Helene Fischer, ihrem Label oder der EBU.'::text as inhalt,
'img/news-hfsc-2027.jpg'::text as bild_url,
'video/hfsc-2027-trailer.mp4'::text as video_url,
'Musik: M.-A. Charpentier, Te Deum H.146, Prélude – Collegium Instrumentale Carmeli, Ltg. Michael Stenov (CC BY-SA 4.0, via IMSLP) · Trailer: Helene Fischer Fanwelt (CC BY-SA 4.0)'::text as bild_quelle,
'🎤 Zum Song Contest'::text as knopf1_text, 'song-contest.html'::text as knopf1_url,
'💬 Zum Fan-Chat'::text as knopf2_text, 'chat.html'::text as knopf2_url;

update public.news n set inhalt = x.inhalt, bild_url = x.bild_url, video_url = x.video_url, bild_quelle = x.bild_quelle, knopf1_text = x.knopf1_text, knopf1_url = x.knopf1_url,
       knopf2_text = x.knopf2_text, knopf2_url = x.knopf2_url
  from neue_news x where n.titel = x.titel;

insert into public.news (titel, inhalt, bild_url, video_url, bild_quelle, knopf1_text, knopf1_url, knopf2_text, knopf2_url, veroeffentlicht, created_at)
select titel, inhalt, bild_url, video_url, bild_quelle, knopf1_text, knopf1_url, knopf2_text, knopf2_url, true, now() from neue_news x
 where not exists (select 1 from public.news n where n.titel = x.titel);

select id, titel, created_at from public.news order by created_at desc limit 3;
