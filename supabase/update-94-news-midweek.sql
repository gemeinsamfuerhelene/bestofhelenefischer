-- =====================================================================
--  UPDATE 94: News „Midweek-Charts“ (Stand 16.12.)
--  Vorher img/news-midweek-16-12.jpg hochladen. Darf mehrfach ausgeführt werden.
-- =====================================================================
drop table if exists pg_temp.neue_news;
create temporary table neue_news as
select 'Midweek-Charts: So steht Helene zur Wochenmitte 📊'::text as titel,
'Zur Wochenmitte gibt es den ersten Zwischenstand – und Helene ist gleich dreimal dabei!

💿 Album-Midweek-Charts
• „WIR“: aktuell auf Platz 4 (Vorwoche: Platz 1)
• „Weihnachten“: von Platz 76 auf Platz 62 – passend zur Weihnachtszeit geht es nach oben! 🎄

🎶 Single-Midweek-Charts
• „Was hast du mit mir gemacht“: aktuell auf Platz 25 (Vorwoche: Platz 24)

Wichtig: Die Midweek-Charts sind nur ein Zwischenstand. Bis zum Wochenende kann sich noch einiges bewegen – die offiziellen Charts erscheinen am Freitag. Und am 25. Dezember kommt ja noch die Single-Edition von „Was hast du mit mir gemacht“ mit den neuen Remixen dazu! 🤞

Alle bisherigen Platzierungen findet ihr wie immer auf unserer Chartseite.

Euer Mike – Kogario'::text as inhalt,
'img/news-midweek-16-12.jpg'::text as bild_url,
'📈 Zu den Charts'::text as knopf1_text, 'charts.html'::text as knopf1_url,
null::text as knopf2_text, null::text as knopf2_url;

update public.news n set inhalt = x.inhalt, bild_url = x.bild_url, knopf1_text = x.knopf1_text, knopf1_url = x.knopf1_url,
       knopf2_text = x.knopf2_text, knopf2_url = x.knopf2_url
  from neue_news x where n.titel = x.titel;

insert into public.news (titel, inhalt, bild_url, knopf1_text, knopf1_url, knopf2_text, knopf2_url, veroeffentlicht, created_at)
select titel, inhalt, bild_url, knopf1_text, knopf1_url, knopf2_text, knopf2_url, true, now() from neue_news x
 where not exists (select 1 from public.news n where n.titel = x.titel);

select id, titel, created_at from public.news order by created_at desc limit 3;
