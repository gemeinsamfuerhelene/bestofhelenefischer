-- =====================================================================
--  UPDATE 109: News „Kaufinfo: Wo gibt's den Tiscore Rave Remix?“
--  Vorher img/news-kaufinfo-rave-remix.jpg hochladen. Darf mehrfach ausgeführt werden.
-- =====================================================================
drop table if exists pg_temp.neue_news;
create temporary table neue_news as
select 'Kaufinfo: Wo gibt’s den Tiscore Rave Remix? 💿'::text as titel,
'Viele von euch haben uns gefragt, wo man den Tiscore Rave Remix von „Was hast du mit mir gemacht“ bekommt – den Remix, den Helene in Schladming gefeiert hat. Hier die Antwort, damit ihr beim Bestellen nicht danebengreift! 💡

Im offiziellen Shop von Helene Fischer gibt es „Was hast du mit mir gemacht – The Mixes“ derzeit in drei Versionen:

✅ CD-Single + 5 Remixe – 7,99 €
→ Das ist die neue Edition MIT dem Tiscore Rave Remix! Laut Shop läuft dazu bis zum 30.12. ein Meet & Greet-Gewinnspiel.

❌ CD-Single + 4 Remixe mit Booklet-Kalender 2027 – 13,99 €
→ OHNE Tiscore Rave Remix

❌ 10″ Vinyl-Single + 4 Remixe mit Booklet-Kalender – 28,99 €
→ OHNE Tiscore Rave Remix

Wichtig also: Wer den Rave Remix auf CD haben möchte, braucht die Edition für 7,99 €. In der CD mit Booklet-Kalender und auf der Vinyl ist er nicht enthalten.

Streamen könnt ihr den Remix natürlich auch – zum Beispiel auf YouTube, Spotify und allen anderen Streamingdiensten.

Euer Mike – Kogario

Stand: 20.12.2026, Angaben ohne Gewähr – Preise und Inhalte können sich ändern. Die Fanwelt ist eine inoffizielle Fanseite und verdient an euren Käufen nichts.'::text as inhalt,
'img/news-kaufinfo-rave-remix.jpg'::text as bild_url,
'🛒 Zum offiziellen Shop'::text as knopf1_text, 'https://www.helene-fischer.com'::text as knopf1_url,
'▶️ Remix anhören'::text as knopf2_text, 'https://www.youtube.com/watch?v=O-Gwonx46bs'::text as knopf2_url;

update public.news n set inhalt = x.inhalt, bild_url = x.bild_url, knopf1_text = x.knopf1_text, knopf1_url = x.knopf1_url,
       knopf2_text = x.knopf2_text, knopf2_url = x.knopf2_url
  from neue_news x where n.titel = x.titel;

insert into public.news (titel, inhalt, bild_url, knopf1_text, knopf1_url, knopf2_text, knopf2_url, veroeffentlicht, created_at)
select titel, inhalt, bild_url, knopf1_text, knopf1_url, knopf2_text, knopf2_url, true, now() from neue_news x
 where not exists (select 1 from public.news n where n.titel = x.titel);

select titel, created_at from public.news where titel like 'Kaufinfo%';
