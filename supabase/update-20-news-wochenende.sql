-- =====================================================================
--  UPDATE 20: News „Das ist neu in der Fanwelt“ (Wochenende 4.–6. Dezember)
--  Einmal im Supabase SQL-Editor ausführen. Mehrfach möglich –
--  die News wird nur angelegt, wenn es sie noch nicht gibt.
-- =====================================================================

insert into public.news (titel, inhalt, bild_url, knopf1_text, knopf1_url, knopf2_text, knopf2_url, veroeffentlicht, created_at)
select 'Was für ein Wochenende: Das ist neu in der Fanwelt ✨',
'Seit Freitag ist „WIR“ da – und auch bei uns in der Fanwelt ist an diesem Wochenende eine Menge passiert. Damit ihr nichts verpasst, hier alles auf einen Blick:

🗳️ Fan-Voting: Deine Top 3 aus „WIR“
Ab Montag, 7. Dezember, 0 Uhr bis Sonntag, 13. Dezember, 23:59 Uhr wählt ihr eure drei Lieblingssongs aus dem neuen Album. Platz 1 bekommt 3 Punkte, Platz 2 zwei und Platz 3 einen. Einen Zwischenstand gibt es nicht – am 14. Dezember verraten wir die Top 20 der Fans, und für die Lieblingssongs gibt es danach Wallpaper für Handy und Computer zum Download. Abstimmen können alle angemeldeten Mitglieder.

💬 Fan-Chat
Unser Fan-Chat ist online! Ihr seht, wer gerade da ist, und bekommt einen Hinweis, wenn jemand Neues schreibt – auf Wunsch auch als Browser-Benachrichtigung über die Glocke. Damit es für alle schön bleibt, kann jeder alle 15 Sekunden eine Nachricht schicken, und über das Fähnchen könnt ihr unpassende Nachrichten melden.

💿 Diskografie
Bei den Alben findet ihr jetzt Knöpfe zum Streamen und Kaufen – immer für die Ausgabe mit allen Songs. Neu dazugekommen sind die Live-Alben „Farbenspiel Live – Die Tournee“ (2014) und „Farbenspiel Live – Die Stadion-Tournee“ (2015) sowie eine eigene Kategorie für DVDs & Blu-rays.

🏆 Gold & Platin
Die Auszeichnungen lassen sich jetzt nach Jahr filtern, und mit einem Klick auf die Spaltenüberschriften sortiert ihr auf- oder absteigend.

✍️ Bald: „Hinter den Zeilen“
In unserer neuen Rubrik erzählen die Menschen, die Helenes Songs schreiben, die Geschichten hinter ihren Liedern. Die ersten Beiträge sind in Arbeit – wir verraten bald mehr!

🧭 Neues Menü
Oben rechts findet ihr jetzt ein aufgeräumtes Menü, in dem alle Bereiche übersichtlich gruppiert sind – Helene, Fans, Magazin und euer eigener Bereich.

📺 Zum Vormerken
Am 25. Dezember zeigt das ZDF „Die Helene Fischer Show“. Die Fernsehtermine findet ihr wie immer unter „Termine“.

Danke, dass ihr so zahlreich dabei seid! Schreibt uns gern im Fan-Chat oder ins Gästebuch, wie euch die Neuerungen gefallen. ❤️',
null,
'Zum Fan-Voting', 'voting.html',
'Zum Fan-Chat', 'chat.html',
true, now()
where not exists (select 1 from public.news where titel like 'Was für ein Wochenende: Das ist neu%');
