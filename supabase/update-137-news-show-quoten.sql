-- =====================================================================
--  UPDATE 137: News „3,6 Millionen schauten zu – Helene holt den Quotensieg“
--  Wird SOFORT veröffentlicht (mit Ping im Fan-Chat). Ohne Bild.
--  Offizielle YouTube-Videos danach einfach im Admin bei dieser News im Feld
--  „📺 YouTube-Videos“ eintragen (braucht update-136). Darf mehrfach ausgeführt werden.
-- =====================================================================
drop table if exists pg_temp.neue_news;
create temporary table neue_news as
select '3,6 Millionen schauten zu: Helene holt den Quotensieg am 1. Weihnachtstag 📺✨'::text as titel,
'Das Comeback ist geglückt! Nach einem Jahr Pause war „Die Helene Fischer Show“ am ersten Weihnachtsfeiertag wieder die Nummer eins am Fernsehabend.

📊 DIE ZAHLEN
Im Schnitt 3,60 Millionen Menschen haben die dreistündige Show im ZDF eingeschaltet. Das entspricht einem Marktanteil von 17,4 Prozent – damit hat Helene dem ZDF den Primetime-Sieg am 1. Weihnachtstag gesichert.

🥇 DIE KONKURRENZ
Dahinter landeten der ARD-Zweiteiler „Ein Ort, der sich Zuhause nennt“ (2,72 Millionen beim ersten Teil) und das Weihnachts-Special von „Wer wird Millionär?“ bei RTL (2,70 Millionen). Über den ganzen Tag gesehen hatten nur die „Tagesschau“ und die Weihnachtsansprache des Bundespräsidenten mehr Publikum.

👩‍👧 AUCH BEI DEN JÜNGEREN STARK
Bei den 14- bis 49-Jährigen kam die Show auf 17,6 Prozent Marktanteil. Nur der Weihnachtsklassiker „Kevin – Allein in New York“ war in dieser Altersgruppe noch beliebter.

📈 IM VERGLEICH ZU 2024
Damals sahen 3,61 Millionen zu, bei 16,1 Prozent Marktanteil. Die Zuschauerzahl ist also stabil geblieben – und der Marktanteil ist sogar um 1,3 Punkte gestiegen. Nicht mitgezählt sind übrigens alle, die in Österreich (ORF 2), der Schweiz (SRF 1) oder in der ZDF-Mediathek dabei waren.

💛 UND BEI UNS?
Auch in der Fanwelt war es ein richtig schöner Abend: Gemeinsam haben wir im Fan-Chat mitgefiebert, Bingo gespielt und gestaunt – und alle, die dabei waren, haben heute ihr persönliches Fanticket bekommen. 🎟️

🔁 Verpasst? Die Show läuft an Neujahr um 15:45 Uhr noch einmal im ZDF und ist in der ZDF-Mediathek abrufbar.

Quellen: AGF Videoforschung, DWDL.de, DIGITAL FERNSEHEN, Schlagerpuls (Stand: 26.12.2026)'::text as inhalt,
'📊 Zum DWDL-Artikel'::text as knopf1_text, 'https://www.dwdl.de/zahlenzentrale/109083/helene_fischer_siegt_vor_ardzweiteiler_und_jauch_/'::text as knopf1_url,
'💬 Zum Fan-Chat'::text as knopf2_text, 'chat.html'::text as knopf2_url;

update public.news n set inhalt = x.inhalt, knopf1_text = x.knopf1_text, knopf1_url = x.knopf1_url, knopf2_text = x.knopf2_text, knopf2_url = x.knopf2_url
  from neue_news x where n.titel = x.titel;

insert into public.news (titel, inhalt, bild_url, bild_quelle, knopf1_text, knopf1_url, knopf2_text, knopf2_url, veroeffentlicht, created_at)
select titel, inhalt, null, null, knopf1_text, knopf1_url, knopf2_text, knopf2_url, true, now() from neue_news x
 where not exists (select 1 from public.news n where n.titel = x.titel);

select id, titel, veroeffentlicht from public.news where titel like '3,6 Millionen schauten zu%';
