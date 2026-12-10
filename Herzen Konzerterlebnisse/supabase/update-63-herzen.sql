-- =====================================================================
--  UPDATE 63: Herzen für Konzerterlebnisse ❤️
--  Einmal im Supabase SQL-Editor ausführen (mehrfach möglich).
--  • Angemeldete Mitglieder können jedem Erlebnis ein Herz schenken
--    (eins pro Person und Erlebnis, zurücknehmbar, nicht beim eigenen).
--  • Der Verfasser bekommt bei seinem nächsten Besuch einen Hinweis.
-- =====================================================================

create table if not exists public.bericht_herzen (
  bericht_id bigint not null references public.konzert_berichte(id) on delete cascade,
  user_id    uuid   not null default auth.uid() references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  gesehen    boolean not null default false,          -- hat der Verfasser den Hinweis schon gesehen?
  primary key (bericht_id, user_id)
);
create index if not exists bericht_herzen_bericht on public.bericht_herzen (bericht_id);

alter table public.bericht_herzen enable row level security;

drop policy if exists "Herzen lesen"     on public.bericht_herzen;
drop policy if exists "Herz schenken"    on public.bericht_herzen;
drop policy if exists "Herz zurücknehmen" on public.bericht_herzen;

-- Lesen: alle Mitglieder (nur Zahlen werden angezeigt)
create policy "Herzen lesen" on public.bericht_herzen for select to authenticated using (true);
-- Schenken: nur als man selbst, nur für sichtbare Erlebnisse, nicht für das eigene
create policy "Herz schenken" on public.bericht_herzen for insert to authenticated
  with check (user_id = auth.uid() and gesehen = false and exists (
    select 1 from public.konzert_berichte b where b.id = bericht_id and b.freigegeben and b.user_id <> auth.uid()));
-- Zurücknehmen: nur das eigene Herz
create policy "Herz zurücknehmen" on public.bericht_herzen for delete to authenticated using (user_id = auth.uid());

revoke all on public.bericht_herzen from anon;
grant select, insert, delete on public.bericht_herzen to authenticated;

-- ---------- Hinweis für den Verfasser: neue Herzen seit dem letzten Besuch ----------
create or replace function public.meine_neuen_herzen() returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(x order by x->>'zuletzt' desc), '[]'::jsonb) from (
    select jsonb_build_object(
      'id', b.id, 'titel', b.titel, 'anzahl', count(*),
      'gesamt', (select count(*) from public.bericht_herzen g where g.bericht_id = b.id),
      'namen', (select jsonb_agg(n) from (select coalesce(p.username, 'Ein Fan') n from public.bericht_herzen h2
                 left join public.profiles p on p.id = h2.user_id
                 where h2.bericht_id = b.id and not h2.gesehen order by h2.created_at desc limit 3) t),
      'zuletzt', max(h.created_at)) x
    from public.bericht_herzen h join public.konzert_berichte b on b.id = h.bericht_id
    where b.user_id = auth.uid() and not h.gesehen
    group by b.id, b.titel) s;
$$;

create or replace function public.herzen_gesehen() returns void
language sql security definer set search_path = public as $$
  update public.bericht_herzen h set gesehen = true
    from public.konzert_berichte b
   where b.id = h.bericht_id and b.user_id = auth.uid() and not h.gesehen;
$$;

revoke all on function public.meine_neuen_herzen() from public, anon;
revoke all on function public.herzen_gesehen()     from public, anon;
grant execute on function public.meine_neuen_herzen() to authenticated;
grant execute on function public.herzen_gesehen()     to authenticated;

select 'Herzen bereit ❤️' as status;
