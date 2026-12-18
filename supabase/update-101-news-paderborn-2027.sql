-- =====================================================================
--  UPDATE 101: News „Helene kommt nach Paderborn“ + 2 Live-Termine (13. & 15.08.2027)
--  Vorher img/news-paderborn-2027.jpg hochladen. Darf mehrfach ausgeführt werden.
-- =====================================================================
drop table if exists pg_temp.neue_news;
create temporary table neue_news as
select 'Helene kommt nach Paderborn: Zwei Konzerte zum 1250. Stadtjubiläum! 🎤'::text as titel,
'Was für eine Nachricht kurz vor Weihnachten: Helene Fischer kommt im Sommer 2027 nach Paderborn – und das gleich zweimal!

Paderborn feiert 2027 seinen 1250. Geburtstag – und Helene feiert mit! Zum Stadtjubiläum gibt sie zwei Konzerte unter dem Titel „Helene Fischer – Das Konzert live mit Band“ auf dem Maspernplatz:

📅 Freitag, 13. August 2027, 20:30 Uhr
📅 Sonntag, 15. August 2027, 18:00 Uhr

Dazwischen, am Samstag, 14. August, steht Roland Kaiser auf derselben Bühne – ein echtes Schlager-Wochenende mit drei Highlights an drei Tagen! 🎉

💗 Besonders schön: Für das Sonntagskonzert am 15. August gibt es vergünstigte Tickets für Kinder und Jugendliche – so können auch die jüngsten Fans Helene live erleben.

🎟️ Vorverkauf ab diesem Sonntag, 20. Dezember:
• 9 Uhr: exklusiver Vorverkauf für alle mit Rechnungsadresse im Kreis Paderborn
• 18 Uhr: bundesweiter Vorverkauf für alle

Tickets für beide Konzerte gibt es bei Reservix. Beide Termine findet ihr ab sofort auch in unseren Live-Terminen.

Und das Schönste: Im Video auf dem Instagram-Kanal der Stadt Paderborn meldet sich Helene sogar selbst zu Wort. 🥹

Das ganze Jubiläumsprogramm findet ihr unter paderborn1250.de.

Wer von euch ist dabei? Verabredet euch gern im Fan-Chat! 💬

Euer Mike – Kogario

Quelle: Stadt Paderborn (paderborn.de / paderborn1250.de)'::text as inhalt,
'img/news-paderborn-2027.jpg'::text as bild_url,
'🎟️ Zu den Tickets'::text as knopf1_text, 'https://www.reservix.de'::text as knopf1_url,
'📅 Live-Termine'::text as knopf2_text, 'konzerte.html'::text as knopf2_url;

-- falls die erste Fassung schon lief: alten Titel übernehmen statt doppelt einzufügen
update public.news set titel = 'Helene kommt nach Paderborn: Zwei Konzerte zum 1250. Stadtjubiläum! 🎤'
 where titel = 'Helene kommt nach Paderborn: Zwei Konzerte zum Stadtjubiläum 2027! 🎤'
   and not exists (select 1 from public.news where titel = 'Helene kommt nach Paderborn: Zwei Konzerte zum 1250. Stadtjubiläum! 🎤');
update public.konzerte set tour = 'Das Konzert live mit Band – 1250 Jahre Paderborn',
       uhrzeit = case datum when '2027-08-13' then '20:30' when '2027-08-15' then '18:00' else uhrzeit end
 where stadt = 'Paderborn' and datum in ('2027-08-13', '2027-08-15');

update public.news n set inhalt = x.inhalt, bild_url = x.bild_url, knopf1_text = x.knopf1_text, knopf1_url = x.knopf1_url,
       knopf2_text = x.knopf2_text, knopf2_url = x.knopf2_url
  from neue_news x where n.titel = x.titel;

insert into public.news (titel, inhalt, bild_url, knopf1_text, knopf1_url, knopf2_text, knopf2_url, veroeffentlicht, created_at)
select titel, inhalt, bild_url, knopf1_text, knopf1_url, knopf2_text, knopf2_url, true, now() from neue_news x
 where not exists (select 1 from public.news n where n.titel = x.titel);

-- Live-Termine
insert into public.konzerte (datum, uhrzeit, stadt, location, land, tour, ticket_url, hinweis)
select d::date, u, 'Paderborn', 'Maspernplatz', 'Deutschland', 'Das Konzert live mit Band – 1250 Jahre Paderborn',
       'https://www.reservix.de', h
  from (values ('2027-08-13', '20:30', 'Vorverkauf ab 20.12.2026: 9 Uhr Kreis Paderborn, 18 Uhr bundesweit.'),
               ('2027-08-15', '18:00', 'Vergünstigte Tickets für Kinder und Jugendliche. Vorverkauf ab 20.12.2026: 9 Uhr Kreis Paderborn, 18 Uhr bundesweit.')) v(d, u, h)
 where not exists (select 1 from public.konzerte k where k.datum = v.d::date and k.stadt = 'Paderborn');

select id, titel, created_at from public.news order by created_at desc limit 3;
select datum, stadt, location from public.konzerte where stadt = 'Paderborn';
