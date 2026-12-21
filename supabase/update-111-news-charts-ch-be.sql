-- =====================================================================
--  UPDATE 111: News „WIR“ in der zweiten Woche – Schweiz, Belgien, Niederlande
--  Vorher img/news-charts-ch-be-20-12.jpg hochladen. Darf mehrfach ausgeführt werden.
-- =====================================================================
drop table if exists pg_temp.neue_news;
create temporary table neue_news as
select '„WIR“ in der zweiten Woche: Platz 7 in der Schweiz 🇨🇭'::text as titel,
'Nach Platz 1 zum Start hält sich Helenes neues Album „WIR“ in der Schweiz auch in der zweiten Chartwoche in den Top 10!

📊 Die aktuellen Album-Charts im Überblick:

🇨🇭 Schweiz (hitparade.ch, Chartwoche vom 20.12.): Platz 7
→ Vorwoche Platz 1 · Höchste Platzierung 1 · 2. Woche

🇧🇪 Belgien – Wallonie (Ultratop, Chartwoche vom 19.12.): Platz 63
→ Vorwoche Platz 9 · Höchste Platzierung 9 · 2. Woche

🇳🇱 Niederlande: Nach dem Einstieg auf Platz 8 ist „WIR“ in dieser Woche nicht mehr in den Top 100 vertreten.

In Deutschland (Platz 4) und Österreich (Platz 2) steht „WIR“ weiterhin weit vorne – und mit der Helene Fischer-Show am 25. Dezember im ZDF dürfte es über die Feiertage noch einmal richtig Rückenwind geben. 🎄

Alle Platzierungen und den Chartverlauf findet ihr wie immer auf unserer Charts-Seite.

Euer Mike – Kogario

Quellen: hitparade.ch · ultratop.be · Angaben ohne Gewähr'::text as inhalt,
'img/news-charts-ch-be-20-12.jpg'::text as bild_url,
'📊 Zu den Charts'::text as knopf1_text, 'charts.html'::text as knopf1_url,
null::text as knopf2_text, null::text as knopf2_url;

update public.news n set inhalt = x.inhalt, bild_url = x.bild_url, knopf1_text = x.knopf1_text, knopf1_url = x.knopf1_url,
       knopf2_text = x.knopf2_text, knopf2_url = x.knopf2_url
  from neue_news x where n.titel = x.titel;

insert into public.news (titel, inhalt, bild_url, knopf1_text, knopf1_url, knopf2_text, knopf2_url, veroeffentlicht, created_at)
select titel, inhalt, bild_url, knopf1_text, knopf1_url, knopf2_text, knopf2_url, true, now() from neue_news x
 where not exists (select 1 from public.news n where n.titel = x.titel);

select titel, created_at from public.news where titel like '„WIR“ in der zweiten Woche%';
