-- =====================================================================
--  UPDATE 85: News „Das Ergebnis ist da“ – Fan-Voting „WIR“
--  Vorher das Bild img/news-voting-ergebnis-wir.jpg zu GitHub hochladen.
--  ERST AUSFÜHREN, WENN DU DAS ERGEBNIS IM ADMINBEREICH VERÖFFENTLICHT HAST.
--  Darf mehrfach ausgeführt werden (aktualisiert dann nur).
-- =====================================================================
drop table if exists pg_temp.neue_news;
create temporary table neue_news as
select 'Das Ergebnis ist da: Eure Top 20 aus „WIR“ 🏆'::text as titel,
'Die Stimmen sind ausgezählt! 146 von euch haben beim Fan-Voting ihre persönliche Top 3 aus „WIR“ gewählt – danke, dass ihr so zahlreich mitgemacht habt! 🤍

🎬 Die große Ergebnis-Show
Wir verkünden das Ergebnis wie beim großen Finale: von Platz 20 bis zur Nummer 1 – mit Trommelwirbel, einem Herzschlag-Finale und Goldregen. Macht den Ton an und klickt unten auf „Zur Ergebnis-Show“!

So viel sei verraten: Es wurde unfassbar knapp. Zwischen Platz 1 und Platz 2 lagen am Ende nur 3 Punkte! 😱

🔒 Die Top 10 gibt’s nur in der Fanwelt
Die Ergebnis-Show und die Plätze 1 bis 10 sehen nur unsere Mitglieder. Auf Instagram verraten wir heute nach und nach nur einen Teil – hier bei uns wisst ihr schon jetzt alles. Noch kein Mitglied? Die Anmeldung ist kostenlos!

Und, habt ihr mit diesem Ergebnis gerechnet? Erzählt es uns im Fan-Chat! 💬

Euer Mike – Kogario'::text as inhalt,
'img/news-voting-ergebnis-wir.jpg'::text as bild_url,
'🎬 Zur Ergebnis-Show'::text as knopf1_text, 'voting.html'::text as knopf1_url,
'💬 Zum Fan-Chat'::text as knopf2_text, 'chat.html'::text as knopf2_url;

update public.news n set inhalt = x.inhalt, bild_url = x.bild_url, knopf1_text = x.knopf1_text, knopf1_url = x.knopf1_url,
       knopf2_text = x.knopf2_text, knopf2_url = x.knopf2_url
  from neue_news x where n.titel = x.titel;

insert into public.news (titel, inhalt, bild_url, knopf1_text, knopf1_url, knopf2_text, knopf2_url, veroeffentlicht, created_at)
select titel, inhalt, bild_url, knopf1_text, knopf1_url, knopf2_text, knopf2_url, true, now() from neue_news x
 where not exists (select 1 from public.news n where n.titel = x.titel);

select id, titel, created_at from public.news order by created_at desc limit 3;
