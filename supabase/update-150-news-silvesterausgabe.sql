-- =====================================================================
--  UPDATE 150: News „Morgen um 18 Uhr: Die Silvesterausgabe“
--  Erinnert daran, die Mitgliederinfo im Profil zu aktivieren + Freunde einzuladen.
--  Vorher img/news-silvesterausgabe-2026.jpg hochladen. Wird SOFORT veröffentlicht.
--  Darf mehrfach ausgeführt werden.
-- =====================================================================
drop table if exists pg_temp.neue_news;
create temporary table neue_news as
select 'Morgen um 18 Uhr: Die Silvesterausgabe der Mitgliederinfo ✉️🎆'::text as titel,
'Am Dienstag, 29. Dezember, um 18 Uhr verschicken wir die Silvesterausgabe unserer Fanwelt-Mitgliederinfo per E-Mail. Darin: ein Rückblick auf unsere Feiertage, alles zur Countdown-Party am 31. Dezember, die letzte Chance bei der Verlosung – und ein kleiner Blick darauf, was um Mitternacht in der Fanwelt passiert … ✨

📬 SO BEKOMMST DU SIE
Die Mitgliederinfo bekommst du, wenn du sie in deinem Profil aktiviert hast („Exklusive Mitgliederinfo per E-Mail“) und deine E-Mail-Adresse bestätigt ist. Schau am besten kurz nach – ein Häkchen genügt. Die Mitgliederinfo ist freiwillig, kommt höchstens etwa einmal im Monat und ist jederzeit abbestellbar.

❄️ ERZÄHL ES WEITER
Zum Start ins neue Jahr bekommt jedes Mitglied die limitierte Sammelkarte „Wintereinzug“ – und alle, die sich bis zum 31. Januar neu anmelden, bekommen sie auch. Lade deine Helene-Freunde ein: Über deinen persönlichen Einladungslink gibt es für euch beide sogar Karten aus der Reihe „Gemeinsam WIR“. 💌'::text as inhalt,
'img/news-silvesterausgabe-2026.jpg'::text as bild_url,
'📬 Mitgliederinfo im Profil prüfen'::text as knopf1_text, 'profil.html'::text as knopf1_url,
'💌 Freunde einladen'::text as knopf2_text, 'einladen.html'::text as knopf2_url;

update public.news n set inhalt = x.inhalt, bild_url = x.bild_url, knopf1_text = x.knopf1_text, knopf1_url = x.knopf1_url, knopf2_text = x.knopf2_text, knopf2_url = x.knopf2_url
  from neue_news x where n.titel = x.titel;
insert into public.news (titel, inhalt, bild_url, bild_quelle, knopf1_text, knopf1_url, knopf2_text, knopf2_url, veroeffentlicht, created_at)
select titel, inhalt, bild_url, null, knopf1_text, knopf1_url, knopf2_text, knopf2_url, true, now() from neue_news x
 where not exists (select 1 from public.news n where n.titel = x.titel);

select titel, veroeffentlicht, created_at from public.news where titel like 'Morgen um 18 Uhr: Die Silvesterausgabe%';
