-- =====================================================================
--  UPDATE 107: Paderborn 2027 – echte Reservix-Ticketlinks für News & Live-Termine
--  Darf mehrfach ausgeführt werden.
-- =====================================================================
update public.konzerte set ticket_url = 'https://www.reservix.de/tickets-helene-fischer-das-konzert-live-mit-band-in-paderborn-maspernplatz-am-13-8-2027/e2657628'
 where stadt = 'Paderborn' and datum = '2027-08-13';
update public.konzerte set ticket_url = 'https://www.reservix.de/tickets-helene-fischer-das-konzert-live-mit-band-in-paderborn-maspernplatz-am-15-8-2027/e2657732'
 where stadt = 'Paderborn' and datum = '2027-08-15';

update public.news set
  knopf1_text = '🎟️ Tickets Fr 13.08.',
  knopf1_url  = 'https://www.reservix.de/tickets-helene-fischer-das-konzert-live-mit-band-in-paderborn-maspernplatz-am-13-8-2027/e2657628',
  knopf2_text = '🎟️ Tickets So 15.08.',
  knopf2_url  = 'https://www.reservix.de/tickets-helene-fischer-das-konzert-live-mit-band-in-paderborn-maspernplatz-am-15-8-2027/e2657732'
 where titel = 'Helene kommt nach Paderborn: Zwei Konzerte zum 1250. Stadtjubiläum! 🎤';

select titel, knopf1_url, knopf2_url from public.news where titel like 'Helene kommt nach Paderborn%';
select datum, uhrzeit, ticket_url from public.konzerte where stadt = 'Paderborn' order by datum;
