-- =====================================================================
--  UPDATE 9: Wortfilter gegen rassistische, diskriminierende und homophobe Inhalte
--  Texte mit gesperrten Begriffen werden gar nicht erst gespeichert –
--  im Fan-Chat, Gästebuch, bei Fan-Erlebnissen, Benutzernamen und „Über mich“.
--  Weitere Begriffe kannst du im Admin-Bereich unter „Sperrwörter“ ergänzen.
--  Einmal im Supabase SQL-Editor ausführen (nach update-8). Mehrfach möglich.
-- =====================================================================

create table if not exists public.sperrwoerter (
  id              bigint generated always as identity primary key,
  wort            text not null unique check (char_length(wort) between 2 and 60),
  nur_ganzes_wort boolean not null default true,   -- false = auch als Teil eines Wortes sperren
  created_at      timestamptz not null default now()
);
alter table public.sperrwoerter enable row level security;
drop policy if exists "Admins verwalten" on public.sperrwoerter;
create policy "Admins verwalten" on public.sperrwoerter for all to authenticated
  using (public.is_admin()) with check (public.is_admin());
revoke all on public.sperrwoerter from anon;
grant select, insert, update, delete on public.sperrwoerter to authenticated;

-- Text vereinheitlichen: klein, Umlaute, Zahlen-Tricks (n3g3r → neger)
create or replace function public.text_normalisieren(t text) returns text
language sql immutable as $$
  select translate(lower(coalesce(t, '')), 'äöüß0134579@$€!|', 'aousoieastgaseii');
$$;

-- Prüft einen Text; wirft eine verständliche Fehlermeldung, wenn ein Sperrwort vorkommt.
-- Erkennt auch Tricks wie „N.e.g.e.r“, „sch-wuch-tel“ oder „schwuuuchtel“,
-- ohne harmlose Wörter wie „Nigeria“, „Transeuropa“ oder „eine Gerade“ zu sperren.
create or replace function public.text_pruefen(t text) returns void
language plpgsql stable security definer set search_path = public as $$
declare
  n1 text := public.text_normalisieren(t);
  n2 text := regexp_replace(n1, '([a-z])\1+', '\1', 'g');        -- doppelte Buchstaben zusammenziehen
  n3 text := translate(lower(coalesce(t, '')), 'äöüß0134579@$€', 'aousoieastgase');  -- ! und | als Satzzeichen
  w record; wort text; muster text;
begin
  if t is null or btrim(t) = '' then return; end if;
  for w in select public.text_normalisieren(s.wort) as wort, s.nur_ganzes_wort from public.sperrwoerter s loop
    wort := regexp_replace(w.wort, '[^a-z ]', '', 'g');
    continue when wort = '';
    -- zwischen Buchstaben dürfen Satzzeichen stehen (n.e.g.e.r), Leerzeichen im Sperrwort = beliebiger Abstand
    muster := regexp_replace(wort, '([a-z])(?=[a-z])', '\1[._*+~#''-]*', 'g');
    muster := replace(muster, ' ', '[^a-z]+');
    if w.nur_ganzes_wort then muster := '(^|[^a-z])' || muster || '([^a-z]|$)'; end if;
    if n1 ~ muster or n3 ~ muster or (wort !~ '([a-z])\1' and n2 ~ muster) then
      raise exception 'Dein Text enthält Begriffe, die bei uns nicht erlaubt sind.'
        using hint = 'sperrwort';
    end if;
  end loop;
end; $$;

-- Trigger für alle Stellen, an denen Mitglieder schreiben
create or replace function public.wortfilter() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_table_name = 'chat_nachrichten' then perform public.text_pruefen(new.text);
  elsif tg_table_name = 'gaestebuch' then perform public.text_pruefen(new.nachricht);
  elsif tg_table_name = 'konzert_berichte' then
    perform public.text_pruefen(new.titel); perform public.text_pruefen(new.text);
    perform public.text_pruefen(new.konzert_stadt); perform public.text_pruefen(new.konzert_location); perform public.text_pruefen(new.konzert_anlass);
  elsif tg_table_name = 'profiles' then
    perform public.text_pruefen(new.username); perform public.text_pruefen(new.bio); perform public.text_pruefen(new.lieblingssong);
  end if;
  return new;
end; $$;

drop trigger if exists wortfilter on public.chat_nachrichten;
drop trigger if exists wortfilter on public.gaestebuch;
drop trigger if exists wortfilter on public.konzert_berichte;
drop trigger if exists wortfilter on public.profiles;
create trigger wortfilter before insert or update on public.chat_nachrichten for each row execute function public.wortfilter();
create trigger wortfilter before insert or update on public.gaestebuch       for each row execute function public.wortfilter();
create trigger wortfilter before insert or update on public.konzert_berichte for each row execute function public.wortfilter();
create trigger wortfilter before insert or update of username, bio, lieblingssong on public.profiles for each row execute function public.wortfilter();

-- Benutzername bei der Registrierung: gesperrte Namen werden nicht übernommen
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  l text := upper(coalesce(new.raw_user_meta_data->>'land', ''));
  u text := left(nullif(trim(new.raw_user_meta_data->>'username'), ''), 30);
begin
  if l not in ('DE','AT','CH') then l := null; end if;
  begin
    perform public.text_pruefen(u);
  exception when others then u := null;
  end;
  begin
    insert into public.profiles (id, username, land) values (new.id, u, l);
  exception when unique_violation or check_violation then
    insert into public.profiles (id, land) values (new.id, l);
  end;
  return new;
end; $$;

-- Grundliste (Deutsch & Englisch). Erweiterbar im Admin-Bereich unter „Sperrwörter“.
insert into public.sperrwoerter (wort, nur_ganzes_wort) values
  -- rassistisch / fremdenfeindlich
  ('neger', false), ('negerin', false), ('nigger', false), ('nigga', false), ('kanake', false), ('kanacke', false),
  ('kameltreiber', false), ('ziegenficker', false), ('schlitzauge', false), ('fidschi', true), ('bimbo', true),
  ('nafri', true), ('mohrenkopf', false), ('zigeuner', true), ('untermensch', false), ('judensau', false),
  ('drecksjude', false), ('dreckstürke', false), ('drecksausländer', false), ('rassenschande', false),
  ('sieg heil', true), ('heil hitler', true), ('white power', true), ('ausländer raus', true),
  ('chink', true), ('wetback', true), ('kike', true), ('raghead', true), ('sandnigger', false),
  -- homophob / transfeindlich
  ('schwuchtel', false), ('tunte', true), ('homo schwein', true), ('kampflesbe', false), ('transe', true),
  ('faggot', false), ('fag', true), ('dyke', true), ('tranny', true), ('shemale', true),
  -- behindertenfeindlich
  ('spast', true), ('spasti', true), ('mongo', true), ('krüppel', true), ('retard', true), ('behindi', true)
on conflict (wort) do nothing;
