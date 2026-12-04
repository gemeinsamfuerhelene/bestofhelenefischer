-- =====================================================================
--  UPDATE 13: Knöpfe unter News + zwei neue News (Album „WIR“ & Fan-Chat)
--  Einmal im Supabase SQL-Editor ausführen. Mehrfach möglich –
--  die News werden nur angelegt, wenn es sie noch nicht gibt.
-- =====================================================================

-- Bis zu zwei Knöpfe pro News (im Admin unter „News“ einstellbar)
alter table public.news
  add column if not exists knopf1_text text,
  add column if not exists knopf1_url  text,
  add column if not exists knopf2_text text,
  add column if not exists knopf2_url  text;

-- News 1: Der Fan-Chat ist da (etwas älter, damit das Album oben steht)
insert into public.news (titel, inhalt, bild_url, knopf1_text, knopf1_url, veroeffentlicht, created_at)
select 'Neu in der Fanwelt: Unser Fan-Chat ist da! 💬',
'Ab sofort könnt ihr euch live mit anderen Helene-Fans austauschen! Oben im Menü findet ihr den neuen Reiter „Fan-Chat“.

Neue Nachrichten erscheinen sofort bei allen – ganz ohne Neuladen. Oben seht ihr, wie viele Fans gerade online sind, und wenn ihr gerade auf einer anderen Seite der Fanwelt seid, zeigt euch eine Zahl am Menüpunkt, dass jemand geschrieben hat. Mit der Glocke im Chat könnt ihr euch zusätzlich vom Browser benachrichtigen lassen.

Damit sich alle wohlfühlen, gelten ein paar Regeln: Respektvoller Umgang, kein Spam – jeder kann eine Nachricht alle 15 Sekunden schicken. Rassistische, diskriminierende oder homophobe Nachrichten werden automatisch blockiert. Und falls euch doch einmal etwas Unpassendes auffällt, tippt einfach auf das Fähnchen neben der Nachricht, um sie dem Team zu melden.

Wir freuen uns auf eure Nachrichten – heute Abend zum Beispiel beim gemeinsamen Mitfiebern, wenn Helene im Halbfinale von „The Voice of Germany“ auftritt! 🎤',
null, 'Zum Fan-Chat', 'chat.html', true, now() - interval '1 minute'
where not exists (select 1 from public.news where titel like 'Neu in der Fanwelt: Unser Fan-Chat%');

-- News 2: Das neue Album „WIR“ ist da
insert into public.news (titel, inhalt, bild_url, knopf1_text, knopf1_url, knopf2_text, knopf2_url, veroeffentlicht, created_at)
select 'Endlich da: Helenes neues Album „WIR“ ❤️',
'Der Tag ist gekommen: Seit heute, dem 4. Dezember 2026, ist Helenes neues Studioalbum „WIR“ überall erhältlich – fünf Jahre nach „Rausch“!

Das Album gibt es digital und in mehreren Editionen: als CD mit 16 Songs, als Deluxe-Version mit allen 20 Songs, als 3CD-Deluxe-Edition mit zwei Live-CDs der 360°-Stadiontour und als Doppel-Vinyl. Mit dabei sind natürlich auch die Singles „Heute Nacht“, „An meiner Seite“, „Warum“ und „Was hast du mit mir gemacht“.

Und gleich heute Abend gibt es neue Songs live: Helene ist um 20:15 Uhr im Halbfinale von „The Voice of Germany“ auf SAT.1 und Joyn zu Gast und singt dort zum ersten Mal im Fernsehen „Was hast du mit mir gemacht“ und „Berühr mich“.

Welcher Song ist euer Favorit? Schreibt es uns im Fan-Chat oder ins Gästebuch!',
'img/intro-cover.webp.webp',
'Jetzt streamen', 'https://music.apple.com/de/album/wir/6824513570',
'Jetzt kaufen', 'https://shop.helene-fischer.de',
true, now()
where not exists (select 1 from public.news where titel like 'Endlich da: Helenes neues Album%');
