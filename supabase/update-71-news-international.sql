-- =====================================================================
--  UPDATE 71: News „WIR“ international – Platz 1 in Österreich, Platz 8 in den Niederlanden
--  Vorher das Bild img/charts-international-wir.jpg zu GitHub hochladen.
--  Stellt die News sofort online (ganz oben). Der Hinweis im Fan-Chat erscheint automatisch.
-- =====================================================================

insert into public.news (titel, inhalt, bild_url, knopf1_text, knopf1_url, knopf2_text, knopf2_url, veroeffentlicht, created_at)
select '„WIR“ glänzt auch international 🌍',
'Nach Platz 1 in Deutschland geht die Erfolgsgeschichte von „WIR“ weiter – diesmal über die Grenzen hinaus.

🥇 Österreich: Platz 1!
Auch in Österreich steht Helene Fischer mit „WIR“ ganz oben: Platz 1 der Ö3 Austria Top 40 Album-Charts. Liebe Fans in Österreich – das ist euer Verdienst! 🤍

✨ Niederlande: Platz 8
Und auch in den Niederlanden hat es „WIR“ in die Top 10 geschafft: Platz 8 der niederländischen Album Top 100. Ein starkes Zeichen, wie weit Helenes Musik reicht.

📈 Alles auf einen Blick
Auf unserer Charts-Seite findet ihr jetzt alle Platzierungen von „WIR“ – Land für Land und Woche für Woche, mit Flaggen, Vorwoche, Peak und dem kompletten Chartverlauf. Unter „Alle Chart-Erfolge“ seht ihr zusätzlich jeden Titel, der jemals platziert war.

Danke an alle Fans – in Deutschland, Österreich, der Schweiz, den Niederlanden und überall sonst –, die „WIR“ so groß machen. Herzlichen Glückwunsch, Helene! ✨

Quellen: Ö3 Austria Top 40 · Dutch Charts (Album Top 100)',
'img/charts-international-wir.jpg',
'Zu den Charts', 'charts.html',
'Alle Chart-Erfolge', 'charts.html?ansicht=erfolge',
true, now()
where not exists (select 1 from public.news where titel = '„WIR“ glänzt auch international 🌍');

select id, titel, veroeffentlicht, created_at from public.news order by created_at desc limit 3;
