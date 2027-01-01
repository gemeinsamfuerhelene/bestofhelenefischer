-- =====================================================================
--  UPDATE 163: 🗳️ „Für Helene abstimmen“ – externe Votings (Radio, Awards …)
--  Das Team trägt Abstimmungen ein; Mitglieder sehen sie gesammelt und können
--  „Ich habe abgestimmt“ tippen (nur als Gemeinschafts-Zähler, OHNE Belohnung).
--  Abgelaufene Votings verschwinden von selbst. Darf mehrfach ausgeführt werden.
-- =====================================================================
create table if not exists public.externe_votings (
  id           bigserial primary key,
  titel        text not null check (char_length(titel) between 2 and 120),
  veranstalter text check (char_length(veranstalter) <= 120),
  beschreibung text check (char_length(beschreibung) <= 600),
  url          text not null check (url ~ '^https://'),
  rhythmus     text not null default 'taeglich' check (rhythmus in ('einmal', 'taeglich', 'woechentlich')),
  start_am     timestamptz not null default now(),
  ende_am      timestamptz,
  aktiv        boolean not null default true,
  created_at   timestamptz not null default now()
);

create table if not exists public.externe_votings_mitgemacht (
  voting_id  bigint not null references public.externe_votings(id) on delete cascade,
  user_id    uuid not null references auth.users(id) on delete cascade,
  tag        date not null default (now() at time zone 'Europe/Berlin')::date,
  created_at timestamptz not null default now(),
  primary key (voting_id, user_id, tag)
);

alter table public.externe_votings enable row level security;
alter table public.externe_votings_mitgemacht enable row level security;
revoke all on public.externe_votings, public.externe_votings_mitgemacht from anon, authenticated;
grant select, insert, update, delete on public.externe_votings to authenticated;
grant usage on sequence public.externe_votings_id_seq to authenticated;
drop policy if exists "Externe Votings lesen" on public.externe_votings;
create policy "Externe Votings lesen" on public.externe_votings for select to authenticated using (aktiv or public.is_admin());
drop policy if exists "Externe Votings verwalten" on public.externe_votings;
create policy "Externe Votings verwalten" on public.externe_votings for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- Liste für die Seite: laufende Votings mit Zähler und „habe ich heute schon?“
create or replace function public.externe_votings_liste() returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object(
      'id', v.id, 'titel', v.titel, 'veranstalter', v.veranstalter, 'beschreibung', v.beschreibung, 'url', v.url,
      'rhythmus', v.rhythmus, 'start_am', v.start_am, 'ende_am', v.ende_am, 'aktiv', v.aktiv,
      'fans_gesamt', (select count(distinct m.user_id) from public.externe_votings_mitgemacht m where m.voting_id = v.id),
      'fans_heute', (select count(*) from public.externe_votings_mitgemacht m where m.voting_id = v.id and m.tag = (now() at time zone 'Europe/Berlin')::date),
      'ich_heute', exists (select 1 from public.externe_votings_mitgemacht m where m.voting_id = v.id and m.user_id = auth.uid()
                             and m.tag = (now() at time zone 'Europe/Berlin')::date),
      'ich_jemals', exists (select 1 from public.externe_votings_mitgemacht m where m.voting_id = v.id and m.user_id = auth.uid()),
      'ich_woche', exists (select 1 from public.externe_votings_mitgemacht m where m.voting_id = v.id and m.user_id = auth.uid()
                             and m.tag > (now() at time zone 'Europe/Berlin')::date - 7)
    ) order by v.ende_am nulls last, v.id), '[]'::jsonb)
  from public.externe_votings v
  where (v.aktiv and v.start_am <= now() and (v.ende_am is null or v.ende_am > now()))
     or (public.is_admin() and (v.ende_am is null or v.ende_am > now() - interval '30 days'))
$$;

-- „Ich habe abgestimmt“ (einmal pro Tag und Voting)
create or replace function public.externe_voting_mitgemacht(p_id bigint) returns jsonb
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'Bitte melde dich an.'; end if;
  if not exists (select 1 from public.externe_votings where id = p_id and aktiv and start_am <= now() and (ende_am is null or ende_am > now())) then
    raise exception 'Dieses Voting läuft gerade nicht.'; end if;
  insert into public.externe_votings_mitgemacht (voting_id, user_id) values (p_id, auth.uid()) on conflict do nothing;
  return public.externe_votings_liste();
end $$;

revoke all on function public.externe_votings_liste() from public, anon;
revoke all on function public.externe_voting_mitgemacht(bigint) from public, anon;
grant execute on function public.externe_votings_liste() to authenticated;
grant execute on function public.externe_voting_mitgemacht(bigint) to authenticated;

-- Erstes Voting (Zeitraum/Rhythmus bitte im Admin prüfen und anpassen)
insert into public.externe_votings (titel, veranstalter, beschreibung, url, rhythmus, ende_am, start_am)
select 'Schlagerstar des Monats', 'Deine Schlagerwelt – Radio mit Herz',
       'Eine Stimme für deinen Star: Wähle Helene aus und bestätige mit „Jetzt abstimmen“. Laut Veranstalter ist pro Internet-Anschluss alle 60 Sekunden eine Stimme möglich.',
       'https://www.deineschlagerwelt.de/radio/votings/schlagerstar-des-monats/', 'taeglich', timestamptz '2027-01-31 10:00+01', timestamptz '2027-01-01 10:00+01'
where not exists (select 1 from public.externe_votings where url = 'https://www.deineschlagerwelt.de/radio/votings/schlagerstar-des-monats/');

select 'Für Helene abstimmen bereit' as status, (select count(*) from public.externe_votings) as votings;
