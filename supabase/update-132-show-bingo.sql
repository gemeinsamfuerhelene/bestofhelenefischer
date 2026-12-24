-- =====================================================================
--  UPDATE 132: Show-Bingo in die Show-News (erscheint weiterhin um 0 Uhr)
--  Vorher img/show-bingo-2026.jpg hochladen. Darf mehrfach ausgeführt werden.
-- =====================================================================
update public.news
   set inhalt = replace(inhalt,
         E'Wer heute während der Show im Fan-Chat schreibt, bekommt die Sammelkarte „Mitgefiebert“. 😉',
         E'Wer heute während der Show im Fan-Chat schreibt, bekommt die Sammelkarte „Mitgefiebert“. 😉\n\n🎯 SHOW-BINGO\nFür heute Abend haben wir euch ein Bingo gemacht: Bild speichern, während der Show ankreuzen – und wer zuerst eine Reihe voll hat, ruft „BINGO!“ im Fan-Chat. 🥳 Gerne auch teilen!'),
       knopf2_text = '🎯 Show-Bingo herunterladen',
       knopf2_url  = 'img/show-bingo-2026.jpg'
 where titel = 'Heute Abend: Die Helene Fischer-Show ist zurück! 📺🎄'
   and inhalt not like '%SHOW-BINGO%';

-- Kontrolle: noch Entwurf, Bingo-Knopf drin, Zeitplan steht
select veroeffentlicht, knopf2_text, position('SHOW-BINGO' in inhalt) > 0 as bingo_im_text
  from public.news where titel = 'Heute Abend: Die Helene Fischer-Show ist zurück! 📺🎄';
select jobname, schedule from cron.job where jobname = 'news-zdf-show-2026';
