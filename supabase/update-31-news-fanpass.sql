-- =====================================================================
--  UPDATE 31: News „Dein Fanpass ist da!“
--  Einmal im Supabase SQL-Editor ausführen. Mehrfach möglich –
--  die News wird nur angelegt, wenn es sie noch nicht gibt.
--  Der Hinweis im Fan-Chat erscheint automatisch (update-21).
--  Gäste sehen nur Überschrift, Bild und den ersten Absatz (update-23).
-- =====================================================================

insert into public.news (titel, inhalt, bild_url, knopf1_text, knopf1_url, knopf2_text, knopf2_url, veroeffentlicht, created_at)
select 'Dein Fanpass ist da! ❤️',
'Ab sofort hat jedes Mitglied der Helene Fischer Fanwelt seinen eigenen, persönlichen Fanpass – und unsere ersten 100 Mitglieder tragen dazu für immer das Band „Mitglied der ersten Stunde“.

🪪 Das steht auf deinem Pass
Dein Name, das Datum, seit dem du dabei bist, und deine persönliche Mitgliedsnummer. Die Nummer bekommst du in der Reihenfolge deiner Anmeldung – und sie bleibt für immer deine.

★ Mitglied der ersten Stunde
Die Mitglieder mit den Nummern #0001 bis #0100 tragen auf ihrem Pass das Band „Mitglied der ersten Stunde“. Das passiert ganz automatisch – du musst nichts weiter tun. Alle 100 Plätze sind schon vergeben – danke, dass ihr von Anfang an dabei seid! Und für alle, die jetzt dazukommen: Euer Fanpass mit eigener Mitgliedsnummer wartet genauso auf euch.

📸 Buchstabe oder Foto
In der Mitte steht dein Anfangsbuchstabe. Wenn du magst, setzt du stattdessen ein eigenes Foto ein, vergrößerst es und schiebst es zurecht. Dein Foto bleibt dabei nur auf deinem Gerät – es wird nicht hochgeladen.

🖨️ Zum Ausdrucken
Dein Pass ist genau 9 × 13 cm groß. Am schönsten wirkt er auf Fotopapier oder dickem Papier: ausschneiden, oben lochen, Band durch – fertig für Konzert, Fan-Treffen oder die Pinnwand.

📱 Für Instagram
Mit einem Klick bekommst du deinen Pass auch als Story-Bild. Markiere uns mit @helene_fischer_fanwelt und #Fanwelt – die schönsten Bilder teilen wir in unserer Story!

So findest du ihn: Oben rechts im Menü unter „Mein Bereich“ → „Mein Fanpass“.

Wir freuen uns riesig auf eure Bilder! 🤍',
'img/fanpass-news.jpg',
'Zu meinem Fanpass', 'fanpass.html',
'Zum Fan-Chat', 'chat.html',
true, now()
where not exists (select 1 from public.news where titel like 'Dein Fanpass ist da%');

-- Falls die News schon gestern angelegt wurde: Text auf „alle Plätze vergeben“ anpassen
update public.news set inhalt = replace(replace(inhalt,
  'und die ersten 100 Mitglieder bekommen dazu für immer das Band „Mitglied der ersten Stunde“.',
  'und unsere ersten 100 Mitglieder tragen dazu für immer das Band „Mitglied der ersten Stunde“.'),
  'Wer jetzt noch dazukommt, kann sich einen der letzten Plätze sichern!',
  'Alle 100 Plätze sind schon vergeben – danke, dass ihr von Anfang an dabei seid! Und für alle, die jetzt dazukommen: Euer Fanpass mit eigener Mitgliedsnummer wartet genauso auf euch.')
where titel like 'Dein Fanpass ist da%';

-- Kontrolle
select id, titel, created_at from public.news order by created_at desc limit 3;
