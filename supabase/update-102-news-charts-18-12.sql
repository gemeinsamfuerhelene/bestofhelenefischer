-- =====================================================================
--  UPDATE 102: News „Die neuen Charts (18.12.)“ 📊
--  Vorher img/news-charts-18-12.jpg hochladen. Darf mehrfach ausgeführt werden.
-- =====================================================================
drop table if exists pg_temp.neue_news;
create temporary table neue_news as
select 'Die neuen Charts: „WIR“ bleibt in den Top 5 – die Single klettert weiter! 📊'::text as titel,
'Ihr Lieben, die neuen offiziellen Charts sind da – und Helene ist gleich mehrfach vertreten!

🇩🇪 Deutschland
• Album „WIR“: Platz 4 (Vorwoche 1) – in der zweiten Chartwoche weiter in den Top 5!
• Album „Weihnachten“: Platz 63 (Vorwoche 76) – schon 79 Wochen in den Charts
• Single „Was hast du mit mir gemacht“: Platz 22 (Vorwoche 24)

🇦🇹 Österreich
• Album „WIR“: Platz 2 (Vorwoche 1)
• Album „Weihnachten“: Platz 52 (Vorwoche 50) – 61 Wochen in den Charts
• Single „Was hast du mit mir gemacht“: Platz 41 (Vorwoche 55) – ein Sprung um 14 Plätze!

Und das Beste kommt noch: Am 25. Dezember erscheint die Single, am selben Abend läuft die Helene Fischer-Show im ZDF – und seit heute gibt es auch den neuen Tiscore Rave Remix. Wir sind gespannt, wie es nach Weihnachten weitergeht! 🎄

Alle Platzierungen und den Verlauf findet ihr auf unserer Charts-Seite.

Euer Mike – Kogario

Quellen: Offizielle Deutsche Charts (GfK Entertainment), Ö3 Austria Top 40'::text as inhalt,
'img/news-charts-18-12.jpg'::text as bild_url,
'📊 Zu den Charts'::text as knopf1_text, 'charts.html'::text as knopf1_url,
'💬 Zum Fan-Chat'::text as knopf2_text, 'chat.html'::text as knopf2_url;

update public.news n set inhalt = x.inhalt, bild_url = x.bild_url, knopf1_text = x.knopf1_text, knopf1_url = x.knopf1_url,
       knopf2_text = x.knopf2_text, knopf2_url = x.knopf2_url
  from neue_news x where n.titel = x.titel;

insert into public.news (titel, inhalt, bild_url, knopf1_text, knopf1_url, knopf2_text, knopf2_url, veroeffentlicht, created_at)
select titel, inhalt, bild_url, knopf1_text, knopf1_url, knopf2_text, knopf2_url, true, now() from neue_news x
 where not exists (select 1 from public.news n where n.titel = x.titel);

select id, titel, created_at from public.news order by created_at desc limit 3;
