-- =====================================================================
--  UPDATE 139: Zwei News – SOFORT veröffentlicht (mit Ping im Fan-Chat)
--   1) „Neu: Wir sind im Partnerprogramm von jpc“
--   2) „Fleetopia 2027: Unsere neue Themenwelt ist da!“
--  Vorher im Admin einschalten: Affiliate → jpc + Mein Schiff, Fleetopia → Themenwelt.
--  Ohne Bilder. Darf mehrfach ausgeführt werden.
-- =====================================================================
drop table if exists pg_temp.neue_news;
create temporary table neue_news as
select * from (values
('Ganz offen: Wir sind jetzt im Partnerprogramm von jpc 💛',
'Wir möchten euch etwas ganz transparent erzählen, bevor ihr es irgendwo selbst entdeckt: Die Fanwelt nimmt ab sofort am Partnerprogramm von jpc teil.

🛍️ WAS GENAU IST DAS?
Bei vielen Alben in unserer Diskografie findet ihr jetzt Knöpfe wie „Bei jpc entdecken“. Das sind sogenannte Affiliate-Links. Wenn ihr über so einen Link bei jpc etwas kauft, zahlt jpc uns dafür eine kleine Provision. Für euch kostet nichts mehr – der Preis ist genau derselbe, als würdet ihr direkt zu jpc gehen.

🏷️ WIE IHR DIE LINKS ERKENNT
Jeder dieser Knöpfe ist als „Werbung“ gekennzeichnet, mit einem kurzen Hinweis direkt darunter. Es gibt keine versteckten Links, keine Werbebanner, keine Pop-ups und keine automatischen Weiterleitungen.

🔒 WAS WIR ÜBER EUCH ERFAHREN
Nichts Persönliches. Wir sehen später nur, wie viele Bestellungen insgesamt über unsere Links kamen – nicht, wer was gekauft hat. Erst wenn ihr auf einen jpc-Knopf tippt, landet ihr auf der Seite von jpc; dort gelten dann deren Datenschutzregeln. Mehr dazu steht in unserer Datenschutzerklärung.

💛 WOFÜR DAS GELD IST
Die Fanwelt ist ein privates Fanprojekt ohne Firma dahinter. Mögliche Einnahmen fließen vollständig zurück in die Community – zum Beispiel in Gewinnspiele, Preise und Aktionen. Einmal im Jahr legen wir offen, was zusammengekommen ist und wofür wir es verwendet haben.

🤝 WAS SICH NICHT ÄNDERT
• Es gibt keinen Kaufzwang – die Fanwelt bleibt komplett kostenlos.
• Käufe bringen keine Vorteile: Sammelkarten, Punkte und Sternenstaub gibt es weiterhin nur fürs Mitmachen.
• Unsere Inhalte schreiben wir weiterhin selbst und unabhängig. jpc hat keinen Einfluss darauf, was wir berichten.
• Wir sind keine offiziellen Partner von Helene Fischer oder jpc, sondern bleiben eine unabhängige, inoffizielle Fanseite.

Wenn ihr Fragen dazu habt, schreibt uns jederzeit – im Fan-Chat oder an helene-fanwelt@web.de.

Danke an jpc für das Vertrauen – und danke an euch, dass ihr die Fanwelt jeden Tag mit Leben füllt! 🥹',
'💿 Zur Diskografie', 'diskografie.html', '🔒 Zur Datenschutzerklärung', 'datenschutz.html', 1),
('Fleetopia 2027: Unsere neue Themenwelt ist da! ⚓✨',
'Leinen los! Ab sofort gibt es in der Fanwelt eine eigene Themenwelt zu Fleetopia 2027 – dem großen Event von Mein Schiff, bei dem Helene das Finale gestaltet.

🎤 HELENES AUFTRITT
Am 21. September 2027 treffen sich drei Schiffe in Málaga. Helene tritt dort beim gemeinsamen Finale an Land auf – nicht an Bord der Schiffe. Laut Veranstalter sind auch Álvaro Soler und El Kanka mit dabei.

🛳️ DREI SCHIFFE, DREI ROUTEN
• Mein Schiff 2 – die einzige Reise ab Deutschland (Bremerhaven, 14.–24.09.)
• Mein Schiff 3 – Helenes Patenschiff, ab/bis Palma (15.–23.09.)
• Mein Schiff Flow – ab/bis Palma, mit Übernachtung in Málaga (16.–26. bzw. 17.–27.09.)
Alle Angaben ohne Gewähr – maßgeblich sind immer die Infos von Mein Schiff.

🗺️ WAS IHR IN DER THEMENWELT FINDET
Einen Countdown bis zum Finale, eine interaktive Karte mit allen Routen, den offiziellen Trailer, Fleetopia-News und die wichtigsten Fragen und Antworten.

⚓ AUCH OHNE REISE DABEI
Die Themenwelt ist für alle da – ganz ohne Buchung. Später kommen hier auch Community-Aktionen und Sammelkarten dazu.

🔎 GANZ TRANSPARENT
• Fleetopia ist ein Event von TUI Cruises (Mein Schiff) – keine Aktion der Fanwelt und keine Aktion von Helene Fischer. Wer bucht, bucht direkt beim Veranstalter.
• Wir nehmen am Partnerprogramm von Mein Schiff teil (über das Netzwerk AWIN). Die Buchungsknöpfe in der Themenwelt sind deshalb als „Werbung“ gekennzeichnet: Kommt über so einen Link eine Buchung zustande, erhalten wir eine Provision. Der Reisepreis ist für euch derselbe.
• Wir erfahren dabei nicht, wer gebucht hat – nur, ob über unsere Links Buchungen zustande kamen.
• Die Themenwelt ist unser eigenes Fanprojekt; Mein Schiff hat sie weder bestellt noch bezahlt und hat keinen Einfluss auf unsere Inhalte.
• Mögliche Provisionen fließen – wie beim jpc-Partnerprogramm – zurück in die Community.
• Für Buchungen oder Klicks gibt es keine Sammelkarten, Punkte oder sonstigen Vorteile. Die Nutzung der Links ist selbstverständlich freiwillig.',
'⚓ Zur Fleetopia-Themenwelt', 'fleetopia.html', '💬 Zum Fan-Chat', 'chat.html', 2)
) as v(titel, inhalt, knopf1_text, knopf1_url, knopf2_text, knopf2_url, nr);

update public.news n set inhalt = x.inhalt, knopf1_text = x.knopf1_text, knopf1_url = x.knopf1_url, knopf2_text = x.knopf2_text, knopf2_url = x.knopf2_url
  from neue_news x where n.titel = x.titel;

-- jpc zuerst, Fleetopia eine Minute später (steht dann ganz oben)
insert into public.news (titel, inhalt, bild_url, bild_quelle, knopf1_text, knopf1_url, knopf2_text, knopf2_url, veroeffentlicht, created_at)
select titel, inhalt, null, null, knopf1_text, knopf1_url, knopf2_text, knopf2_url, true, now() + (nr - 2) * interval '1 minute' from neue_news x
 where not exists (select 1 from public.news n where n.titel = x.titel);

select titel, veroeffentlicht from public.news where titel in (select titel from neue_news);
