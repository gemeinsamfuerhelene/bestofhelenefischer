-- =====================================================================
--  UPDATE 157: News „WIR RÄTSELN startet am 1. Januar“
--  Wird jetzt angelegt, aber NOCH NICHT angezeigt – sie erscheint automatisch
--  am Dienstag, 29. Dezember 2026, um 15:00 Uhr (mit Hinweis im Fan-Chat).
--  Wird das SQL erst nach 15:00 Uhr ausgeführt, erscheint die News sofort.
--  Vorher img/news-wir-raetseln-start.jpg hochladen. Darf mehrfach ausgeführt werden.
-- =====================================================================
drop table if exists pg_temp.neue_news;
create temporary table neue_news as
select 'WIR RÄTSELN: Ab 1. Januar gibt es jeden Tag ein neues Wort 🧩'::text as titel,
'Ihr Lieben, zum Jahreswechsel startet in der Fanwelt etwas ganz Neues: WIR RÄTSELN – unser eigenes Rätselspiel! 🧩

🔤 DAS TAGESWORT
Jeden Tag um 0:00 Uhr wartet ein neues Wort rund um Helene und die Fanwelt auf euch. Ihr habt sechs Versuche – nach jedem Versuch zeigen euch die Farben, welche Buchstaben richtig sind und welche an der falschen Stelle stehen.

💡 GEWUSST?
Zu vielen Wörtern gibt es nach dem Lösen eine kleine Hintergrundinfo – zum Staunen und Mitreden.

✨ STERNENSTAUB & RANGLISTE
Für jedes gelöste Wort bekommt ihr Sternenstaub für euer Sammelalbum. Wer schnell und mit wenigen Versuchen löst, landet weit oben in der Tages-Rangliste.

🎆 START: 1. JANUAR 2027, 0:00 UHR
Das allererste Wort erscheint pünktlich zum Jahreswechsel. Wer findet es als Erstes?

🎬 DER TRAILER
Den Trailer zu WIR RÄTSELN findet ihr ab heute auf Instagram (@helene_fischer_fanwelt), in unserem WhatsApp-Kanal und auf X.

WIR RÄTSELN ist – wie alles in der Fanwelt – komplett kostenlos für alle Mitglieder. Wir freuen uns aufs gemeinsame Rätseln! 💛

Gemeinsam WIR.
Euer Mike – Kogario

Die Helene Fischer Fanwelt ist eine inoffizielle Fanseite – von Fans für Fans. Keine Aktion von Helene Fischer oder ihrem Management.'::text as inhalt,
'img/news-wir-raetseln-start.jpg'::text as bild_url,
'🧩 Zu WIR RÄTSELN'::text as knopf1_text, 'raetseln.html'::text as knopf1_url,
'💬 Zum Fan-Chat'::text as knopf2_text, 'chat.html'::text as knopf2_url;

update public.news n set inhalt = x.inhalt, bild_url = x.bild_url, knopf1_text = x.knopf1_text, knopf1_url = x.knopf1_url, knopf2_text = x.knopf2_text, knopf2_url = x.knopf2_url
  from neue_news x where n.titel = x.titel;
insert into public.news (titel, inhalt, bild_url, bild_quelle, knopf1_text, knopf1_url, knopf2_text, knopf2_url, veroeffentlicht, created_at)
select titel, inhalt, bild_url, null, knopf1_text, knopf1_url, knopf2_text, knopf2_url, false, timestamptz '2026-12-29 15:00+01' from neue_news x
 where not exists (select 1 from public.news n where n.titel = x.titel);

-- Automatisch veröffentlichen: Di 29.12.2026, 15:00 Uhr deutscher Zeit (= 14:00 UTC)
create or replace function public.news_raetseln_veroeffentlichen() returns void
language plpgsql security definer set search_path = public as $$
begin
  if now() < timestamptz '2026-12-29 15:00:00+01' then return; end if;
  update public.news set veroeffentlicht = true, created_at = now()
   where titel = 'WIR RÄTSELN: Ab 1. Januar gibt es jeden Tag ein neues Wort 🧩' and not veroeffentlicht;
end $$;
revoke all on function public.news_raetseln_veroeffentlichen() from public, anon, authenticated;

create extension if not exists pg_cron with schema pg_catalog;
select cron.unschedule(jobid) from cron.job where jobname = 'news-raetseln';
select cron.schedule('news-raetseln', '0 14 29 12 *', $job$
  select public.news_raetseln_veroeffentlichen();
  select cron.unschedule('news-raetseln');
$job$);

-- Falls schon nach 15:00 Uhr ausgeführt: sofort veröffentlichen
select public.news_raetseln_veroeffentlichen();

-- Kontrolle: vor 15:00 → veroeffentlicht = false + Zeitplan „0 14 29 12 *“; danach → true
select n.titel, n.veroeffentlicht, (select schedule from cron.job where jobname = 'news-raetseln') as zeitplan_utc
  from public.news n where n.titel like 'WIR RÄTSELN: Ab 1. Januar%';
