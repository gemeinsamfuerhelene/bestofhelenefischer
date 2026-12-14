-- =====================================================================
--  UPDATE 89: News „Die Helene Fischer-Show“ (ZDF, 25.12., 20:15 Uhr)
--  + News können jetzt ein Video und eine Bildquelle haben.
--  Vorher hochladen: img/news-zdf-show.jpg, img/zdf-show-trailer-poster.jpg,
--                    video/helene-fischer-show-trailer.mp4
--  Pressematerial: honorarfrei nur für diese Sendung, Quelle „ZDF/Sandra Ludewig“ bzw. „ZDF“.
--  Darf mehrfach ausgeführt werden.
-- =====================================================================
alter table public.news add column if not exists video_url text;
alter table public.news add column if not exists bild_quelle text;

drop table if exists pg_temp.neue_news;
create temporary table neue_news as
select 'Die Helene Fischer-Show: Am 1. Weihnachtstag um 20:15 Uhr im ZDF! 🎄✨'::text as titel,
'Merkt euch den Abend vor: Am Freitag, 25. Dezember 2026, zeigt das ZDF um 20:15 Uhr „Die Helene Fischer-Show“ – und parallel könnt ihr sie auch im ZDF-Stream sehen.

Was uns erwartet? Ein großer Weihnachtsabend mit nationalen und internationalen Gästen, besonderen Duetten, überraschenden Choreografien und ganz viel Gänsehaut. Die ersten Bilder versprechen schon einiges: Helene inmitten riesiger Blüten, mit Ballett vor funkelndem Wasser und im Duett vor dem Sternenhimmel. 💫

🎬 Den offiziellen Trailer könnt ihr euch oben direkt anschauen – Ton an!

Und das Beste: Am selben Tag erscheint auch die neue Single „Was hast du mit mir gemacht“. Der 25. Dezember wird also ein echter Helene-Tag! 🎶

💬 Schaut ihr gemeinsam mit uns? Am Abend der Show treffen wir uns im Fan-Chat und schauen zusammen – kommt gern vorbei!

Euer Mike – Kogario'::text as inhalt,
'img/news-zdf-show.jpg'::text as bild_url,
'video/helene-fischer-show-trailer.mp4'::text as video_url,
'Fotos: ZDF/Sandra Ludewig · Trailer: ZDF'::text as bild_quelle,
'💬 Zum Fan-Chat'::text as knopf1_text, 'chat.html'::text as knopf1_url,
null::text as knopf2_text, null::text as knopf2_url;

update public.news n set inhalt = x.inhalt, bild_url = x.bild_url, video_url = x.video_url, bild_quelle = x.bild_quelle,
       knopf1_text = x.knopf1_text, knopf1_url = x.knopf1_url, knopf2_text = x.knopf2_text, knopf2_url = x.knopf2_url
  from neue_news x where n.titel = x.titel;

insert into public.news (titel, inhalt, bild_url, video_url, bild_quelle, knopf1_text, knopf1_url, knopf2_text, knopf2_url, veroeffentlicht, created_at)
select titel, inhalt, bild_url, video_url, bild_quelle, knopf1_text, knopf1_url, knopf2_text, knopf2_url, true, now() from neue_news x
 where not exists (select 1 from public.news n where n.titel = x.titel);

notify pgrst, 'reload schema';
select id, titel, created_at from public.news order by created_at desc limit 3;
