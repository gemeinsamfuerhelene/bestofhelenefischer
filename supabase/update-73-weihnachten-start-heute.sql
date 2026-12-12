-- =====================================================================
--  UPDATE 73: Fanwelt-Weihnacht startet HEUTE, 12.12.2026, um 18:00 Uhr
--  - Ab 18 Uhr können alle Mitglieder ihre Kugel gestalten (Sperre im Server)
--  - Startseite zeigt ab sofort den Countdown bis 18 Uhr
--  - Die Sammelkarte „Ein Licht am Baum“ gilt ab heute
--  - News „Heute ab 18 Uhr …“ wird sofort veröffentlicht
--  Vorher das Bild img/news-weihnachtskugeln.jpg zu GitHub hochladen.
--  Einmal im Supabase SQL-Editor ausführen.
-- =====================================================================

update public.weihnachten
   set start = timestamp '2026-12-12 18:00' at time zone 'Europe/Berlin'
 where jahr = 2026;

update public.sammelkarten
   set gueltig_von = '2026-12-12',
       beschreibung = 'Gestalte zwischen dem 12. und 23. Dezember 2026 deine eigene Kugel für den Fanwelt-Weihnachtsbaum.'
 where code = 'weihnachtskugel-2026';

insert into public.news (titel, inhalt, bild_url, knopf1_text, knopf1_url, knopf2_text, knopf2_url, veroeffentlicht, created_at)
select 'Heute ab 18 Uhr: Schmückt eure Weihnachtskugel! 🎄',
'Es ist so weit: Heute Abend um 18 Uhr startet die Fanwelt-Weihnacht 2026! Dieses Jahr schmücken wir gemeinsam einen Weihnachtsbaum – und jede einzelne Kugel daran gestaltet ein Fan der Fanwelt.

🎨 Deine eigene Kugel
Such dir Farben und Muster aus und schmück deine Kugel ganz frei: Noten, Herzen, Schneeflocken, Sterne, Glocken und vieles mehr ziehst du einfach auf die Kugel – verschieben, drehen, größer machen und nach Herzenslust mischen. Dazu schreibst du deine persönliche Weihnachtsbotschaft an die Fanwelt.

✨ Jedes Licht ist eine Kugel
Im Live-Weihnachtszimmer seht ihr unseren Baum schon jetzt: Für jede gestaltete Kugel geht ein weiteres Licht an. Schaut immer mal wieder vorbei und seht zu, wie unser Baum zu leuchten beginnt!

🔒 Der Baum bleibt geheim
Die Kugeln selbst bleiben bis Heiligabend ein Geheimnis. Am 24. Dezember um 18 Uhr gehen die Lichter an – dann hängen alle Kugeln am Baum, ihr könnt jede Botschaft lesen, eure eigene Kugel suchen und das ganze Weihnachtszimmer entdecken.

🎁 Ein kleines Dankeschön
Für deine Kugel bekommst du die limitierte Sammelkarte „Ein Licht am Baum“ für dein Sammelalbum.

📅 Kugeln gestalten: ab heute, 18 Uhr, bis zum 23. Dezember
Die Fanwelt-Weihnacht ist exklusiv für unsere Mitglieder – die Mitgliedschaft ist kostenlos.

Wir freuen uns auf eure Kugeln! 🤍',
'img/news-weihnachtskugeln.jpg',
'Zur Fanwelt-Weihnacht', 'weihnachten.html',
'Kostenlos Mitglied werden', 'login.html#registrieren',
true, now()
where not exists (select 1 from public.news where titel = 'Heute ab 18 Uhr: Schmückt eure Weihnachtskugel! 🎄');

select jahr, start at time zone 'Europe/Berlin' as start_berlin, enthuellung at time zone 'Europe/Berlin' as enthuellung_berlin from public.weihnachten where jahr = 2026;
