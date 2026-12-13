-- =====================================================================
--  UPDATE 78: News „Was hast du mit mir gemacht“ – Single & Remixe am 25.12.
--  Vorher das Bild img/news-single-was-hast-du.jpg zu GitHub hochladen.
--  Stellt die News sofort online (ganz oben).
-- =====================================================================
insert into public.news (titel, inhalt, bild_url, knopf1_text, knopf1_url, knopf2_text, knopf2_url, veroeffentlicht, created_at)
select 'Neue Single am 25.12.: „Was hast du mit mir gemacht“ 🎶',
'Das nächste Weihnachtsgeschenk kommt von Helene selbst: Am 25. Dezember 2026 erscheint „Was hast du mit mir gemacht“ – bereits die vierte Single-Auskopplung aus ihrem Nummer-1-Album „WIR“!

Den Song, der schon vor dem Album auf TikTok und Instagram zum Tanz-Hit wurde, gibt es dann zusammen mit vier neuen Versionen. Die Tracklist:

1. WAS HAST DU MIT MIR GEMACHT – Single Version
2. WAS HAST DU MIT MIR GEMACHT – David Puentez Remix
3. WAS HAST DU MIT MIR GEMACHT – KLANGSPIEL Remix
4. WAS HAST DU MIT MIR GEMACHT – Extended Mix
5. WAS HAST DU MIT MIR GEMACHT – Dub Mix

Ob für die Weihnachtsparty, den Jahreswechsel oder einfach zum Mittanzen im Wohnzimmer – mit den Remixen bekommt der Song noch mehr Clubgefühl.

🛍️ Alle Informationen zur Single und den Remixen findet ihr im offiziellen Helene Fischer Shop.

Welcher Mix wird euer Favorit? Schreibt es uns gern im Fan-Chat! 🤍',
'img/news-single-was-hast-du.jpg',
'Zum offiziellen Shop', 'https://www.helene-fischer.de',
'„WIR“ in der Diskografie', 'diskografie.html',
true, now()
where not exists (select 1 from public.news where titel = 'Neue Single am 25.12.: „Was hast du mit mir gemacht“ 🎶');

select id, titel, created_at from public.news order by created_at desc limit 3;
