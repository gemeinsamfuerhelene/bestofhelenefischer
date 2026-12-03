-- Admin-Schloss: Nur kogario@web.de darf Admin sein. Einmal im SQL-Editor ausführen,
-- NACHDEM du dich auf der Seite registriert und die E-Mail bestätigt hast.
do $$
declare uid uuid;
begin
  select id into uid from auth.users where email = 'kogario@web.de';
  if uid is null then
    raise exception 'Konto nicht gefunden – bitte zuerst auf der Seite registrieren.';
  end if;
  update public.profiles set is_admin = (id = uid) where is_admin or id = uid;
  execute format($f$
    create or replace function public.nur_ein_admin() returns trigger
    language plpgsql as $b$
    begin
      if new.is_admin and new.id <> %L::uuid then
        raise exception 'Nur der Seiteninhaber darf Admin sein.';
      end if;
      return new;
    end $b$;$f$, uid);
end $$;
drop trigger if exists nur_ein_admin on public.profiles;
create trigger nur_ein_admin before insert or update of is_admin on public.profiles
  for each row execute function public.nur_ein_admin();
