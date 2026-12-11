-- =====================================================================
--  UPDATE 61: News „WIR“ ist Nummer 1 – SOFORT VERÖFFENTLICHEN
--  Legt die News an und stellt sie direkt online (mit aktuellem Datum ganz oben).
--  Falls der Entwurf schon angelegt war, wird er jetzt veröffentlicht.
--  Vorher das Bild img/charts-nr1-wir.jpg zu GitHub hochladen.
--  Der Hinweis im Fan-Chat erscheint automatisch.
-- =====================================================================

insert into public.news (titel, inhalt, bild_url, knopf1_text, knopf1_url, knopf2_text, knopf2_url, veroeffentlicht, created_at)
select '„WIR“ ist Nummer 1! 🤍',
'Es ist offiziell: Helene Fischer steigt mit ihrem neuen Album „WIR“ auf Platz 1 der Offiziellen Deutschen Album-Charts ein. Fünf Jahre nach „Rausch“ steht damit wieder ein Album mit ganz neuen Songs an der Spitze – und mitten in der Weihnachtszeit, gegen die ganze Konkurrenz der Festtagsalben.

✦ Ein Album, das „WIR“ heißt
Helene hat gesagt, dass mit dem „WIR“ auch ihre Fans gemeint sind. Und genau das fühlt sich heute so an: Diese Nummer 1 ist auch eure. Jeder Kauf, jeder Stream, jedes Mal, wenn ihr die Songs mit anderen geteilt habt, steckt in diesem Platz ganz oben.

🎵 Was für eine Woche
Seit dem 4. Dezember läuft „WIR“ bei uns rauf und runter – und ihr habt in der Fanwelt schon unzählige Top-Listen gepuzzelt und auf Instagram geteilt. Danke, dass ihr diesen Start mit uns gefeiert habt!

🗳️ Noch bis Sonntag
Welcher „WIR“-Song ist eure Nummer 1? Beim Fan-Voting könnt ihr noch bis Sonntag, 13.12., 23:59 Uhr abstimmen – am Montag verraten wir euer Ergebnis.

Von Herzen: Herzlichen Glückwunsch, Helene – und danke an euch alle! 🤍

Quelle: Offizielle Deutsche Charts (offiziellecharts.de), ermittelt von GfK Entertainment',
'img/charts-nr1-wir.jpg',
'Zum Fan-Voting', 'voting.html',
'Meine Top-Liste zu „WIR“', 'ranking.html?album=WIR',
true, now()
where not exists (select 1 from public.news where titel = '„WIR“ ist Nummer 1! 🤍');

-- war schon ein Entwurf da? Dann jetzt veröffentlichen
update public.news set veroeffentlicht = true, created_at = now()
 where titel = '„WIR“ ist Nummer 1! 🤍' and veroeffentlicht = false;

select id, titel, veroeffentlicht, created_at from public.news order by created_at desc limit 3;
