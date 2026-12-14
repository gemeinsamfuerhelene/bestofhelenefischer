-- =====================================================================
--  UPDATE 82: Sammelkarten und Sternenstaub sind geschützt
--  Eine Sammelkarte, die schon jemand besitzt, kann nicht mehr gelöscht
--  werden – so bleiben Karten und Punkte (der spätere Sternenstaub)
--  für immer erhalten. Ausblenden geht weiterhin über „Aktiv“.
--  Einmal im Supabase SQL-Editor ausführen.
-- =====================================================================
alter table public.sammel_freischaltungen drop constraint if exists sammel_freischaltungen_karte_id_fkey;
alter table public.sammel_freischaltungen
  add constraint sammel_freischaltungen_karte_id_fkey foreign key (karte_id)
  references public.sammelkarten(id) on delete restrict;

notify pgrst, 'reload schema';
select 'Karten & Sternenstaub geschützt 🔒✨' as status;
