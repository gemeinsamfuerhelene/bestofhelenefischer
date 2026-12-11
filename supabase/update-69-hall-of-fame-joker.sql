-- =====================================================================
--  UPDATE 69: Der Joker in der Hall of Fame 🃏
--  Ein Joker steht mit seinen Punkten in der Rangliste (einsortiert nach Punkten),
--  bekommt aber KEINEN Platz: Plätze, Treppchen, Karten und Urkunden gehen an
--  die Fans – wer direkt hinter dem Joker steht, rückt automatisch nach.
--  Joker ist: kogario@web.de (weitere per update auf hof_joker = true).
--  Einmal im Supabase SQL-Editor ausführen.
-- =====================================================================

alter table public.profiles add column if not exists hof_joker boolean not null default false;
update public.profiles set hof_joker = true
 where id in (select id from auth.users where lower(email) = 'kogario@web.de');

create or replace function public.hall_of_fame(p_art text default 'monat', p_stichtag date default null)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare
  tag date := coalesce(p_stichtag, (now() at time zone 'Europe/Berlin')::date);
  liste jsonb; ich jsonb; joker jsonb;
begin
  if auth.uid() is null then return null; end if;
  if p_art not in ('monat', 'jahr', 'ewig') then p_art := 'monat'; end if;
  -- echte Rangliste: nur Fans (das Team und der Joker zählen nicht mit)
  with r as (
    select p.id, p.username, p.mitgliedsnummer as nummer, h.punkte, h.karten,
           rank() over (order by h.punkte desc) as platz,
           row_number() over (order by h.punkte desc, h.zuletzt asc, p.mitgliedsnummer) as reihe
      from public.hof_punkte(p_art, tag) h join public.profiles p on p.id = h.user_id
     where h.punkte > 0 and p.in_hall_of_fame and not p.is_admin and not p.hof_joker
  )
  select coalesce(jsonb_agg(jsonb_build_object('platz', platz, 'username', coalesce(username, 'Fan'), 'nummer', nummer,
           'punkte', punkte, 'karten', karten, 'eigenes', id = auth.uid()) order by reihe) filter (where reihe <= 50), '[]'::jsonb),
         (select jsonb_build_object('platz', platz, 'punkte', punkte) from r where id = auth.uid())
    into liste, ich from r;
  -- Joker: stehen mit ihren Punkten dabei, aber ohne Platz
  select coalesce(jsonb_agg(jsonb_build_object('joker', true, 'username', coalesce(p.username, 'Fan'), 'nummer', p.mitgliedsnummer,
           'punkte', h.punkte, 'karten', h.karten, 'eigenes', p.id = auth.uid()) order by h.punkte desc), '[]'::jsonb)
    into joker
    from public.hof_punkte(p_art, tag) h join public.profiles p on p.id = h.user_id
   where h.punkte > 0 and p.hof_joker and p.in_hall_of_fame;
  return jsonb_build_object('art', p_art, 'stichtag', tag, 'liste', liste, 'ich', ich, 'joker', joker,
    'teilnehmer', (select count(*) from public.hof_punkte(p_art, tag) h join public.profiles p on p.id = h.user_id
                    where h.punkte > 0 and p.in_hall_of_fame and not p.is_admin and not p.hof_joker),
    'ausgetragen', (select not in_hall_of_fame from public.profiles where id = auth.uid()),
    'ich_joker', (select hof_joker from public.profiles where id = auth.uid()),
    'team', (select is_admin from public.profiles where id = auth.uid()));
end; $$;
revoke execute on function public.hall_of_fame(text, date) from public, anon;
grant execute on function public.hall_of_fame(text, date) to authenticated;

-- Urkunde und Hall-of-Fame-Karten: der Joker nimmt niemandem einen Platz weg
create or replace function public.meine_urkunde(p_monat date)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare
  m date := date_trunc('month', p_monat)::date;
  r record;
begin
  if auth.uid() is null then return null; end if;
  if m >= date_trunc('month', (now() at time zone 'Europe/Berlin'))::date and not public.is_admin() then
    return jsonb_build_object('fehler', 'Der Monat läuft noch – die Urkunden gibt es ab dem 1. des nächsten Monats.');
  end if;
  select x.* into r from (
    select p.id, p.username, p.mitgliedsnummer as nummer, h.punkte, h.karten,
           rank() over (order by h.punkte desc) as platz
      from public.hof_punkte('monat', m) h join public.profiles p on p.id = h.user_id
     where h.punkte > 0 and p.in_hall_of_fame and not p.is_admin and not p.hof_joker) x
   where x.id = auth.uid();
  if found and r.platz <= 3 then
    return jsonb_build_object('monat', m, 'platz', r.platz, 'username', coalesce(r.username, 'Fan'), 'nummer', r.nummer,
                              'punkte', r.punkte, 'karten', r.karten);
  end if;
  if public.is_admin() then   -- Vorschau für das Team
    return jsonb_build_object('monat', m, 'platz', 1, 'username', (select username from public.profiles where id = auth.uid()),
                              'nummer', (select mitgliedsnummer from public.profiles where id = auth.uid()), 'punkte', 0, 'karten', 0, 'vorschau', true);
  end if;
  return jsonb_build_object('fehler', 'Für diesen Monat gibt es für dich keine Urkunde – vielleicht klappt es nächsten Monat! ✨');
end; $$;

create or replace function public.sammel_bester_monatsplatz(p_user uuid) returns int
language plpgsql stable security definer set search_path = public as $$
declare m date; bester int; platz int;
begin
  if exists (select 1 from public.profiles where id = p_user and (is_admin or not in_hall_of_fame)) then return null; end if;
  m := date '2026-12-01';
  while m < date_trunc('month', (now() at time zone 'Europe/Berlin'))::date loop
    select x.platz into platz from (
      select h.user_id, rank() over (order by h.punkte desc) as platz
        from public.hof_punkte('monat', m) h join public.profiles p on p.id = h.user_id
       where h.punkte > 0 and p.in_hall_of_fame and not p.is_admin and not p.hof_joker) x
     where x.user_id = p_user;
    if platz is not null and (bester is null or platz < bester) then bester := platz; end if;
    m := (m + interval '1 month')::date;
  end loop;
  return bester;
end; $$;

select username, mitgliedsnummer, hof_joker from public.profiles where hof_joker;
