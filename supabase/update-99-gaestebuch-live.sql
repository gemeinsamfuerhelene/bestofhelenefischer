-- =====================================================================
--  UPDATE 99: Gästebuch-Hinweise live 📖
--  Damit neue Gästebucheinträge sofort (ohne Neuladen) gemeldet werden.
--  Darf mehrfach ausgeführt werden.
-- =====================================================================
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
     and not exists (select 1 from pg_publication_tables
                     where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'gaestebuch') then
    alter publication supabase_realtime add table public.gaestebuch;
  end if;
end $$;

select 'Gästebuch live: ' || exists (select 1 from pg_publication_tables
  where pubname = 'supabase_realtime' and tablename = 'gaestebuch') as status;
