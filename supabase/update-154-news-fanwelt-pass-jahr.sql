-- =====================================================================
--  UPDATE 154: News „Ein Jahr, vier Saisons: Der Fanwelt-Pass 2027“
--  Wird jetzt angelegt, aber NOCH NICHT angezeigt – sie erscheint automatisch
--  am Dienstag, 29. Dezember 2026, um 9:00 Uhr (mit Hinweis im Fan-Chat).
--  Wird das SQL erst nach 9:00 Uhr ausgeführt, erscheint die News sofort.
--  Vorher img/news-fanwelt-pass-jahr-2027.jpg hochladen. Darf mehrfach ausgeführt werden.
-- =====================================================================
drop table if exists pg_temp.neue_news;
create temporary table neue_news as
select 'Ein Jahr, vier Saisons: Der Fanwelt-Pass 2027 ✨'::text as titel,
'Ihr Lieben, jetzt dürfen wir es euch endlich zeigen: Ab dem 1. Januar 2027 begleitet euch der neue Fanwelt-Pass durch das ganze Jahr – Saison für Saison, mit neuen Belohnungen in jeder Jahreszeit! ✨

❄️ SAISON 1: WINTERZAUBER – AB 1. JANUAR 2027
Pünktlich zum Jahreswechsel geht es los. Und um Mitternacht verwandelt sich die ganze Fanwelt in ein Winterdesign – lasst euch überraschen!

🌸 SAISON 2: FRÜHLINGSMAGIE – AB 1. MÄRZ 2027
Wenn der Schnee schmilzt, erblüht der zweite Pass mit ganz neuen Belohnungen.

☀️🍂 SOMMER & HERBST 2027 – NOCH GEHEIM
Was in der zweiten Jahreshälfte auf euch wartet, verraten wir noch nicht. Nur so viel: Es lohnt sich, von Anfang an dabei zu sein. 🔒

⭐ SO FUNKTIONIERT ES
• Für fast alles in der Fanwelt bekommt ihr Fanpunkte: Besuche, das Tageswort, den Fan-Chat, Abstimmungen, Sammelkarten und mehr.
• Mit Fanpunkten steigt ihr Level für Level auf und schaltet Belohnungen frei: Titel, Profilrahmen, Sammelkarten und vieles mehr.
• Jede Saison startet neu – alle beginnen gleichzeitig bei null. Euer Sternenstaub bleibt euch natürlich erhalten.
• Der Fanwelt-Pass ist komplett kostenlos. Es gibt nichts zu kaufen.

🎬 DER TRAILER
Den Trailer „Ein Jahr in der Fanwelt“ findet ihr ab heute auf Instagram (@helene_fischer_fanwelt), in unserem WhatsApp-Kanal und auf X.

Kennt ihr Fans, die noch nicht dabei sind? Erzählt ihnen gern davon: Die Mitgliedschaft auf helene-fanwelt.de ist kostenlos – und wer sich jetzt anmeldet, ist am 1. Januar von Anfang an dabei. 💛

Gemeinsam WIR.
Euer Mike – Kogario

Die Helene Fischer Fanwelt ist eine inoffizielle Fanseite – von Fans für Fans. Keine Aktion von Helene Fischer oder ihrem Management.'::text as inhalt,
'img/news-fanwelt-pass-jahr-2027.jpg'::text as bild_url,
'✨ Zum Fanwelt-Pass'::text as knopf1_text, 'pass.html'::text as knopf1_url,
'💬 Zum Fan-Chat'::text as knopf2_text, 'chat.html'::text as knopf2_url;

update public.news n set inhalt = x.inhalt, bild_url = x.bild_url, knopf1_text = x.knopf1_text, knopf1_url = x.knopf1_url, knopf2_text = x.knopf2_text, knopf2_url = x.knopf2_url
  from neue_news x where n.titel = x.titel;
insert into public.news (titel, inhalt, bild_url, bild_quelle, knopf1_text, knopf1_url, knopf2_text, knopf2_url, veroeffentlicht, created_at)
select titel, inhalt, bild_url, null, knopf1_text, knopf1_url, knopf2_text, knopf2_url, false, timestamptz '2026-12-29 09:00+01' from neue_news x
 where not exists (select 1 from public.news n where n.titel = x.titel);

-- Automatisch veröffentlichen: Di 29.12.2026, 9:00 Uhr deutscher Zeit (= 8:00 UTC)
create or replace function public.news_pass_jahr_veroeffentlichen() returns void
language plpgsql security definer set search_path = public as $$
begin
  if now() < timestamptz '2026-12-29 09:00:00+01' then return; end if;
  update public.news set veroeffentlicht = true, created_at = now()
   where titel = 'Ein Jahr, vier Saisons: Der Fanwelt-Pass 2027 ✨' and not veroeffentlicht;
end $$;
revoke all on function public.news_pass_jahr_veroeffentlichen() from public, anon, authenticated;

create extension if not exists pg_cron with schema pg_catalog;
select cron.unschedule(jobid) from cron.job where jobname = 'news-pass-jahr';
select cron.schedule('news-pass-jahr', '0 8 29 12 *', $job$
  select public.news_pass_jahr_veroeffentlichen();
  select cron.unschedule('news-pass-jahr');
$job$);

-- Falls schon nach 9:00 Uhr ausgeführt: sofort veröffentlichen
select public.news_pass_jahr_veroeffentlichen();

-- Kontrolle: vor 9:00 → veroeffentlicht = false + Zeitplan „0 8 29 12 *“; danach → true
select n.titel, n.veroeffentlicht, (select schedule from cron.job where jobname = 'news-pass-jahr') as zeitplan_utc
  from public.news n where n.titel like 'Ein Jahr, vier Saisons:%';
