-- =====================================================================
--  UPDATE 159: ✉️ Postfach – private Nachrichten in der Fanwelt
--  • Jedes Mitglied kann dem Team schreiben, das Team kann jedem Mitglied schreiben
--    (z. B. dem Gewinner einer Verlosung).
--  • Mitglieder untereinander: erst nach einer angenommenen Freundschaftsanfrage.
--  • Blockieren, Melden (das Team sieht NUR gemeldete Gespräche), Wortfilter, Spamschutz.
--  • Alles läuft über geprüfte Server-Funktionen. Darf mehrfach ausgeführt werden.
-- =====================================================================

-- ---------- Tabellen
create table if not exists public.postfach_kontakte (
  id            bigserial primary key,
  von           uuid not null references auth.users(id) on delete cascade,
  an            uuid not null references auth.users(id) on delete cascade,
  status        text not null default 'offen' check (status in ('offen','angenommen')),
  created_at    timestamptz not null default now(),
  beantwortet_at timestamptz,
  check (von <> an)
);
create unique index if not exists postfach_kontakte_paar on public.postfach_kontakte (least(von, an), greatest(von, an));

create table if not exists public.postfach_nachrichten (
  id          bigserial primary key,
  von         uuid not null references auth.users(id) on delete cascade,
  an          uuid not null references auth.users(id) on delete cascade,
  text        text not null check (char_length(text) between 1 and 2000),
  created_at  timestamptz not null default now(),
  gelesen_at  timestamptz,
  weg_von     boolean not null default false,   -- vom Absender ausgeblendet
  weg_an      boolean not null default false,   -- vom Empfänger ausgeblendet
  check (von <> an)
);
create index if not exists postfach_nachrichten_paar on public.postfach_nachrichten (least(von, an), greatest(von, an), id desc);
create index if not exists postfach_nachrichten_ungelesen on public.postfach_nachrichten (an) where gelesen_at is null;

create table if not exists public.postfach_blockiert (
  user_id     uuid not null references auth.users(id) on delete cascade,
  blockiert   uuid not null references auth.users(id) on delete cascade,
  created_at  timestamptz not null default now(),
  primary key (user_id, blockiert)
);

create table if not exists public.postfach_meldungen (
  id           bigserial primary key,
  nachricht_id bigint not null references public.postfach_nachrichten(id) on delete cascade,
  melder       uuid not null references auth.users(id) on delete cascade,
  grund        text check (char_length(grund) <= 300),
  created_at   timestamptz not null default now(),
  erledigt     boolean not null default false,
  unique (nachricht_id, melder)
);

-- Direkter Zugriff ist gesperrt – alles läuft über die Funktionen unten
alter table public.postfach_kontakte enable row level security;
alter table public.postfach_nachrichten enable row level security;
alter table public.postfach_blockiert enable row level security;
alter table public.postfach_meldungen enable row level security;
revoke all on public.postfach_kontakte, public.postfach_nachrichten, public.postfach_blockiert, public.postfach_meldungen from anon, authenticated;

-- ---------- Hilfsfunktionen
create or replace function public.postfach_team_id() returns uuid
language sql stable security definer set search_path = public as $$
  select id from public.profiles where is_admin order by created_at limit 1
$$;

create or replace function public.postfach_ist_team(p uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select is_admin from public.profiles where id = p), false)
$$;

create or replace function public.postfach_darf(p_von uuid, p_an uuid) returns text
language plpgsql stable security definer set search_path = public as $$
begin
  if p_von is null or p_an is null or p_von = p_an then return 'Ungültige Empfängerin / ungültiger Empfänger.'; end if;
  if not exists (select 1 from public.profiles where id = p_an) then return 'Dieses Mitglied gibt es nicht (mehr).'; end if;
  if exists (select 1 from public.postfach_blockiert where (user_id = p_an and blockiert = p_von) or (user_id = p_von and blockiert = p_an)) then
    return 'Ihr könnt euch gerade keine Nachrichten schreiben.';
  end if;
  if public.postfach_ist_team(p_von) or public.postfach_ist_team(p_an) then return null; end if;
  if exists (select 1 from public.postfach_kontakte where status = 'angenommen'
             and least(von, an) = least(p_von, p_an) and greatest(von, an) = greatest(p_von, p_an)) then return null; end if;
  return 'Ihr müsst erst befreundet sein. Schick eine Freundschaftsanfrage über den Steckbrief.';
end $$;

-- ---------- Nachricht senden
create or replace function public.postfach_senden(p_an uuid, p_text text) returns bigint
language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); t text := btrim(coalesce(p_text, '')); grund text; letzte timestamptz; heute int; neu bigint;
begin
  if uid is null then raise exception 'Bitte melde dich an.'; end if;
  if t = '' then raise exception 'Die Nachricht ist leer.'; end if;
  if char_length(t) > 2000 then raise exception 'Die Nachricht ist zu lang (höchstens 2000 Zeichen).'; end if;
  grund := public.postfach_darf(uid, p_an);
  if grund is not null then raise exception '%', grund; end if;
  perform public.text_pruefen(t);   -- gleicher Wortfilter wie im Fan-Chat
  if not public.postfach_ist_team(uid) then
    select max(created_at) into letzte from public.postfach_nachrichten where von = uid;
    if letzte > now() - interval '5 seconds' then raise exception 'Bitte warte kurz, bevor du die nächste Nachricht schickst.'; end if;
    select count(*) into heute from public.postfach_nachrichten where von = uid and created_at > now() - interval '24 hours';
    if heute >= 150 then raise exception 'Du hast heute schon sehr viele Nachrichten geschickt. Morgen geht es weiter.'; end if;
  end if;
  insert into public.postfach_nachrichten (von, an, text) values (uid, p_an, t) returning id into neu;
  return neu;
end $$;

-- ---------- Übersicht: Gespräche, Anfragen, Team
create or replace function public.postfach_uebersicht() returns jsonb
language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); res jsonb;
begin
  if uid is null then raise exception 'Bitte melde dich an.'; end if;
  with partner as (
    select case when von = uid then an else von end as p, max(id) as letzte
      from public.postfach_nachrichten
     where (von = uid and not weg_von) or (an = uid and not weg_an)
     group by 1
  ), freunde as (
    select case when von = uid then an else von end as p from public.postfach_kontakte where status = 'angenommen' and uid in (von, an)
  ), alle as (select p from partner union select p from freunde)
  select jsonb_build_object(
    'ich', uid,
    'ich_team', public.postfach_ist_team(uid),
    'team', (select jsonb_build_object('id', pr.id, 'username', pr.username) from public.profiles pr where pr.id = public.postfach_team_id()),
    'gespraeche', coalesce((
      select jsonb_agg(jsonb_build_object(
          'id', pr.id, 'username', pr.username, 'nummer', pr.mitgliedsnummer, 'team', pr.is_admin,
          'avatar_symbol', pr.avatar_symbol, 'avatar_farbe', pr.avatar_farbe, 'avatar_symbolfarbe', pr.avatar_symbolfarbe,
          'freund', exists (select 1 from freunde f where f.p = a.p),
          'blockiert', exists (select 1 from public.postfach_blockiert b where b.user_id = uid and b.blockiert = a.p),
          'letzte_text', n.text, 'letzte_zeit', n.created_at, 'letzte_von_mir', n.von = uid,
          'ungelesen', (select count(*) from public.postfach_nachrichten u where u.von = a.p and u.an = uid and u.gelesen_at is null and not u.weg_an))
        order by coalesce(n.created_at, '1970-01-01') desc, pr.username)
        from alle a join public.profiles pr on pr.id = a.p
        left join partner pa on pa.p = a.p left join public.postfach_nachrichten n on n.id = pa.letzte), '[]'::jsonb),
    'anfragen', coalesce((
      select jsonb_agg(jsonb_build_object('id', pr.id, 'username', pr.username, 'nummer', pr.mitgliedsnummer,
          'avatar_symbol', pr.avatar_symbol, 'avatar_farbe', pr.avatar_farbe, 'avatar_symbolfarbe', pr.avatar_symbolfarbe, 'seit', k.created_at) order by k.created_at)
        from public.postfach_kontakte k join public.profiles pr on pr.id = k.von
       where k.an = uid and k.status = 'offen'
         and not exists (select 1 from public.postfach_blockiert b where b.user_id = uid and b.blockiert = k.von)), '[]'::jsonb),
    'gesendet', coalesce((
      select jsonb_agg(jsonb_build_object('id', pr.id, 'username', pr.username))
        from public.postfach_kontakte k join public.profiles pr on pr.id = k.an
       where k.von = uid and k.status = 'offen'), '[]'::jsonb)
  ) into res;
  return res;
end $$;

-- ---------- Verlauf eines Gesprächs (markiert eingehende Nachrichten als gelesen)
create or replace function public.postfach_verlauf(p_partner uuid, p_vor bigint default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); res jsonb;
begin
  if uid is null then raise exception 'Bitte melde dich an.'; end if;
  update public.postfach_nachrichten set gelesen_at = now()
   where von = p_partner and an = uid and gelesen_at is null;
  select jsonb_build_object(
    'partner', (select jsonb_build_object('id', pr.id, 'username', pr.username, 'nummer', pr.mitgliedsnummer, 'team', pr.is_admin,
                 'avatar_symbol', pr.avatar_symbol, 'avatar_farbe', pr.avatar_farbe, 'avatar_symbolfarbe', pr.avatar_symbolfarbe)
                from public.profiles pr where pr.id = p_partner),
    'darf', public.postfach_darf(uid, p_partner) is null,
    'grund', public.postfach_darf(uid, p_partner),
    'blockiert', exists (select 1 from public.postfach_blockiert b where b.user_id = uid and b.blockiert = p_partner),
    'freund', exists (select 1 from public.postfach_kontakte k where k.status = 'angenommen' and least(k.von, k.an) = least(uid, p_partner) and greatest(k.von, k.an) = greatest(uid, p_partner)),
    'nachrichten', coalesce((select jsonb_agg(x order by x.id) from (
        select n.id, n.text, n.created_at, n.von = uid as von_mir, n.gelesen_at is not null as gelesen
          from public.postfach_nachrichten n
         where ((n.von = uid and n.an = p_partner and not n.weg_von) or (n.von = p_partner and n.an = uid and not n.weg_an))
           and (p_vor is null or n.id < p_vor)
         order by n.id desc limit 100) x), '[]'::jsonb)
  ) into res;
  return res;
end $$;

-- ---------- Zähler für Menü / Konto
create or replace function public.postfach_zaehler() returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'ungelesen', (select count(*) from public.postfach_nachrichten n where n.an = auth.uid() and n.gelesen_at is null and not n.weg_an
                   and not exists (select 1 from public.postfach_blockiert b where b.user_id = auth.uid() and b.blockiert = n.von)),
    'anfragen', (select count(*) from public.postfach_kontakte k where k.an = auth.uid() and k.status = 'offen'
                   and not exists (select 1 from public.postfach_blockiert b where b.user_id = auth.uid() and b.blockiert = k.von)))
$$;

-- ---------- Freundschaft
create or replace function public.kontakt_status(p_partner uuid) returns text
language sql stable security definer set search_path = public as $$
  select case
    when p_partner = auth.uid() then 'ich'
    when exists (select 1 from public.postfach_blockiert where user_id = auth.uid() and blockiert = p_partner) then 'blockiert'
    when exists (select 1 from public.postfach_kontakte where status = 'angenommen' and least(von, an) = least(auth.uid(), p_partner) and greatest(von, an) = greatest(auth.uid(), p_partner)) then 'freund'
    when exists (select 1 from public.postfach_kontakte where status = 'offen' and von = auth.uid() and an = p_partner) then 'gesendet'
    when exists (select 1 from public.postfach_kontakte where status = 'offen' and von = p_partner and an = auth.uid()) then 'erhalten'
    else 'keine' end
$$;

create or replace function public.kontakt_anfragen(p_an uuid) returns text
language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); offen int;
begin
  if uid is null then raise exception 'Bitte melde dich an.'; end if;
  if p_an = uid or not exists (select 1 from public.profiles where id = p_an) then raise exception 'Ungültiges Mitglied.'; end if;
  if exists (select 1 from public.postfach_blockiert where (user_id = p_an and blockiert = uid) or (user_id = uid and blockiert = p_an)) then
    raise exception 'Eine Anfrage ist gerade nicht möglich.'; end if;
  -- hat die andere Person mir schon eine Anfrage geschickt? Dann gleich annehmen
  update public.postfach_kontakte set status = 'angenommen', beantwortet_at = now() where von = p_an and an = uid and status = 'offen';
  if found then return 'freund'; end if;
  if exists (select 1 from public.postfach_kontakte where least(von, an) = least(uid, p_an) and greatest(von, an) = greatest(uid, p_an)) then
    return public.kontakt_status(p_an); end if;
  select count(*) into offen from public.postfach_kontakte where von = uid and created_at > now() - interval '24 hours';
  if offen >= 20 then raise exception 'Du hast heute schon viele Anfragen geschickt. Morgen geht es weiter.'; end if;
  insert into public.postfach_kontakte (von, an) values (uid, p_an);
  return 'gesendet';
end $$;

create or replace function public.kontakt_antworten(p_von uuid, p_annehmen boolean) returns text
language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid();
begin
  if uid is null then raise exception 'Bitte melde dich an.'; end if;
  if p_annehmen then
    update public.postfach_kontakte set status = 'angenommen', beantwortet_at = now() where von = p_von and an = uid and status = 'offen';
    return 'freund';
  end if;
  delete from public.postfach_kontakte where von = p_von and an = uid and status = 'offen';
  return 'keine';
end $$;

create or replace function public.kontakt_entfernen(p_partner uuid) returns text
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'Bitte melde dich an.'; end if;
  delete from public.postfach_kontakte where least(von, an) = least(auth.uid(), p_partner) and greatest(von, an) = greatest(auth.uid(), p_partner);
  return 'keine';
end $$;

-- ---------- Blockieren
create or replace function public.postfach_blockieren(p_partner uuid, p_an boolean) returns boolean
language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid();
begin
  if uid is null then raise exception 'Bitte melde dich an.'; end if;
  if p_partner = uid then raise exception 'Das geht nicht.'; end if;
  if p_an then
    if public.postfach_ist_team(p_partner) then raise exception 'Das Team kann nicht blockiert werden – schreib uns einfach, wenn etwas nicht stimmt.'; end if;
    insert into public.postfach_blockiert (user_id, blockiert) values (uid, p_partner) on conflict do nothing;
    delete from public.postfach_kontakte where least(von, an) = least(uid, p_partner) and greatest(von, an) = greatest(uid, p_partner);
  else
    delete from public.postfach_blockiert where user_id = uid and blockiert = p_partner;
  end if;
  return p_an;
end $$;

-- ---------- Gespräch für mich ausblenden
create or replace function public.postfach_ausblenden(p_partner uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'Bitte melde dich an.'; end if;
  update public.postfach_nachrichten set weg_von = true where von = auth.uid() and an = p_partner;
  update public.postfach_nachrichten set weg_an = true, gelesen_at = coalesce(gelesen_at, now()) where an = auth.uid() and von = p_partner;
end $$;

-- ---------- Melden
create or replace function public.postfach_melden(p_nachricht bigint, p_grund text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'Bitte melde dich an.'; end if;
  if not exists (select 1 from public.postfach_nachrichten where id = p_nachricht and an = auth.uid()) then
    raise exception 'Du kannst nur Nachrichten melden, die du bekommen hast.'; end if;
  insert into public.postfach_meldungen (nachricht_id, melder, grund) values (p_nachricht, auth.uid(), left(btrim(coalesce(p_grund, '')), 300))
  on conflict (nachricht_id, melder) do nothing;
end $$;

-- ---------- Admin: gemeldete Gespräche (nur diese sind für das Team sichtbar)
create or replace function public.postfach_meldungen_admin() returns jsonb
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Nur für das Team.'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object(
      'id', m.id, 'grund', m.grund, 'zeit', m.created_at, 'erledigt', m.erledigt,
      'melder', (select username from public.profiles where id = m.melder),
      'absender', (select username from public.profiles where id = n.von), 'absender_id', n.von,
      'verlauf', (select jsonb_agg(jsonb_build_object('von', (select username from public.profiles where id = v.von), 'text', v.text, 'zeit', v.created_at, 'gemeldet', v.id = n.id) order by v.id)
                    from (select * from public.postfach_nachrichten v
                           where least(v.von, v.an) = least(n.von, n.an) and greatest(v.von, v.an) = greatest(n.von, n.an)
                             and v.id <= n.id
                           order by v.id desc limit 15) v)
    ) order by m.erledigt, m.created_at desc)
    from public.postfach_meldungen m join public.postfach_nachrichten n on n.id = m.nachricht_id), '[]'::jsonb);
end $$;

create or replace function public.postfach_meldung_erledigt(p_id bigint) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Nur für das Team.'; end if;
  update public.postfach_meldungen set erledigt = true where id = p_id;
end $$;

-- ---------- Rechte: nur angemeldete Mitglieder dürfen die Funktionen nutzen
do $$ declare f text; begin
  foreach f in array array[
    'postfach_team_id()', 'postfach_ist_team(uuid)', 'postfach_darf(uuid,uuid)', 'postfach_senden(uuid,text)', 'postfach_uebersicht()',
    'postfach_verlauf(uuid,bigint)', 'postfach_zaehler()', 'kontakt_status(uuid)', 'kontakt_anfragen(uuid)', 'kontakt_antworten(uuid,boolean)',
    'kontakt_entfernen(uuid)', 'postfach_blockieren(uuid,boolean)', 'postfach_ausblenden(uuid)', 'postfach_melden(bigint,text)',
    'postfach_meldungen_admin()', 'postfach_meldung_erledigt(bigint)']
  loop
    execute format('revoke all on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
  -- interne Prüffunktion nicht direkt aufrufbar
  execute 'revoke execute on function public.postfach_darf(uuid,uuid) from authenticated';
end $$;

-- Kontrolle
select 'Postfach bereit' as status, (select username from public.profiles where id = public.postfach_team_id()) as team_postfach;
