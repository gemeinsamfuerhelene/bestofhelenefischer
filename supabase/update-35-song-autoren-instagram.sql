-- =====================================================================
--  UPDATE 35: Instagram bei den Song-Autoren großzügiger annehmen
--  Erlaubt jetzt: leer lassen, „@name“, „name“ oder einen ganzen Link
--  wie https://www.instagram.com/name/ – wird automatisch zu „@name“.
--  Einmal im Supabase SQL-Editor ausführen (mehrfach möglich).
-- =====================================================================

alter table public.song_autoren drop constraint if exists song_autoren_instagram_check;

create or replace function public.song_autoren_aufraeumen() returns trigger
language plpgsql set search_path = public as $$
declare i text := btrim(coalesce(new.instagram, ''));
begin
  -- Link → Benutzername (z. B. https://www.instagram.com/name/?hl=de → name)
  i := regexp_replace(i, '^(https?://)?(www\.)?(instagram\.com|instagr\.am)/', '', 'i');
  i := regexp_replace(i, '[/?#].*$', '');
  i := regexp_replace(i, '^@+', '');
  i := btrim(i);
  if i = '' then
    new.instagram := null;
  elsif i !~ '^[A-Za-z0-9._]{1,30}$' then
    raise exception 'Bitte bei Instagram nur den Benutzernamen eintragen, z. B. @name (gefunden: „%“).', left(new.instagram, 60);
  else
    new.instagram := '@' || i;
  end if;
  new.autor := btrim(new.autor);
  new.songs := btrim(new.songs);
  return new;
end; $$;

drop trigger if exists song_autoren_aufraeumen on public.song_autoren;
create trigger song_autoren_aufraeumen before insert or update on public.song_autoren
  for each row execute function public.song_autoren_aufraeumen();

-- Bereits gespeicherte Einträge (z. B. „name“ ohne @) einmal angleichen
update public.song_autoren set instagram = instagram;

alter table public.song_autoren add constraint song_autoren_instagram_check
  check (instagram is null or instagram ~ '^@[A-Za-z0-9._]{1,30}$');

-- Kontrolle
select autor, instagram from public.song_autoren order by autor;
