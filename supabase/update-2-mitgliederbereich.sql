-- =====================================================================
--  UPDATE 2: Mitgliederbereich
--  Inhalte sind nur noch für angemeldete Mitglieder lesbar.
--  Einmal komplett im Supabase SQL-Editor ausführen (nach schema.sql).
--  Kann gefahrlos mehrfach ausgeführt werden.
-- =====================================================================

-- ---------- 1. Lesen nur noch für angemeldete Mitglieder -------------
drop policy if exists "Profile sind öffentlich"     on public.profiles;
drop policy if exists "Veröffentlichte News lesen"  on public.news;
drop policy if exists "Berichte lesen"              on public.konzert_berichte;
drop policy if exists "Bilder sichtbarer Berichte"  on public.berichte_bilder;
drop policy if exists "Gästebuch lesen"             on public.gaestebuch;
drop policy if exists "Mitglieder lesen"            on public.profiles;
drop policy if exists "Mitglieder lesen"            on public.news;
drop policy if exists "Mitglieder lesen"            on public.konzert_berichte;
drop policy if exists "Mitglieder lesen"            on public.berichte_bilder;
drop policy if exists "Mitglieder lesen"            on public.gaestebuch;

create policy "Mitglieder lesen" on public.profiles for select to authenticated using (true);
create policy "Mitglieder lesen" on public.news for select to authenticated
  using (veroeffentlicht or public.is_admin());
create policy "Mitglieder lesen" on public.konzert_berichte for select to authenticated
  using (freigegeben or user_id = auth.uid() or public.is_admin());
create policy "Mitglieder lesen" on public.berichte_bilder for select to authenticated
  using (exists (select 1 from public.konzert_berichte b where b.id = bericht_id));
create policy "Mitglieder lesen" on public.gaestebuch for select to authenticated
  using (sichtbar or user_id = auth.uid() or public.is_admin());

do $$
declare t text;
begin
  foreach t in array array['konzerte','releases','chartplatzierungen','auszeichnungen'] loop
    execute format('drop policy if exists "Öffentlich lesen" on public.%I', t);
    execute format('drop policy if exists "Mitglieder lesen" on public.%I', t);
    execute format('create policy "Mitglieder lesen" on public.%I for select to authenticated using (true)', t);
  end loop;
end $$;

-- Zusätzlich: nicht angemeldete Besucher haben gar keinen Lesezugriff mehr
-- (Ausnahme: Werbung, damit Banner auf der Startseite erscheinen)
revoke select on public.profiles, public.news, public.konzerte, public.releases,
  public.chartplatzierungen, public.auszeichnungen, public.konzert_berichte,
  public.berichte_bilder, public.gaestebuch from anon;

-- ---------- 2. Fan-Fotos privat: nur für Mitglieder sichtbar ---------
update storage.buckets set public = false where id = 'fanbilder';
drop policy if exists "Fanbilder ansehen (Mitglieder)" on storage.objects;
create policy "Fanbilder ansehen (Mitglieder)" on storage.objects for select to authenticated
  using (bucket_id = 'fanbilder');

-- ---------- 3. Land im Profil (Deutschland, Österreich, Schweiz) -----
alter table public.profiles add column if not exists land text
  check (land in ('DE','AT','CH'));
grant update (username, lieblingssong, bio, land) on public.profiles to authenticated;

create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  l text := upper(coalesce(new.raw_user_meta_data->>'land', ''));
begin
  if l not in ('DE','AT','CH') then l := null; end if;
  begin
    insert into public.profiles (id, username, land)
    values (new.id, left(nullif(trim(new.raw_user_meta_data->>'username'), ''), 30), l);
  exception when unique_violation or check_violation then
    insert into public.profiles (id, land) values (new.id, l);
  end;
  return new;
end; $$;

-- ---------- 4. Mitglieder können ihr Konto selbst löschen -----------
-- Löscht das Konto inkl. Profil, Berichten, Bild-Einträgen und Gästebuch.
-- (Die Fotodateien entfernt die Website vorher selbst.)
create or replace function public.konto_loeschen() returns void
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then
    raise exception 'Nicht angemeldet';
  end if;
  delete from auth.users where id = auth.uid();
end; $$;
revoke execute on function public.konto_loeschen() from public, anon;
grant execute on function public.konto_loeschen() to authenticated;
