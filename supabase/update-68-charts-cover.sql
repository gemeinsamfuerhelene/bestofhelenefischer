-- =====================================================================
--  UPDATE 68: Eigenes Cover für Chart-Einträge
--  Im Adminbereich kann bei jedem Chart-Eintrag ein Cover hochgeladen werden.
--  Ohne eigenes Cover wird weiterhin das Cover aus der Diskografie genommen.
--  Einmal im Supabase SQL-Editor ausführen.
-- =====================================================================
alter table public.chartplatzierungen add column if not exists cover_url text;
alter table public.chartplatzierungen drop constraint if exists chartplatzierungen_cover_check;
alter table public.chartplatzierungen add constraint chartplatzierungen_cover_check check (cover_url is null or cover_url ~* '^https://');
notify pgrst, 'reload schema';
select 'Chart-Cover bereit 🖼️' as status;
