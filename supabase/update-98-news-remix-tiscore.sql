-- =====================================================================
--  UPDATE 98: News „Neuer Remix: Tiscore Rave Remix“ 🎧
--  Vorher img/news-remix-tiscore.jpg hochladen. Darf mehrfach ausgeführt werden.
-- =====================================================================
drop table if exists pg_temp.neue_news;
create temporary table neue_news as
select 'Neuer Remix: „Was hast du mit mir gemacht“ im Tiscore Rave Remix 🎧'::text as titel,
'Ihr Lieben, heute gibt es frisches Futter für die Tanzfläche: Ab sofort ist „Was hast du mit mir gemacht“ im neuen Tiscore Rave Remix erschienen!

Schneller, druckvoller und mit ordentlich Rave-Energie – die perfekte Einstimmung auf die Single-Veröffentlichung am 25. Dezember. 🪩

🎧 Den Remix könnt ihr ab heute auf YouTube und bei allen gängigen Streamingdiensten hören.

Und jetzt seid ihr dran: Wie gefällt euch der Remix? Schreibt es uns im Fan-Chat! 💬

Euer Mike – Kogario'::text as inhalt,
'img/news-remix-tiscore.jpg'::text as bild_url,
'▶️ Auf YouTube anhören'::text as knopf1_text, 'https://www.youtube.com/watch?v=O-Gwonx46bs'::text as knopf1_url,
'💬 Zum Fan-Chat'::text as knopf2_text, 'chat.html'::text as knopf2_url;

update public.news n set inhalt = x.inhalt, bild_url = x.bild_url, knopf1_text = x.knopf1_text, knopf1_url = x.knopf1_url,
       knopf2_text = x.knopf2_text, knopf2_url = x.knopf2_url
  from neue_news x where n.titel = x.titel;

insert into public.news (titel, inhalt, bild_url, knopf1_text, knopf1_url, knopf2_text, knopf2_url, veroeffentlicht, created_at)
select titel, inhalt, bild_url, knopf1_text, knopf1_url, knopf2_text, knopf2_url, true, now() from neue_news x
 where not exists (select 1 from public.news n where n.titel = x.titel);

select id, titel, created_at from public.news order by created_at desc limit 3;
