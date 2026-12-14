-- =====================================================================
--  UPDATE 88: News „Freunde einladen“ 💌
--  Vorher: update-87 ausführen und img/news-freunde-einladen.jpg hochladen.
--  Darf mehrfach ausgeführt werden.
-- =====================================================================
drop table if exists pg_temp.neue_news;
create temporary table neue_news as
select 'Neu: Freunde einladen & die Kartenreihe „Gemeinsam WIR“ 💌'::text as titel,
'Unsere Fanwelt lebt von euch – und jetzt könnt ihr sie gemeinsam noch größer machen! Ab sofort hat jedes Mitglied einen persönlichen Einladungslink. Du findest ihn unter „Mein Bereich“ → „💌 Freunde einladen“.

💛 So funktioniert''s
Schick deinen Link an Freunde, Familie oder Fans, die Helene genauso lieben wie du. Wer sich darüber registriert, ist dein eingeladener Fan. Gezählt wird die Einladung, sobald dein Fan wirklich angekommen ist: E-Mail bestätigt, seit 3 Tagen dabei, an 3 verschiedenen Tagen vorbeigeschaut und 3 von 6 Aktivitäten erledigt (z. B. Fanpass erstellt, Top-Liste gespeichert oder News gelesen). Wie weit deine Freunde schon sind, siehst du jederzeit in deinem Einladungsbereich.

✦ Die neue Kartenreihe „Gemeinsam WIR“
Für jeden Fan, den du in die Fanwelt holst, wartet eine besondere Sammelkarte – mit so vielen Punkten wie nirgendwo sonst im Album:
• 1 Fan: „Zwei Herzen, ein WIR“ – 60 Punkte
• 3 Fans: „Unser kleiner Kreis“ – 150 Punkte
• 5 Fans: „Gemeinsam leuchten“ – 250 Punkte
• 10 Fans: „Stimme der Fanwelt“ – 500 Punkte
• 20 Fans: „Herz der Fanwelt“ – 1.000 Punkte
Und deine Freunde gehen auch nicht leer aus: Sie bekommen die Karte „Willkommen im WIR“ (40 Punkte).

🤝 Fair Play
Bitte legt keine Zweitkonten für euch selbst an. Einladungen von derselben Internetverbindung schauen wir uns vorher kurz an – wohnt ihr zusammen, ist das natürlich kein Problem.

Wir freuen uns auf viele neue Gesichter in unserem WIR! ♥

Euer Mike – Kogario'::text as inhalt,
'img/news-freunde-einladen.jpg'::text as bild_url,
'💌 Zu meinem Einladungslink'::text as knopf1_text, 'einladen.html'::text as knopf1_url,
'✦ Zum Sammelalbum'::text as knopf2_text, 'sammelalbum.html'::text as knopf2_url;

update public.news n set inhalt = x.inhalt, bild_url = x.bild_url, knopf1_text = x.knopf1_text, knopf1_url = x.knopf1_url,
       knopf2_text = x.knopf2_text, knopf2_url = x.knopf2_url
  from neue_news x where n.titel = x.titel;

insert into public.news (titel, inhalt, bild_url, knopf1_text, knopf1_url, knopf2_text, knopf2_url, veroeffentlicht, created_at)
select titel, inhalt, bild_url, knopf1_text, knopf1_url, knopf2_text, knopf2_url, true, now() from neue_news x
 where not exists (select 1 from public.news n where n.titel = x.titel);

select id, titel, created_at from public.news order by created_at desc limit 3;
