-- =====================================================================
--  UPDATE 145: 🎆 Fanticket-Event „Silvester in der Fanwelt 2026/27“
--  Wer an Silvester zwischen 23:00 und 1:00 Uhr im Fan-Chat schreibt,
--  bekommt danach (wenn du im Admin auf „Vergeben“ klickst) sein Fanticket.
--  Reihe 1 ab 10 Nachrichten, Reihe 2 ab 3, sonst Reihe 3. Design „Nacht“.
--  Die geheime Karte „Punkt Mitternacht“ kommt wie geplant automatisch
--  (Chat zwischen 0:00 und 0:30) – deshalb hier keine Extra-Bonuskarte.
--  Einmal im Supabase SQL-Editor ausführen.
-- =====================================================================
insert into public.fanwelt_events (code, titel, untertitel, event_datum, einlass, ort, von, bis,
  min_nachrichten, reihe1_ab, reihe2_ab, bonus_karte, bonus_ab, farbe, spruch, dankeschoen)
values ('SIL27', 'Silvester in der Fanwelt', 'Countdown-Party 2026/27', '2026-12-31', '23:00 Uhr',
  'Fan-Chat · helene-fanwelt.de', '2026-12-31 23:00+01', '2027-01-01 01:00+01', 1, 10, 3, null, null, 'nacht',
  'Auf ein magisches 2027! 🥂',
  'danke, dass du in der Silvesternacht mit uns im Fan-Chat gezählt, angestoßen und das neue Jahr begrüßt hast! Unser erstes gemeinsames Jahreswechsel-Feuerwerk wird uns noch lange in Erinnerung bleiben. 🎆 Als kleine Erinnerung an diese Nacht haben wir dir dein persönliches Fanticket eingepackt …')
on conflict (code) do nothing;

-- Kontrolle: 1 Zeile SIL27
select code, titel, von, bis, farbe from public.fanwelt_events where code = 'SIL27';
