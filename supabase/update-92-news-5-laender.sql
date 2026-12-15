-- =====================================================================
--  UPDATE 92: News „5× WIR in den Charts“ 🏆
--  Vorher img/charts-5-laender-wir.jpg hochladen. Darf mehrfach ausgeführt werden.
-- =====================================================================
drop table if exists pg_temp.neue_news;
create temporary table neue_news as
select '5× in den Charts: „WIR“ ist jetzt auch in Belgien in den Top 10! 🏆'::text as titel,
'Die Erfolgsgeschichte von „WIR“ geht weiter: Jetzt ist Helenes Album auch in Belgien eingestiegen – in den Albumcharts der Wallonie landet es auf Platz 9! Damit ist „WIR“ in fünf Ländern in den Charts.

🏆 Die Platzierungen im Überblick:
• Deutschland: Platz 1
• Österreich: Platz 1
• Schweiz: Platz 1
• Niederlande: Platz 8
• Belgien (Wallonie): Platz 9

Dreimal die Spitze und zweimal Top 10 – was für ein Start! Das zeigt, wie viele Menschen sich weit über Deutschland hinaus in Helenes Musik wiederfinden. Danke an alle Fans, die das möglich machen. 🤍

Alle Platzierungen und den Verlauf Woche für Woche findet ihr auf unserer Chartseite.

Euer Mike – Kogario'::text as inhalt,
'img/charts-5-laender-wir.jpg'::text as bild_url,
'📈 Zu den Charts'::text as knopf1_text, 'charts.html?ansicht=erfolge'::text as knopf1_url,
null::text as knopf2_text, null::text as knopf2_url;

update public.news n set inhalt = x.inhalt, bild_url = x.bild_url, knopf1_text = x.knopf1_text, knopf1_url = x.knopf1_url,
       knopf2_text = x.knopf2_text, knopf2_url = x.knopf2_url
  from neue_news x where n.titel = x.titel;

insert into public.news (titel, inhalt, bild_url, knopf1_text, knopf1_url, knopf2_text, knopf2_url, veroeffentlicht, created_at)
select titel, inhalt, bild_url, knopf1_text, knopf1_url, knopf2_text, knopf2_url, true, now() from neue_news x
 where not exists (select 1 from public.news n where n.titel = x.titel);

select id, titel, created_at from public.news order by created_at desc limit 3;
