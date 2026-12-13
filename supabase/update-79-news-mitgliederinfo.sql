-- =====================================================================
--  UPDATE 79: News „Die exklusive Mitgliederinfo 📬“
--  Vorher das Bild img/news-mitgliederinfo.jpg zu GitHub hochladen.
--  Darf mehrfach ausgeführt werden (aktualisiert dann nur).
-- =====================================================================
drop table if exists pg_temp.neue_news;
create temporary table neue_news as
select 'Unser Newsletter: die exklusive Mitgliederinfo 📬'::text as titel,
'Ab sofort gibt es die Fanwelt auch direkt in dein Postfach: mit unserer exklusiven Mitgliederinfo per E-Mail!

📬 Was steht drin?
Alles Wichtige aus der Fanwelt auf einen Blick: neue Votings und ihre Ergebnisse, besondere Aktionen wie unser Weihnachtsbaum, neue Sammelkarten, Chart-Erfolge und Neuigkeiten rund um Helene.

🗓️ Wie oft kommt sie?
Höchstens etwa einmal im Monat – versprochen, wir fluten dein Postfach nicht.

🔒 Nur für Mitglieder
Die Mitgliederinfo bekommen ausschließlich Mitglieder der Fanwelt, die das ausdrücklich möchten. Sie ist freiwillig und lässt sich jederzeit wieder abbestellen – mit einem Klick in deinem Profil oder über den Link in jeder E-Mail.

✨ So schaltest du sie ein
Öffne „Mein Profil“, setz das Häkchen bei „Exklusive Mitgliederinfo per E-Mail“ und speichere. Fertig! Wer sich bei der Registrierung schon dafür entschieden hat, ist automatisch dabei.

Die erste Ausgabe kommt bald – sei dabei! 🤍'::text as inhalt,
'img/news-mitgliederinfo.jpg'::text as bild_url,
'📬 Im Profil einschalten'::text as knopf1_text, 'profil.html'::text as knopf1_url,
'Mitglied werden'::text as knopf2_text, 'login.html#registrieren'::text as knopf2_url;

update public.news n set inhalt = x.inhalt, bild_url = x.bild_url, knopf1_text = x.knopf1_text, knopf1_url = x.knopf1_url,
       knopf2_text = x.knopf2_text, knopf2_url = x.knopf2_url
  from neue_news x where n.titel = x.titel;

insert into public.news (titel, inhalt, bild_url, knopf1_text, knopf1_url, knopf2_text, knopf2_url, veroeffentlicht, created_at)
select titel, inhalt, bild_url, knopf1_text, knopf1_url, knopf2_text, knopf2_url, true, now() from neue_news x
 where not exists (select 1 from public.news n where n.titel = x.titel);

select id, titel, created_at from public.news order by created_at desc limit 3;
