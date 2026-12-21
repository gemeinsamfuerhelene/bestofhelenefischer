-- =====================================================================
--  UPDATE 112: News „Dein Sammelalbum ist jetzt ein Buch!“
--  Vorher img/news-sammelalbum-buch.jpg hochladen. Darf mehrfach ausgeführt werden.
-- =====================================================================
drop table if exists pg_temp.neue_news;
create temporary table neue_news as
select 'Dein Sammelalbum ist jetzt ein Buch! 📖 + 45 neue Karten'::text as titel,
'Unser Sammelalbum hat sich komplett verwandelt – ab sofort blätterst du durch ein echtes Album! 📖✨

🎫 DEIN FANPASS AUF DEM EINBAND
Vorne auf deinem Album klebt jetzt dein persönlicher Fanpass: dein Name, deine Fanpass-Nummer, seit wann du dabei bist – und dein Lieblingssong, wenn du ihn in deinem Steckbrief eingetragen hast. So sieht jedes Album ein bisschen anders aus.

📖 BLÄTTERN WIE IM ECHTEN ALBUM
Mit Widmungsseite, Inhaltsverzeichnis und Seiten, auf denen deine gesammelten Karten mit Fotoecken eingeklebt sind. Auf den freien Plätzen siehst du, welche Karten noch fehlen – ein Tipp darauf verrät dir, wie du sie bekommst. Am Handy einfach wischen! Lieber die alte Ansicht? Mit „☰ Als Liste“ kannst du jederzeit wechseln.

🃏 45 NEUE KARTEN IN 6 REIHEN
🎄 Feiertags-Edition – z. B. „Mitgefiebert“: Schreib am 25.12. während der Helene Fischer-Show im Fan-Chat!
🎤 Song Contest 2027 – für alle, die ab dem 4. Januar ihre Punkte vergeben
🏅 Sammler-Meilensteine – für 10, 25, 50 und 100 Karten und viele Punkte
💌 Gemeinsam WIR – für @-Erwähnungen, Geburtstagsgrüße und Stammgäste
🤫 Geheime Karten – wie man sie bekommt, bleibt ein Geheimnis …
Neue Karten erkennst du in den nächsten Tagen am goldenen „NEU“-Sticker.

🌷 SAMMELN BIS ZUM 4. APRIL
Unser erstes Album, die „Edition 2026/27“, läuft bis Sonntag, 4. April 2027 – zwei Wochen nach dem großen Song-Contest-Finale, damit ihr danach noch Zeit zum Vervollständigen habt. Damit wirklich jeder sein Album vollbekommen kann, zählen Bonuskarten (zeitlich begrenzte, Glückskarten & Co.) nicht mit. Wer alle Album-Karten hat, bekommt die legendäre Karte „Album komplett!“ – und kann sein ganzes Album als PDF-Buch herunterladen. Danach startet ein neues Album!

Viel Spaß beim Blättern und Sammeln!
Euer Mike – Kogario'::text as inhalt,
'img/news-sammelalbum-buch.jpg'::text as bild_url,
'📖 Zum Sammelalbum'::text as knopf1_text, 'sammelalbum.html'::text as knopf1_url,
'✏️ Steckbrief ausfüllen'::text as knopf2_text, 'profil.html#steckbrief'::text as knopf2_url;

update public.news n set inhalt = x.inhalt, bild_url = x.bild_url, knopf1_text = x.knopf1_text, knopf1_url = x.knopf1_url,
       knopf2_text = x.knopf2_text, knopf2_url = x.knopf2_url
  from neue_news x where n.titel = x.titel;

insert into public.news (titel, inhalt, bild_url, knopf1_text, knopf1_url, knopf2_text, knopf2_url, veroeffentlicht, created_at)
select titel, inhalt, bild_url, knopf1_text, knopf1_url, knopf2_text, knopf2_url, true, now() from neue_news x
 where not exists (select 1 from public.news n where n.titel = x.titel);

select titel, created_at from public.news where titel like 'Dein Sammelalbum ist jetzt ein Buch%';
