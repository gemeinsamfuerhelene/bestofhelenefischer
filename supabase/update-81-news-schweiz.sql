-- =====================================================================
--  UPDATE 81: News „Dreimal Nummer 1“ – „WIR“ auf Platz 1 in der Schweiz
--  Vorher das Bild img/charts-schweiz-wir.jpg zu GitHub hochladen.
--  Darf mehrfach ausgeführt werden (aktualisiert dann nur).
-- =====================================================================
drop table if exists pg_temp.neue_news;
create temporary table neue_news as
select 'Dreimal Nummer 1: „WIR“ erobert auch die Schweiz! 🇨🇭'::text as titel,
'Jetzt ist es offiziell: Die dritte Nummer 1 für „WIR“ kommt aus der Schweiz! 🤍

🥇 Helene Fischer steigt mit ihrem Album „WIR“ auf Platz 1 der Schweizer Album-Charts ein.

Damit steht „WIR“ gleich in drei Ländern ganz oben:

🥇 Deutschland – Platz 1
🥇 Österreich – Platz 1
🥇 Schweiz – Platz 1

Und auch in den Niederlanden ging es mit Platz 8 in die Top 10.

Was für ein Erfolg – herzlichen Glückwunsch, Helene! Und ein riesiges Dankeschön an alle Fans in Deutschland, Österreich und der Schweiz, die „WIR“ so groß gemacht haben. 🎉

📈 Alle Platzierungen findet ihr Land für Land auf unserer Charts-Seite – mit Vorwoche, Peak und dem kompletten Chartverlauf.'::text as inhalt,
'img/charts-schweiz-wir.jpg'::text as bild_url,
'Zu den Charts'::text as knopf1_text, 'charts.html'::text as knopf1_url,
'Alle Chart-Erfolge'::text as knopf2_text, 'charts.html?ansicht=erfolge'::text as knopf2_url;

update public.news n set inhalt = x.inhalt, bild_url = x.bild_url, knopf1_text = x.knopf1_text, knopf1_url = x.knopf1_url,
       knopf2_text = x.knopf2_text, knopf2_url = x.knopf2_url
  from neue_news x where n.titel = x.titel;

insert into public.news (titel, inhalt, bild_url, knopf1_text, knopf1_url, knopf2_text, knopf2_url, veroeffentlicht, created_at)
select titel, inhalt, bild_url, knopf1_text, knopf1_url, knopf2_text, knopf2_url, true, now() from neue_news x
 where not exists (select 1 from public.news n where n.titel = x.titel);

select id, titel, created_at from public.news order by created_at desc limit 3;
