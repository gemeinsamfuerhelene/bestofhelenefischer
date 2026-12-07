-- =====================================================================
--  UPDATE 25: Mitgliederprofile & Top-Listen für alle
--  WICHTIG – Reihenfolge:
--    1. ZUERST die neuen Dateien (Zip) auf GitHub hochladen
--    2. DANN dieses SQL im Supabase SQL-Editor ausführen
--  Mehrfach ausführbar.
--
--  - Jedes Mitglied entscheidet selbst, was andere Mitglieder sehen.
--    Standard: NICHTS außer dem Benutzernamen (alles „aus“).
--  - Gäste sehen nie ein Profil.
--  - Top-Listen (Rankings) für alle Mitglieder; jede Liste einzeln freigebbar.
-- =====================================================================

-- ---------- 1) Profil: neue Felder + Freigaben ----------
alter table public.profiles
  add column if not exists instagram        text check (instagram is null or instagram ~ '^@[A-Za-z0-9._]{1,30}$'),
  add column if not exists zeige_song       boolean not null default false,
  add column if not exists zeige_bio        boolean not null default false,
  add column if not exists zeige_instagram  boolean not null default false,
  add column if not exists zeige_seit       boolean not null default false,
  add column if not exists zeige_erlebnisse boolean not null default false;

-- Private Angaben sind nicht mehr direkt für andere lesbar –
-- das eigene Profil kommt über mein_profil(), fremde über mitglied_profil().
revoke select on public.profiles from authenticated;
grant select (id, username, is_admin, created_at) on public.profiles to authenticated;
grant update (username, land, lieblingssong, bio, instagram,
              zeige_song, zeige_bio, zeige_instagram, zeige_seit, zeige_erlebnisse) on public.profiles to authenticated;

create or replace function public.mein_profil()
returns jsonb language sql stable security definer set search_path = public as $$
  select to_jsonb(p) from public.profiles p where p.id = auth.uid();
$$;
revoke execute on function public.mein_profil() from public, anon;
grant execute on function public.mein_profil() to authenticated;

-- Für die Statistik im Admin-Bereich (Länder & Anmeldungen)
create or replace function public.admin_profil_statistik()
returns table (created_at timestamptz, land text)
language sql stable security definer set search_path = public as $$
  select p.created_at, p.land from public.profiles p where public.is_admin();
$$;
revoke execute on function public.admin_profil_statistik() from public, anon;
grant execute on function public.admin_profil_statistik() to authenticated;

-- ---------- 2) Top-Listen für alle ----------
create table if not exists public.rankings (
  user_id     uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  album       text not null check (char_length(album) between 1 and 200),
  songs       jsonb not null default '{}'::jsonb,
  oeffentlich boolean not null default false,
  updated_at  timestamptz not null default now(),
  primary key (user_id, album)
);
alter table public.rankings enable row level security;
drop policy if exists "Eigene Top-Listen" on public.rankings;
create policy "Eigene Top-Listen" on public.rankings for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
revoke all on public.rankings from anon;
grant select, insert, update, delete on public.rankings to authenticated;

-- Deine bisherigen Admin-Rankings übernehmen (falls vorhanden)
do $$ begin
  if to_regclass('public.admin_rankings') is not null then
    insert into public.rankings (user_id, album, songs, updated_at)
    select (select id from public.profiles where is_admin order by created_at limit 1), a.album, a.songs, a.updated_at
      from public.admin_rankings a
     where exists (select 1 from public.profiles where is_admin)
    on conflict (user_id, album) do nothing;
  end if;
end $$;

-- ---------- 3) Profil eines Mitglieds ansehen (nur für Mitglieder) ----------
create or replace function public.mitglied_profil(p_id uuid)
returns jsonb language sql stable security definer set search_path = public as $$
  select case when auth.uid() is null then null else (
    select jsonb_strip_nulls(jsonb_build_object(
      'id', p.id,
      'username', p.username,
      'team', p.is_admin,
      'eigenes', p.id = auth.uid(),
      'seit', case when p.zeige_seit then p.created_at end,
      'lieblingssong', case when p.zeige_song then nullif(btrim(p.lieblingssong), '') end,
      'bio', case when p.zeige_bio then nullif(btrim(p.bio), '') end,
      'instagram', case when p.zeige_instagram then p.instagram end,
      'erlebnisse', case when p.zeige_erlebnisse then (
          select jsonb_agg(jsonb_build_object('id', b.id, 'titel', b.titel, 'stadt', b.konzert_stadt, 'datum', b.konzert_datum) order by b.konzert_datum desc nulls last)
            from public.konzert_berichte b where b.user_id = p.id and b.freigegeben) end,
      'rankings', (
          select jsonb_agg(jsonb_build_object('album', r.album, 'plaetze', r.songs->'plaetze',
                   'sterne', r.songs->'sterne', 'text', r.songs->'text') order by r.updated_at desc)
            from public.rankings r
           where r.user_id = p.id and r.oeffentlich
             and jsonb_typeof(r.songs->'plaetze') = 'array')
    ))
    from public.profiles p where p.id = p_id)
  end;
$$;
revoke execute on function public.mitglied_profil(uuid) from public, anon;
grant execute on function public.mitglied_profil(uuid) to authenticated;
