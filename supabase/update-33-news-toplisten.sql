-- =====================================================================
--  UPDATE 33: News „Neu: Deine Top-Listen!“
--  Einmal im Supabase SQL-Editor ausführen. Mehrfach möglich –
--  die News wird nur angelegt, wenn es sie noch nicht gibt.
--  Der Hinweis im Fan-Chat erscheint automatisch (update-21).
--  Gäste sehen nur Überschrift, Bild und den ersten Absatz (update-23).
-- =====================================================================

insert into public.news (titel, inhalt, bild_url, knopf1_text, knopf1_url, knopf2_text, knopf2_url, veroeffentlicht, created_at)
select 'Neu: Deine Top-Listen! 🧩❤️',
'Welcher Song ist deine Nummer 1? Ab sofort kannst du als Mitglied zu jedem Studioalbum von Helene dein ganz persönliches Ranking puzzeln – und es als schönes Bild mit allen teilen.

💿 Album wählen
Im Menü unter „Mein Bereich“ → „Meine Top-Listen“ findest du zu jedem Studioalbum eine eigene Liste. Und wer sich gar nicht festlegen will: Bei „Alle Studioalben“ kannst du deine Lieblingssongs aus allen Alben zusammen ranken.

🧩 Puzzeln
Zieh die Songs wie Puzzleteile auf deine Plätze – oder tippe erst einen Song und dann den Platz an. Die Liste hat so viele Plätze, wie das Album Songs hat (höchstens 20). Gespeichert wird alles automatisch – du kannst also jederzeit weitermachen oder umsortieren.

⭐ Persönlich machen
Vergib bis zu fünf Sterne, schreib ein paar Worte zu deinem Ranking und such dir die Farbe für dein Bild aus.

📱 Teilen
Lade dein Ranking als Bild herunter – als Beitrag oder als Story, mit deinem Namen und deinem Instagram. Markiere uns mit @helene_fischer_fanwelt – die schönsten Listen teilen wir in unserer Story!

✍️ Markiere die Autoren!
Hinter jedem Song stecken Menschen, die ihn geschrieben haben. Deshalb steht auf deinem Bild jetzt auch, wer deinen Platz-1-Song geschrieben hat – wenn wir den Autor kennen, schlagen wir ihn dir automatisch vor, sonst trägst du ihn einfach selbst ein. Markiere die Autorin oder den Autor beim Posten auf Instagram – so sehen sie, wie sehr ihr ihre Songs liebt!

✅ Du entscheidest
Mit einem Häkchen legst du für jede Liste selbst fest, ob andere Mitglieder sie in deinem Profil sehen dürfen. Ohne Häkchen bleibt sie ganz für dich allein. Ändern kannst du das jederzeit – direkt in der Top-Liste oder in der neuen Übersicht.

🏠 Neu: „Mein Bereich“ → „Übersicht“
Dort findest du ab sofort alles Persönliche auf einen Blick: deine Top-Listen mit den Häkchen, die Alben, die noch offen sind, deinen Fanpass und deine Stimme beim Fan-Voting.

Wir sind schon riesig gespannt auf eure Listen! 🤍',
'img/toplisten-news.jpg',
'Zu meinen Top-Listen', 'ranking.html',
'Zur Übersicht', 'mein-bereich.html',
true, now()
where not exists (select 1 from public.news where titel like 'Neu: Deine Top-Listen%');

-- Kontrolle
select id, titel, created_at from public.news order by created_at desc limit 3;
