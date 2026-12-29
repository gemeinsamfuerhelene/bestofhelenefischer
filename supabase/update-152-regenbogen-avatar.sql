-- =====================================================================
--  UPDATE 152: 🏳️‍🌈 Regenbogen als Avatar-Farbe
--  Nach update-149 ausführen. Darf mehrfach ausgeführt werden.
-- =====================================================================
alter table public.profiles drop constraint if exists profiles_avatar_farbe_check;
alter table public.profiles add constraint profiles_avatar_farbe_check check (avatar_farbe is null or avatar_farbe in
  ('rot','bordeaux','rose','gold','blau','eisblau','lila','nacht','weiss','regenbogen'));
select 'Regenbogen-Avatar bereit 🏳️‍🌈' as ergebnis;
