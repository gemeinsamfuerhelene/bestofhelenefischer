-- =====================================================================
--  UPDATE 4: Fans tragen ihre Konzertdaten im Erlebnisbericht selbst ein
--  Einmal im Supabase SQL-Editor ausführen (nach update-3).
-- =====================================================================
alter table public.konzert_berichte
  add column if not exists konzert_datum    date,
  add column if not exists konzert_stadt    text check (char_length(konzert_stadt) <= 80),
  add column if not exists konzert_location text check (char_length(konzert_location) <= 120),
  add column if not exists konzert_anlass   text check (char_length(konzert_anlass) <= 120);

create index if not exists konzert_berichte_datum on public.konzert_berichte (konzert_datum desc);

-- Bereits vorhandene Berichte übernehmen die Daten des verknüpften Konzerts
update public.konzert_berichte b
   set konzert_datum = k.datum, konzert_stadt = k.stadt, konzert_location = k.location, konzert_anlass = k.tour
  from public.konzerte k
 where b.konzert_id = k.id and b.konzert_datum is null;
