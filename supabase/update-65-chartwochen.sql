-- =====================================================================
--  UPDATE 65: Wöchentliche Charts – alles selbst eintragen
--  Neue (freiwillige) Felder für jeden Chart-Eintrag:
--  Vorwoche, Höchstplatzierung (Peak), Chartbewegung, Link zur offiziellen Seite.
--  Nichts wird automatisch berechnet – angezeigt wird genau das, was eingetragen ist.
--  Einmal im Supabase SQL-Editor ausführen (mehrfach möglich).
-- =====================================================================

alter table public.chartplatzierungen add column if not exists vorwoche  int;
alter table public.chartplatzierungen add column if not exists peak      int;
alter table public.chartplatzierungen add column if not exists bewegung  text;
alter table public.chartplatzierungen add column if not exists quelle_url text;

alter table public.chartplatzierungen drop constraint if exists chartplatzierungen_vorwoche_check;
alter table public.chartplatzierungen add  constraint chartplatzierungen_vorwoche_check check (vorwoche is null or vorwoche > 0);
alter table public.chartplatzierungen drop constraint if exists chartplatzierungen_peak_check;
alter table public.chartplatzierungen add  constraint chartplatzierungen_peak_check check (peak is null or peak > 0);
alter table public.chartplatzierungen drop constraint if exists chartplatzierungen_bewegung_check;
alter table public.chartplatzierungen add  constraint chartplatzierungen_bewegung_check
  check (bewegung is null or bewegung in ('Aufgestiegen','Abgestiegen','Unverändert','Neueinstieg','Wiedereinstieg'));
alter table public.chartplatzierungen drop constraint if exists chartplatzierungen_quelle_check;
alter table public.chartplatzierungen add  constraint chartplatzierungen_quelle_check
  check (quelle_url is null or quelle_url ~* '^https://');

create index if not exists chartplatzierungen_titel on public.chartplatzierungen (titel, land, typ, datum);

notify pgrst, 'reload schema';
select 'Chartwochen bereit 📈' as status;
