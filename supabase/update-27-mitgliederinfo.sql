-- =====================================================================
--  UPDATE 27: Zustimmung zur „Exklusiven Mitgliederinfo“ per E-Mail
--  Einmal im Supabase SQL-Editor ausführen. Mehrfach möglich.
--  Standard: AUS. Nur wer selbst zustimmt, bekommt die Mitgliederinfo.
--  Zeitpunkt der Zustimmung wird gespeichert (Nachweis für Brevo/DSGVO).
-- =====================================================================
alter table public.profiles
  add column if not exists mitgliederinfo        boolean not null default false,
  add column if not exists mitgliederinfo_seit   timestamptz,
  add column if not exists mitgliederinfo_gefragt boolean not null default false;

grant update (mitgliederinfo, mitgliederinfo_gefragt) on public.profiles to authenticated;

-- Zeitpunkt automatisch setzen bzw. löschen
create or replace function public.mitgliederinfo_zeit() returns trigger
language plpgsql as $$
begin
  if new.mitgliederinfo and (tg_op = 'INSERT' or not coalesce(old.mitgliederinfo, false)) then
    new.mitgliederinfo_seit := now();
  elsif not new.mitgliederinfo then
    new.mitgliederinfo_seit := null;
  end if;
  if new.mitgliederinfo then new.mitgliederinfo_gefragt := true; end if;
  return new;
end; $$;
drop trigger if exists mitgliederinfo_zeit on public.profiles;
create trigger mitgliederinfo_zeit before insert or update of mitgliederinfo on public.profiles
  for each row execute function public.mitgliederinfo_zeit();

-- Registrierung: Häkchen aus dem Anmeldeformular übernehmen
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  l text := upper(coalesce(new.raw_user_meta_data->>'land', ''));
  u text := left(nullif(trim(new.raw_user_meta_data->>'username'), ''), 30);
  info boolean := coalesce((new.raw_user_meta_data->>'mitgliederinfo')::boolean, false);
begin
  if l not in ('DE','AT','CH') then l := null; end if;
  begin
    perform public.text_pruefen(u);
  exception when others then u := null;
  end;
  begin
    insert into public.profiles (id, username, land, mitgliederinfo, mitgliederinfo_gefragt) values (new.id, u, l, info, true);
  exception when unique_violation or check_violation then
    insert into public.profiles (id, land, mitgliederinfo, mitgliederinfo_gefragt) values (new.id, l, info, true);
  end;
  return new;
end; $$;
