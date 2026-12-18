-- =====================================================================
--  UPDATE 103: Zahlen im Menü, wenn es auf einer Seite etwas Neues gibt 🔔
--  Sobald im Admin-Bereich (oder per SQL) etwas eingetragen/geändert wird,
--  merkt sich die Datenbank automatisch: „Seite X wurde aktualisiert“.
--  Mehrere Änderungen innerhalb von 60 Minuten zählen als EINE Aktualisierung.
--  Einmal im Supabase SQL-Editor ausführen. Mehrfach möglich.
-- =====================================================================

create table if not exists public.seiten_neuigkeiten (
  id        bigint generated always as identity primary key,
  seite     text not null,
  zeitpunkt timestamptz not null default now()
);
create index if not exists seiten_neuigkeiten_zeit on public.seiten_neuigkeiten (zeitpunkt desc);
alter table public.seiten_neuigkeiten enable row level security;
drop policy if exists "Alle lesen" on public.seiten_neuigkeiten;
create policy "Alle lesen" on public.seiten_neuigkeiten for select to anon, authenticated using (true);
revoke insert, update, delete on public.seiten_neuigkeiten from anon, authenticated;
grant select on public.seiten_neuigkeiten to anon, authenticated;

create or replace function public.neuigkeit_merken() returns trigger
language plpgsql security definer set search_path = public as $$
declare s text := tg_argv[0];
begin
  if not exists (select 1 from public.seiten_neuigkeiten where seite = s and zeitpunkt > now() - interval '60 minutes') then
    insert into public.seiten_neuigkeiten (seite) values (s);
  end if;
  delete from public.seiten_neuigkeiten where zeitpunkt < now() - interval '60 days';   -- aufräumen
  return null;
end; $$;

-- Hilfsfunktion: Trigger anlegen, falls die Tabelle existiert
create or replace function pg_temp.trigger_setzen(p_tabelle text, p_seite text, p_wann text, p_bedingung text default null)
returns void language plpgsql as $$
begin
  if to_regclass('public.' || p_tabelle) is null then return; end if;
  execute format('drop trigger if exists neuigkeit_%1$s on public.%1$I', p_tabelle);
  execute format('create trigger neuigkeit_%1$s after %2$s on public.%1$I for each row %3$s execute function public.neuigkeit_merken(%4$L)',
                 p_tabelle, p_wann, coalesce('when (' || p_bedingung || ')', ''), p_seite);
end; $$;

select pg_temp.trigger_setzen('chartplatzierungen', 'charts.html',            'insert or update');
select pg_temp.trigger_setzen('auszeichnungen',     'charts.html',            'insert or update');
select pg_temp.trigger_setzen('musikpreise',        'charts.html',            'insert or update');
select pg_temp.trigger_setzen('konzerte',           'konzerte.html',          'insert');
select pg_temp.trigger_setzen('tv_termine',         'konzerte.html',          'insert');
select pg_temp.trigger_setzen('releases',           'diskografie.html',       'insert');
select pg_temp.trigger_setzen('autoren',            'hinter-den-zeilen.html', 'insert or update', 'new.veroeffentlicht');
select pg_temp.trigger_setzen('konzert_berichte',   'erlebnisse.html',        'insert or update', 'new.freigegeben');
select pg_temp.trigger_setzen('sammelkarten',       'sammelalbum.html',       'insert');
select pg_temp.trigger_setzen('votings',            'voting.html',            'insert');

-- Die Aktualisierungen von heute (18.12.) schon einmal eintragen, damit sie gleich angezeigt werden
insert into public.seiten_neuigkeiten (seite, zeitpunkt)
select s, z from (values ('charts.html', timestamptz '2026-12-18 16:30+01'),
                         ('konzerte.html', timestamptz '2026-12-18 13:30+01')) v(s, z)
 where not exists (select 1 from public.seiten_neuigkeiten n where n.seite = v.s and n.zeitpunkt = v.z);

notify pgrst, 'reload schema';
select seite, zeitpunkt from public.seiten_neuigkeiten order by zeitpunkt desc limit 5;
