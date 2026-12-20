-- =====================================================================
--  UPDATE 108: News „Jetzt bundesweit: Tickets für Paderborn“
--  Vorher img/news-paderborn-tickets.jpg hochladen. Darf mehrfach ausgeführt werden.
-- =====================================================================
drop table if exists pg_temp.neue_news;
create temporary table neue_news as
select 'Jetzt für alle: Der Vorverkauf für Paderborn läuft! 🎟️'::text as titel,
'Es ist so weit: Seit 18 Uhr gibt es die Tickets für Helenes Konzerte in Paderborn bundesweit – für alle! 🎉

Zum 1250. Stadtjubiläum spielt Helene zweimal „Das Konzert live mit Band“ auf dem Maspernplatz:

📅 Freitag, 13. August 2027, 20:30 Uhr
📅 Sonntag, 15. August 2027, 18:00 Uhr

💗 Für das Sonntagskonzert gibt es vergünstigte Tickets für Kinder und Jugendliche.

🎟️ Die Tickets gibt es bei Reservix – mit den Knöpfen unten landet ihr direkt beim richtigen Konzert.

Ihr habt schon Tickets? Dann erzählt es uns im Fan-Chat – vielleicht findet ihr dort sogar Mitfahrgelegenheiten oder Leute, mit denen ihr euch vor Ort trefft! 💬

Viel Glück beim Ticketkauf!
Euer Mike – Kogario

Angaben ohne Gewähr · Quelle: Stadt Paderborn / Reservix'::text as inhalt,
'img/news-paderborn-tickets.jpg'::text as bild_url,
'🎟️ Tickets Fr 13.08.'::text as knopf1_text,
'https://www.reservix.de/tickets-helene-fischer-das-konzert-live-mit-band-in-paderborn-maspernplatz-am-13-8-2027/e2657628'::text as knopf1_url,
'🎟️ Tickets So 15.08.'::text as knopf2_text,
'https://www.reservix.de/tickets-helene-fischer-das-konzert-live-mit-band-in-paderborn-maspernplatz-am-15-8-2027/e2657732'::text as knopf2_url;

update public.news n set inhalt = x.inhalt, bild_url = x.bild_url, knopf1_text = x.knopf1_text, knopf1_url = x.knopf1_url,
       knopf2_text = x.knopf2_text, knopf2_url = x.knopf2_url
  from neue_news x where n.titel = x.titel;

insert into public.news (titel, inhalt, bild_url, knopf1_text, knopf1_url, knopf2_text, knopf2_url, veroeffentlicht, created_at)
select titel, inhalt, bild_url, knopf1_text, knopf1_url, knopf2_text, knopf2_url, true, now() from neue_news x
 where not exists (select 1 from public.news n where n.titel = x.titel);

-- Live-Termine: Hinweis aktualisieren
update public.konzerte set hinweis = 'Vorverkauf läuft bei Reservix.'
 where stadt = 'Paderborn' and datum = '2027-08-13';
update public.konzerte set hinweis = 'Vergünstigte Tickets für Kinder und Jugendliche. Vorverkauf läuft bei Reservix.'
 where stadt = 'Paderborn' and datum = '2027-08-15';

select titel, created_at from public.news where titel like 'Jetzt für alle%';
