-- =====================================================================
--  UPDATE 84: News „Wir sind über 200! ♥“
--  Vorher das Bild img/news-200-mitglieder.jpg zu GitHub hochladen.
--  Darf mehrfach ausgeführt werden (aktualisiert dann nur).
-- =====================================================================
drop table if exists pg_temp.neue_news;
create temporary table neue_news as
select 'Wir sind über 200! Danke, ihr Lieben ♥'::text as titel,
'Am 4. Dezember ist unsere Fanwelt gestartet – und heute, nur zehn Tage später, sind wir schon über 200 Mitglieder! Ich bin ehrlich gesagt überwältigt. 🤍

In diesen zehn Tagen habt ihr die Fanwelt mit so viel Leben gefüllt: Ihr habt eure Top-Listen erstellt und in euren Storys geteilt, beim Fan-Voting abgestimmt, eure Konzerterlebnisse erzählt, fleißig Sammelkarten gesammelt, im Fan-Chat geplaudert – und gemeinsam schmücken wir gerade unseren Weihnachtsbaum. Mehr als zwei Drittel von euch haben sogar unsere Mitgliederinfo abonniert.

Und nebenbei hat Helene mit „WIR“ dreimal die Nummer 1 geholt – in Deutschland, Österreich und der Schweiz. Was für ein Start!

🏅 Die letzten Gründungsplätze
Die ersten 300 Mitglieder der Fanwelt bekommen die legendäre Sammelkarte „Mit keinem Andern“ – für immer. Es sind nur noch wenige Plätze frei! Erzählt euren Freundinnen und Freunden, die auch Helene-Fans sind, von der Fanwelt – wer jetzt dazukommt, ist für immer Gründungsmitglied.

Danke, dass ihr Teil unseres WIR seid. Auf die nächsten 200! ♥

Euer Mike – Kogario'::text as inhalt,
'img/news-200-mitglieder.jpg'::text as bild_url,
'Mein Sammelalbum'::text as knopf1_text, 'sammelalbum.html'::text as knopf1_url,
'Zur Fanwelt-Weihnacht'::text as knopf2_text, 'weihnachten.html'::text as knopf2_url;

update public.news n set inhalt = x.inhalt, bild_url = x.bild_url, knopf1_text = x.knopf1_text, knopf1_url = x.knopf1_url,
       knopf2_text = x.knopf2_text, knopf2_url = x.knopf2_url
  from neue_news x where n.titel = x.titel;

insert into public.news (titel, inhalt, bild_url, knopf1_text, knopf1_url, knopf2_text, knopf2_url, veroeffentlicht, created_at)
select titel, inhalt, bild_url, knopf1_text, knopf1_url, knopf2_text, knopf2_url, true, now() from neue_news x
 where not exists (select 1 from public.news n where n.titel = x.titel);

select id, titel, created_at from public.news order by created_at desc limit 3;
