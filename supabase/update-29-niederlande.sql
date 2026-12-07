-- =====================================================================
--  UPDATE 29: Weitere Länder – Niederlande & „Anderes Land“
--  Einmal im Supabase SQL-Editor ausführen. Mehrfach möglich.
-- =====================================================================
alter table public.profiles drop constraint if exists profiles_land_check;
alter table public.profiles add constraint profiles_land_check
  check (land in ('DE','AT','CH','NL','XX'));       -- XX = anderes Land

-- Registrierung: neue Länder annehmen (Rest wie bisher, inkl. Mitgliederinfo)
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  l text := upper(coalesce(new.raw_user_meta_data->>'land', ''));
  u text := left(nullif(trim(new.raw_user_meta_data->>'username'), ''), 30);
  info boolean := coalesce((new.raw_user_meta_data->>'mitgliederinfo')::boolean, false);
begin
  if l not in ('DE','AT','CH','NL','XX') then l := null; end if;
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

-- ---------------------------------------------------------------------
--  Land eines Mitglieds ändern (Benutzernamen eintragen, dann ausführen)
-- ---------------------------------------------------------------------
-- update public.profiles set land = 'NL' where username = 'BENUTZERNAME';
