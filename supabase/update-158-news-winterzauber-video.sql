-- =====================================================================
--  UPDATE 158: News „Fanwelt-Pass Winterzauber“ mit Trailer-Video
--  Wird jetzt angelegt, aber NOCH NICHT angezeigt – sie erscheint automatisch
--  am Mittwoch, 30. Dezember 2026, um 18:30 Uhr (mit Hinweis im Fan-Chat).
--  Wird das SQL erst nach 18:30 Uhr ausgeführt, erscheint die News sofort.
--  Vorher img/news-fanwelt-pass-winterzauber.jpg und video/fanwelt-pass-winterzauber.mp4 hochladen. Darf mehrfach ausgeführt werden.
-- =====================================================================
drop table if exists pg_temp.neue_news;
create temporary table neue_news as
select 'Fanwelt-Pass Winterzauber: Morgen Nacht geht''s los! ❄️'::text as titel,
'Ihr Lieben, nur noch eine Nacht schlafen – dann startet die erste Saison unseres neuen Fanwelt-Passes! Im Video oben seht ihr schon einmal, was euch erwartet. ❄️

⭐ SO SAMMELT IHR FANPUNKTE
• Fanwelt besuchen: +10 – und mit eurer Besuchs-Serie jeden Tag noch etwas mehr (bis +20)
• Tageswort spielen: +15, gelöst sogar +25
• Im Fan-Chat schreiben: +5 (bis zu 4-mal am Tag)
• News oder Artikel lesen: +5 (bis zu 2-mal am Tag)
• Beim Song Contest oder in Votings abstimmen: +30
• Sammelkarten freischalten: +20
• Gästebuch-Eintrag: +10 · Konzerterlebnis teilen: +30
• Bei Fanwelt-Events dabei sein: +100
Dazu gibt es jeden Tag einen Tagesbonus und jede Woche Wochenaufgaben mit extra Fanpunkten.

📈 30 STUFEN – VON KRISTALL BIS LEGENDE
Mit euren Fanpunkten steigt ihr Stufe für Stufe auf: Kristall, Silber, Gold, Saphir, Diamant – und ganz oben wartet die Legende. Mit jeder Stufe sieht euer Pass edler aus.

🎁 BELOHNUNGEN
Auf dem Weg nach oben schaltet ihr Sternenstaub, Fanpunkte-Boni, besondere Sammelkarten, Titel und Profilrahmen frei. Auf der letzten Stufe wartet ein Geheimnis … 🔒

🤝 FAIR FÜR ALLE
Alle starten am 1. Januar gemeinsam bei null – egal, wie lange ihr schon dabei seid. Euer Sternenstaub bleibt euch natürlich erhalten. Und der Fanwelt-Pass ist komplett kostenlos – es gibt nichts zu kaufen.

🌨️ UM MITTERNACHT
Pünktlich zum Jahreswechsel verwandelt sich die ganze Fanwelt in ein Winterdesign. Wer um 0:00 Uhr online ist, erlebt die Verwandlung live – und bekommt danach eine kleine Tour durch alles Neue.

Wir sehen uns morgen Abend bei der Countdown-Party! 🎆

Gemeinsam WIR.
Euer Mike – Kogario

Die Helene Fischer Fanwelt ist eine inoffizielle Fanseite – von Fans für Fans. Keine Aktion von Helene Fischer oder ihrem Management.'::text as inhalt,
'img/news-fanwelt-pass-winterzauber.jpg'::text as bild_url,
'video/fanwelt-pass-winterzauber.mp4'::text as video_url,
'✨ Zum Fanwelt-Pass'::text as knopf1_text, 'pass.html'::text as knopf1_url,
'🎆 Zur Countdown-Party'::text as knopf2_text, 'neujahr.html'::text as knopf2_url;

update public.news n set inhalt = x.inhalt, bild_url = x.bild_url, video_url = x.video_url, knopf1_text = x.knopf1_text, knopf1_url = x.knopf1_url, knopf2_text = x.knopf2_text, knopf2_url = x.knopf2_url
  from neue_news x where n.titel = x.titel;
insert into public.news (titel, inhalt, bild_url, video_url, bild_quelle, knopf1_text, knopf1_url, knopf2_text, knopf2_url, veroeffentlicht, created_at)
select titel, inhalt, bild_url, video_url, null, knopf1_text, knopf1_url, knopf2_text, knopf2_url, false, timestamptz '2026-12-30 18:30+01' from neue_news x
 where not exists (select 1 from public.news n where n.titel = x.titel);

-- Automatisch veröffentlichen: Mi 30.12.2026, 18:30 Uhr deutscher Zeit (= 17:30 UTC)
create or replace function public.news_winterzauber_veroeffentlichen() returns void
language plpgsql security definer set search_path = public as $$
begin
  if now() < timestamptz '2026-12-30 18:30:00+01' then return; end if;
  update public.news set veroeffentlicht = true, created_at = now()
   where titel = 'Fanwelt-Pass Winterzauber: Morgen Nacht geht''s los! ❄️' and not veroeffentlicht;
end $$;
revoke all on function public.news_winterzauber_veroeffentlichen() from public, anon, authenticated;

create extension if not exists pg_cron with schema pg_catalog;
select cron.unschedule(jobid) from cron.job where jobname = 'news-winterzauber';
select cron.schedule('news-winterzauber', '30 17 30 12 *', $job$
  select public.news_winterzauber_veroeffentlichen();
  select cron.unschedule('news-winterzauber');
$job$);

-- Falls schon nach 18:30 Uhr ausgeführt: sofort veröffentlichen
select public.news_winterzauber_veroeffentlichen();

-- Kontrolle: vor 18:30 → veroeffentlicht = false + Zeitplan „30 17 30 12 *“; danach → true
select n.titel, n.veroeffentlicht, (select schedule from cron.job where jobname = 'news-winterzauber') as zeitplan_utc
  from public.news n where n.titel like 'Fanwelt-Pass Winterzauber: Morgen Nacht%';
