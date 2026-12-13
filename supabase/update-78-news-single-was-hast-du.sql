-- =====================================================================
--  UPDATE 78: News „Was hast du mit mir gemacht“ – Single & Remixe am 25.12.
--  Vorher das Bild img/news-single-was-hast-du.jpg zu GitHub hochladen.
--  Stellt die News sofort online (ganz oben). Darf auch mehrfach ausgeführt werden –
--  eine schon vorhandene News wird dann nur aktualisiert.
-- =====================================================================
drop table if exists pg_temp.neue_news;
create temporary table neue_news as
select 'Neue Single am 25.12.: „Was hast du mit mir gemacht“ 🎶'::text as titel,
'Das nächste Weihnachtsgeschenk kommt von Helene selbst: Am 25. Dezember 2026 erscheint „Was hast du mit mir gemacht“ – bereits die vierte Single-Auskopplung aus ihrem Nummer-1-Album „WIR“!

Den Song, der schon vor dem Album auf TikTok und Instagram zum Tanz-Hit wurde, gibt es dann zusammen mit vier neuen Versionen. Die Tracklist:

1. WAS HAST DU MIT MIR GEMACHT – Single Version
2. WAS HAST DU MIT MIR GEMACHT – David Puentez Remix
3. WAS HAST DU MIT MIR GEMACHT – KLANGSPIEL Remix
4. WAS HAST DU MIT MIR GEMACHT – Extended Mix
5. WAS HAST DU MIT MIR GEMACHT – Dub Mix

Ob für die Weihnachtsparty, den Jahreswechsel oder einfach zum Mittanzen im Wohnzimmer – mit den Remixen bekommt der Song noch mehr Clubgefühl.

🛍️ Die Single gibt es als CD und als Vinyl – alle Informationen findet ihr im offiziellen Helene Fischer Shop. Die Links haben wir euch direkt hier unten verlinkt.

Welcher Mix wird euer Favorit? Schreibt es uns gern im Fan-Chat! 🤍'::text as inhalt,
'img/news-single-was-hast-du.jpg'::text as bild_url,
'💿 Zur CD im Shop'::text as knopf1_text, 'https://shop.helene-fischer.de/products/helene-fischer-was-hast-du-mit-mir-gemacht-127272'::text as knopf1_url,
'🎶 Zum Vinyl im Shop'::text as knopf2_text, 'https://shop.helene-fischer.de/products/helene-fischer-was-hast-du-mit-mir-gemacht-127253'::text as knopf2_url;

update public.news n set inhalt = x.inhalt, bild_url = x.bild_url, knopf1_text = x.knopf1_text, knopf1_url = x.knopf1_url,
       knopf2_text = x.knopf2_text, knopf2_url = x.knopf2_url
  from neue_news x where n.titel = x.titel;

insert into public.news (titel, inhalt, bild_url, knopf1_text, knopf1_url, knopf2_text, knopf2_url, veroeffentlicht, created_at)
select titel, inhalt, bild_url, knopf1_text, knopf1_url, knopf2_text, knopf2_url, true, now() from neue_news x
 where not exists (select 1 from public.news n where n.titel = x.titel);

select id, titel, knopf1_url, knopf2_url, created_at from public.news order by created_at desc limit 3;
