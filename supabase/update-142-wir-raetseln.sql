-- =====================================================================
--  UPDATE 142: 🧩 WIR RÄTSELN – Das Tageswort (Phase 1)
--  • Jeden Tag ein Wort (5–7 Buchstaben), 6 Versuche, Auswertung NUR auf dem Server
--    (das Lösungswort ist nie im Browser, bis das eigene Spiel beendet ist)
--  • Zeit läuft ab dem eigenen Klick auf „Starten“ (Server-Zeitstempel)
--  • Tagesrangliste (vorläufig), endgültige Auswertung kurz nach Mitternacht (pg_cron)
--  • Sternenstaub wird als Buchung in sammel_korrekturen gutgeschrieben →
--    zählt automatisch im Sammelalbum, bei den Meilensteinen und in der Hall of Fame
--  • Hauptschalter: zuerst AUS – nur Admins können testen
--  Einmal im Supabase SQL-Editor ausführen. Darf mehrfach ausgeführt werden.
-- =====================================================================

-- ---------- Einstellungen ----------
create table if not exists public.raetsel_einstellungen (
  id         smallint primary key default 1 check (id = 1),
  aktiv      boolean not null default false,
  belohnung  jsonb not null default '{"geloest":10,"erster":15,"drei":5,"platz1":30,"platz2":20,"platz3":10,"teilnahme":2}',
  geaendert_am timestamptz not null default now()
);
insert into public.raetsel_einstellungen (id) values (1) on conflict (id) do nothing;
alter table public.raetsel_einstellungen enable row level security;
grant select, update on public.raetsel_einstellungen to authenticated;
drop policy if exists "Einstellungen lesen" on public.raetsel_einstellungen;
create policy "Einstellungen lesen" on public.raetsel_einstellungen for select to authenticated using (true);
drop policy if exists "Einstellungen ändern" on public.raetsel_einstellungen;
create policy "Einstellungen ändern" on public.raetsel_einstellungen for update to authenticated using (public.is_admin()) with check (public.is_admin());

-- ---------- Wörterbuch (erlaubte Eingaben) ----------
create table if not exists public.raetsel_woerter (
  wort text primary key check (wort ~ '^[A-ZÄÖÜ]{5,7}$'),
  hinzugefuegt_am timestamptz not null default now()
);
alter table public.raetsel_woerter enable row level security;
grant select, insert, delete on public.raetsel_woerter to authenticated;
drop policy if exists "Wörterbuch verwalten" on public.raetsel_woerter;
create policy "Wörterbuch verwalten" on public.raetsel_woerter for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- Eingaben vereinheitlichen: Großbuchstaben, ß → SS, Akzente weg (Umlaute bleiben eigene Buchstaben)
create or replace function public.raetsel_norm(p text) returns text language sql immutable as $$
  select translate(replace(upper(btrim(coalesce(p, ''))), 'ß', 'SS'), 'ÁÀÂÃÉÈÊËÍÌÎÏÓÒÔÕÚÙÛÇÑ', 'AAAAEEEEIIIIOOOOUUUCN');
$$;

-- ---------- Tagesrätsel (nur Admins lesen – hier steht die Lösung!) ----------
create table if not exists public.raetsel_tage (
  id            bigint generated always as identity primary key,
  datum         date not null unique,
  wort          text not null check (wort ~ '^[A-ZÄÖÜ]{5,7}$'),
  kategorie     text check (char_length(kategorie) <= 40),
  schwierigkeit smallint check (schwierigkeit between 1 and 3),
  info          text check (char_length(info) <= 400),
  created_at    timestamptz not null default now()
);
alter table public.raetsel_tage enable row level security;
revoke all on public.raetsel_tage from anon;
grant select, insert, update, delete on public.raetsel_tage to authenticated;
drop policy if exists "Rätsel verwalten" on public.raetsel_tage;
create policy "Rätsel verwalten" on public.raetsel_tage for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- Lösungswort vereinheitlichen und automatisch ins Wörterbuch aufnehmen
create or replace function public.raetsel_tage_vorher() returns trigger language plpgsql security definer set search_path = public as $$
begin
  new.wort := public.raetsel_norm(new.wort);
  if new.wort !~ '^[A-ZÄÖÜ]{5,7}$' then raise exception 'Das Lösungswort muss 5 bis 7 Buchstaben haben (A–Z, Ä, Ö, Ü).'; end if;
  insert into public.raetsel_woerter (wort) values (new.wort) on conflict do nothing;
  return new;
end $$;
drop trigger if exists raetsel_tage_vorher on public.raetsel_tage;
create trigger raetsel_tage_vorher before insert or update on public.raetsel_tage for each row execute function public.raetsel_tage_vorher();

-- ---------- Spiele ----------
-- FK auf auth.users (nicht profiles) – keine mehrdeutigen PostgREST-Embeds (Lehre aus update-127)
create table if not exists public.raetsel_spiele (
  id               bigint generated always as identity primary key,
  tag_id           bigint not null references public.raetsel_tage(id) on delete restrict,
  user_id          uuid not null references auth.users(id) on delete cascade,
  gestartet_am     timestamptz not null default now(),
  beendet_am       timestamptz,
  versuche         jsonb not null default '[]',
  anzahl           smallint not null default 0,
  geloest          boolean not null default false,
  dauer_ms         int,
  anonym           boolean not null default false,
  ausser_wertung   boolean not null default false,
  platz            int,
  wettbewerbspunkte numeric(6,2),
  letzte_eingabe   timestamptz,
  unique (tag_id, user_id)
);
create index if not exists raetsel_spiele_user on public.raetsel_spiele (user_id);
alter table public.raetsel_spiele enable row level security;
revoke all on public.raetsel_spiele from anon;
grant select on public.raetsel_spiele to authenticated;
drop policy if exists "Eigene Spiele" on public.raetsel_spiele;
create policy "Eigene Spiele" on public.raetsel_spiele for select to authenticated using (user_id = auth.uid() or public.is_admin());

create table if not exists public.raetsel_auswertungen (datum date primary key, ausgewertet_am timestamptz not null default now());
alter table public.raetsel_auswertungen enable row level security;
revoke all on public.raetsel_auswertungen from anon, authenticated;

-- ---------- Sternenstaub-Buchungen (in sammel_korrekturen) ----------
alter table public.sammel_korrekturen add column if not exists quelle text check (char_length(quelle) <= 30);
alter table public.sammel_korrekturen add column if not exists bezug text check (char_length(bezug) <= 80);
create unique index if not exists sammel_korrekturen_einmalig on public.sammel_korrekturen (user_id, bezug) where bezug is not null;

create or replace function public.sternenstaub_buchen(p_user uuid, p_menge int, p_grund text, p_quelle text, p_bezug text)
returns void language sql security definer set search_path = public as $$
  insert into public.sammel_korrekturen (user_id, punkte, grund, quelle, bezug)
  select p_user, p_menge, p_grund, p_quelle, p_bezug
   where coalesce(p_menge, 0) <> 0 and exists (select 1 from public.profiles where id = p_user)
  on conflict (user_id, bezug) where bezug is not null do nothing;
$$;
revoke all on function public.sternenstaub_buchen(uuid, int, text, text, text) from public, anon, authenticated;

-- ---------- Auswertung eines Versuchs: R = richtig, P = andere Stelle, N = nicht enthalten ----------
-- Doppelte Buchstaben: erst die richtigen Positionen, dann die übrigen nach tatsächlicher Häufigkeit
create or replace function public.raetsel_vergleich(p_versuch text, p_loesung text) returns text
language plpgsql immutable as $$
declare v text[] := regexp_split_to_array(p_versuch, ''); l text[] := regexp_split_to_array(p_loesung, '');
        e text[] := array_fill('N'::text, array[array_length(v, 1)]); rest text[] := '{}'; i int; j int;
begin
  for i in 1..array_length(v, 1) loop
    if v[i] = l[i] then e[i] := 'R'; else rest := rest || l[i]; end if;
  end loop;
  for i in 1..array_length(v, 1) loop
    if e[i] = 'N' then
      j := array_position(rest, v[i]);
      if j is not null then e[i] := 'P'; rest := rest[1:j-1] || rest[j+1:]; end if;
    end if;
  end loop;
  return array_to_string(e, '');
end $$;

create or replace function public.raetsel_heute() returns date language sql stable as $$
  select (now() at time zone 'Europe/Berlin')::date;
$$;

-- ---------- Status für die Spielseite ----------
create or replace function public.raetsel_status()
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare uid uuid := auth.uid(); st public.raetsel_einstellungen; t public.raetsel_tage; s public.raetsel_spiele;
        admin boolean := public.is_admin(); heute date := public.raetsel_heute(); fertig boolean;
begin
  if uid is null then return jsonb_build_object('angemeldet', false); end if;
  select * into st from public.raetsel_einstellungen where id = 1;
  if not coalesce(st.aktiv, false) and not admin then return jsonb_build_object('aktiv', false); end if;
  select * into t from public.raetsel_tage where datum = heute;
  if not found then
    return jsonb_build_object('aktiv', coalesce(st.aktiv, false), 'admin', admin, 'kein_raetsel', true, 'jetzt', now(),
      'naechstes', (select min(datum) from public.raetsel_tage where datum > heute),
      'mitternacht', ((heute + 1)::timestamp at time zone 'Europe/Berlin'));
  end if;
  select * into s from public.raetsel_spiele where tag_id = t.id and user_id = uid;
  fertig := found and s.beendet_am is not null;
  return jsonb_build_object(
    'aktiv', coalesce(st.aktiv, false), 'admin', admin, 'jetzt', now(),
    'nr', (select count(*) from public.raetsel_tage where datum <= t.datum),
    'datum', t.datum, 'laenge', char_length(t.wort), 'kategorie', t.kategorie,
    'belohnung', st.belohnung,
    'mitternacht', ((heute + 1)::timestamp at time zone 'Europe/Berlin'),
    'spiel', case when s.id is null then null else jsonb_build_object(
      'gestartet_am', s.gestartet_am, 'beendet_am', s.beendet_am, 'versuche', s.versuche, 'anzahl', s.anzahl,
      'geloest', s.geloest, 'dauer_ms', s.dauer_ms, 'anonym', s.anonym, 'ausser_wertung', s.ausser_wertung) end,
    'loesung', case when fertig then t.wort end,
    'info', case when fertig then t.info end,
    'sternenstaub', case when fertig then coalesce((select sum(punkte) from public.sammel_korrekturen
                         where user_id = uid and bezug like 'raetsel:' || t.id || ':%'), 0) end);
end $$;

-- ---------- Starten (Zeit läuft ab jetzt) ----------
create or replace function public.raetsel_starten(p_anonym boolean default false, p_ausser_wertung boolean default false)
returns jsonb language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); t public.raetsel_tage;
begin
  if uid is null then raise exception 'Bitte zuerst anmelden'; end if;
  if not coalesce((select aktiv from public.raetsel_einstellungen where id = 1), false) and not public.is_admin() then
    raise exception 'WIR RÄTSELN ist noch nicht freigeschaltet';
  end if;
  select * into t from public.raetsel_tage where datum = public.raetsel_heute();
  if not found then raise exception 'Heute gibt es kein Tagesrätsel'; end if;
  insert into public.raetsel_spiele (tag_id, user_id, anonym, ausser_wertung)
  values (t.id, uid, coalesce(p_anonym, false), coalesce(p_ausser_wertung, false))
  on conflict (tag_id, user_id) do nothing;
  return public.raetsel_status();
end $$;

-- ---------- Raten ----------
create or replace function public.raetsel_raten(p_wort text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); s public.raetsel_spiele; t public.raetsel_tage; w text := public.raetsel_norm(p_wort);
        erg text; b jsonb; n int;
begin
  if uid is null then raise exception 'Bitte zuerst anmelden'; end if;
  select sp.* into s from public.raetsel_spiele sp join public.raetsel_tage tg on tg.id = sp.tag_id
   where sp.user_id = uid and tg.datum = public.raetsel_heute() for update of sp;   -- sperrt: mehrere Fenster = nacheinander
  if not found then return jsonb_build_object('ok', false, 'grund', 'nicht_gestartet'); end if;
  if s.beendet_am is not null then return jsonb_build_object('ok', false, 'grund', 'beendet'); end if;
  select * into t from public.raetsel_tage where id = s.tag_id;
  if char_length(w) <> char_length(t.wort) or w !~ '^[A-ZÄÖÜ]+$' then
    return jsonb_build_object('ok', false, 'grund', 'laenge');
  end if;
  if s.letzte_eingabe is not null and s.letzte_eingabe > now() - interval '400 milliseconds' then
    return jsonb_build_object('ok', false, 'grund', 'zu_schnell');
  end if;
  if w <> t.wort and not exists (select 1 from public.raetsel_woerter where wort = w) then
    update public.raetsel_spiele set letzte_eingabe = now() where id = s.id;
    return jsonb_build_object('ok', false, 'grund', 'unbekannt');      -- kostet keinen Versuch
  end if;
  erg := public.raetsel_vergleich(w, t.wort);
  n := s.anzahl + 1;
  b := (select belohnung from public.raetsel_einstellungen where id = 1);
  update public.raetsel_spiele set
      versuche = versuche || jsonb_build_array(jsonb_build_object('wort', w, 'ergebnis', erg)),
      anzahl = n, letzte_eingabe = now(),
      geloest = (w = t.wort),
      beendet_am = case when w = t.wort or n >= 6 then now() end,
      dauer_ms = case when w = t.wort then greatest(1, (extract(epoch from (now() - gestartet_am)) * 1000)::int) end
   where id = s.id;
  if w = t.wort then
    perform public.sternenstaub_buchen(uid, (b->>'geloest')::int, 'WIR RÄTSELN: Tageswort #' || t.id || ' gelöst', 'raetsel', 'raetsel:' || t.id || ':geloest');
    if n = 1 then perform public.sternenstaub_buchen(uid, (b->>'erster')::int, 'WIR RÄTSELN: im ersten Versuch', 'raetsel', 'raetsel:' || t.id || ':bonus');
    elsif n <= 3 then perform public.sternenstaub_buchen(uid, (b->>'drei')::int, 'WIR RÄTSELN: in höchstens drei Versuchen', 'raetsel', 'raetsel:' || t.id || ':bonus');
    end if;
  elsif n >= 6 then
    perform public.sternenstaub_buchen(uid, (b->>'teilnahme')::int, 'WIR RÄTSELN: mitgerätselt', 'raetsel', 'raetsel:' || t.id || ':teilnahme');
  end if;
  return public.raetsel_status() || jsonb_build_object('ok', true, 'ergebnis', erg);
end $$;

-- ---------- Rangliste eines Tages (vorläufig bis Mitternacht) ----------
create or replace function public.raetsel_rangliste(p_datum date default null)
returns jsonb language sql stable security definer set search_path = public as $$
  with t as (select * from public.raetsel_tage where datum = coalesce(p_datum, public.raetsel_heute())),
  r as (
    select s.*, rank() over (order by s.dauer_ms, s.anzahl) as rang
      from public.raetsel_spiele s join t on t.id = s.tag_id
     where s.geloest and not s.ausser_wertung)
  select jsonb_build_object(
    'datum', (select datum from t),
    'endgueltig', exists (select 1 from public.raetsel_auswertungen a, t where a.datum = t.datum),
    'teilnehmer', (select count(*) from public.raetsel_spiele s join t on t.id = s.tag_id),
    'liste', coalesce((select jsonb_agg(jsonb_build_object(
        'platz', coalesce(r.platz, r.rang), 'name', case when r.anonym then 'Anonymer Fan' else coalesce(p.username, 'Fan') end,
        'versuche', r.anzahl, 'dauer_ms', r.dauer_ms, 'punkte', r.wettbewerbspunkte, 'ich', r.user_id = auth.uid())
        order by r.rang, r.dauer_ms) from r left join public.profiles p on p.id = r.user_id where r.rang <= 20), '[]'::jsonb));
$$;

-- ---------- Endgültige Tagesauswertung (Cron kurz nach Mitternacht, oder Admin) ----------
-- Wettbewerbspunkte 12-10-8-7-6-5-4-3-2-1; geteilte Plätze teilen sich die Punkte der belegten Plätze
create or replace function public.raetsel_tag_auswerten(p_datum date)
returns int language plpgsql security definer set search_path = public as $$
declare t public.raetsel_tage; b jsonb; pkt int[] := array[12,10,8,7,6,5,4,3,2,1]; g record; i int; summe numeric; anz int := 0;
begin
  if p_datum >= public.raetsel_heute() then return 0; end if;
  if exists (select 1 from public.raetsel_auswertungen where datum = p_datum) then return 0; end if;
  select * into t from public.raetsel_tage where datum = p_datum;
  if not found then return 0; end if;
  b := (select belohnung from public.raetsel_einstellungen where id = 1);
  update public.raetsel_spiele set beendet_am = coalesce(beendet_am, (p_datum + 1)::timestamp at time zone 'Europe/Berlin')
   where tag_id = t.id and beendet_am is null;                       -- angefangene Spiele enden ohne Belohnung
  for g in
    select rang, array_agg(id) as ids, array_agg(user_id) as nutzer, count(*)::int as n from (
      select id, user_id, rank() over (order by dauer_ms, anzahl) as rang from public.raetsel_spiele
       where tag_id = t.id and geloest and not ausser_wertung) x
     group by rang order by rang
  loop
    summe := 0;
    for i in g.rang .. g.rang + g.n - 1 loop if i <= 10 then summe := summe + pkt[i]; end if; end loop;
    update public.raetsel_spiele set platz = g.rang, wettbewerbspunkte = round(summe / g.n, 2) where id = any(g.ids);
    if g.rang <= 3 then
      for i in 1 .. g.n loop
        perform public.sternenstaub_buchen(g.nutzer[i], (b->>('platz' || g.rang))::int,
          'WIR RÄTSELN: Platz ' || g.rang || ' am ' || to_char(p_datum, 'DD.MM.YYYY'), 'raetsel', 'raetsel:' || t.id || ':platz');
      end loop;
    end if;
    anz := anz + g.n;
  end loop;
  insert into public.raetsel_auswertungen (datum) values (p_datum) on conflict do nothing;
  return anz;
end $$;
revoke all on function public.raetsel_tag_auswerten(date) from public, anon, authenticated;

create or replace function public.raetsel_alles_auswerten() returns int language plpgsql security definer set search_path = public as $$
declare d date; n int := 0;
begin
  for d in select datum from public.raetsel_tage t where datum < public.raetsel_heute()
             and not exists (select 1 from public.raetsel_auswertungen a where a.datum = t.datum) order by datum loop
    n := n + public.raetsel_tag_auswerten(d);
  end loop;
  return n;
end $$;
revoke all on function public.raetsel_alles_auswerten() from public, anon, authenticated;

create or replace function public.admin_raetsel_auswerten() returns int language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Nur für Admins'; end if;
  return public.raetsel_alles_auswerten();
end $$;

-- ---------- Persönliche Statistik ----------
create or replace function public.raetsel_statistik()
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare uid uuid := auth.uid(); serie int := 0; laengste int := 0; lauf int := 0; vorher date; d record; heute date := public.raetsel_heute();
begin
  if uid is null then return null; end if;
  -- Erfolgsserien: aufeinanderfolgende Kalendertage mit gelöstem Tagesrätsel
  for d in select t.datum from public.raetsel_spiele s join public.raetsel_tage t on t.id = s.tag_id
            where s.user_id = uid and s.geloest order by t.datum loop
    lauf := case when vorher = d.datum - 1 then lauf + 1 else 1 end;
    laengste := greatest(laengste, lauf); vorher := d.datum;
  end loop;
  serie := case when vorher >= heute - 1 then lauf else 0 end;
  return (select jsonb_build_object(
    'gespielt', count(*) filter (where s.beendet_am is not null),
    'geloest', count(*) filter (where s.geloest),
    'schnitt_versuche', round(avg(s.anzahl) filter (where s.geloest), 1),
    'schnitt_ms', round(avg(s.dauer_ms) filter (where s.geloest)),
    'bestzeit_ms', min(s.dauer_ms) filter (where s.geloest),
    'tagessiege', count(*) filter (where s.platz = 1),
    'top3', count(*) filter (where s.platz <= 3),
    'serie', serie, 'laengste_serie', laengste,
    'verteilung', (select jsonb_agg(coalesce(x.n, 0) order by g.v) from generate_series(1, 6) g(v)
                    left join (select anzahl, count(*) n from public.raetsel_spiele where user_id = uid and geloest group by anzahl) x on x.anzahl = g.v),
    'sternenstaub', coalesce((select sum(punkte) from public.sammel_korrekturen where user_id = uid and quelle = 'raetsel'), 0))
   from public.raetsel_spiele s where s.user_id = uid);
end $$;

-- ---------- Admin: Planung der nächsten Tage ----------
create or replace function public.admin_raetsel_planung()
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare heute date := public.raetsel_heute();
begin
  if not public.is_admin() then raise exception 'Nur für Admins'; end if;
  return jsonb_build_object(
    'heute', heute,
    'tage', coalesce((select jsonb_agg(jsonb_build_object('datum', g.d, 'id', t.id, 'wort', t.wort, 'kategorie', t.kategorie, 'info', t.info,
        'doppelt', t.wort is not null and exists (select 1 from public.raetsel_tage x where x.wort = t.wort and x.id <> t.id),
        'spieler', (select count(*) from public.raetsel_spiele s where s.tag_id = t.id),
        'geloest', (select count(*) from public.raetsel_spiele s where s.tag_id = t.id and s.geloest)) order by g.d)
      from generate_series(heute - 3, heute + 30, interval '1 day') g(d0) cross join lateral (select g.d0::date as d) g
      left join public.raetsel_tage t on t.datum = g.d), '[]'::jsonb),
    'fehlend_14', (select count(*) from generate_series(heute, heute + 13, interval '1 day') g(d)
                    where not exists (select 1 from public.raetsel_tage t where t.datum = g.d::date)),
    'woerter', (select count(*) from public.raetsel_woerter));
end $$;

do $$ begin
  revoke all on function public.raetsel_status() from public, anon;
  revoke all on function public.raetsel_starten(boolean, boolean) from public, anon;
  revoke all on function public.raetsel_raten(text) from public, anon;
  revoke all on function public.raetsel_rangliste(date) from public, anon;
  revoke all on function public.raetsel_statistik() from public, anon;
  revoke all on function public.admin_raetsel_planung() from public, anon;
  revoke all on function public.admin_raetsel_auswerten() from public, anon;
end $$;
grant execute on function public.raetsel_status(), public.raetsel_starten(boolean, boolean), public.raetsel_raten(text),
  public.raetsel_rangliste(date), public.raetsel_statistik(), public.admin_raetsel_planung(), public.admin_raetsel_auswerten() to authenticated;

-- ---------- Wörterbuch (Grundstock, im Admin erweiterbar) ----------
insert into public.raetsel_woerter (wort) values
('ABEND'),('ABENDE'),('ABENDS'),('ABGABE'),('ABHANG'),('ABHOLEN'),('ABITUR'),('ABLAGE'),('ABLAUF'),('ABLEGEN'),('ABREISE'),('ABSAGE'),('ABSATZ'),('ABSEITS'),('ABSTAND'),('ABTEIL'),('ABWASCH'),('ACHSE'),('ACHSEL'),('ACHTEL'),
('ACHTEN'),('ACHTUNG'),('ACHTZIG'),('ACKER'),('ADLER'),('ADRESSE'),('AFFEN'),('AGENT'),('AGENTUR'),('AHNEN'),('AHNUNG'),('AHORN'),('AKTEN'),('AKTION'),('AKTIV'),('AKZENT'),('ALARM'),('ALBEN'),('ALBUM'),('ALKOHOL'),
('ALLEE'),('ALLEIN'),('ALLEINE'),('ALLTAG'),('ALMEN'),('ALMOSEN'),('ALPEN'),('ALTEN'),('ALTER'),('ALTERS'),('ALTES'),('AMEISE'),('AMERIKA'),('AMPEL'),('AMSEL'),('ANBAU'),('ANBLICK'),('ANDACHT'),('ANDERE'),('ANDERS'),
('ANFANG'),('ANGABE'),('ANGEBOT'),('ANGEL'),('ANGELN'),('ANGLER'),('ANGRIFF'),('ANGST'),('ANHEBEN'),('ANKER'),('ANKUNFT'),('ANLAGE'),('ANLASS'),('ANMUT'),('ANORAK'),('ANRUF'),('ANRUFE'),('ANSAGE'),('ANSICHT'),('ANTRAG'),
('ANTWORT'),('ANWALT'),('ANZAHL'),('ANZEIGE'),('ANZUG'),('APFEL'),('APPARAT'),('APRIL'),('ARBEIT'),('ARENA'),('ARMBAND'),('ARMEE'),('ARMEN'),('ARMUT'),('ARTEN'),('ARTIKEL'),('ARTIST'),('ARZNEI'),('ASCHE'),('ASIEN'),
('ASTHMA'),('ATELIER'),('ATEMLOS'),('ATHLET'),('ATLAS'),('ATMEN'),('ATMUNG'),('AUFBAU'),('AUFGABE'),('AUFZUG'),('AUGEN'),('AUGUST'),('AUKTION'),('AUSFLUG'),('AUSGANG'),('AUSRUF'),('AUSSAGE'),('AUSWAHL'),('AUSWEG'),('AUSZUG'),
('AUTOR'),('AUTOREN'),('AUTOS'),('AVOCADO'),('BACHEN'),('BACKE'),('BACKEN'),('BADEN'),('BAGGER'),('BAHNEN'),('BALDIGE'),('BALKEN'),('BALKON'),('BALLADE'),('BALLETT'),('BALLON'),('BANANE'),('BANDE'),('BANDEN'),('BANGE'),
('BANKEN'),('BARACKE'),('BAROCK'),('BASAR'),('BASIS'),('BASTEL'),('BAUCH'),('BAUCHIG'),('BAUER'),('BAUERN'),('BAUME'),('BAUMELN'),('BAUTEN'),('BEBEN'),('BECHER'),('BECKEN'),('BEENDEN'),('BEERE'),('BEEREN'),('BEFEHL'),
('BEFUND'),('BEGABT'),('BEGINN'),('BEGRIFF'),('BEHEBEN'),('BEIDEN'),('BEIFALL'),('BEIGE'),('BEILAGE'),('BEINE'),('BEISSEN'),('BEITRAG'),('BEKANNT'),('BELADEN'),('BELAG'),('BELEGEN'),('BELGIEN'),('BELOHNT'),('BENGEL'),('BERATER'),
('BEREICH'),('BERGAB'),('BERGAUF'),('BERGE'),('BERGEN'),('BERICHT'),('BERLIN'),('BERUF'),('BERUFE'),('BESEN'),('BESETZT'),('BESITZ'),('BESSER'),('BESTE'),('BESTEN'),('BESUCH'),('BETEN'),('BETONEN'),('BETRAG'),('BETREFF'),
('BETRIEB'),('BETRUG'),('BETTEN'),('BEULE'),('BEUTE'),('BEUTEL'),('BEWEGEN'),('BEWEIS'),('BEZIRK'),('BIBEL'),('BIBER'),('BIEDER'),('BIEGEN'),('BIENE'),('BIENEN'),('BIETEN'),('BILANZ'),('BILDEN'),('BILDER'),('BILDUNG'),
('BINDEN'),('BINDUNG'),('BINGO'),('BIRKE'),('BIRKEN'),('BIRNE'),('BITTE'),('BITTEN'),('BITTER'),('BLASE'),('BLASEN'),('BLASSE'),('BLATT'),('BLATTER'),('BLAUEN'),('BLECH'),('BLEIBE'),('BLEIBEN'),('BLEIBT'),('BLEICH'),
('BLICK'),('BLICKE'),('BLIEBEN'),('BLIND'),('BLINDE'),('BLINKEN'),('BLINKER'),('BLITZ'),('BLITZE'),('BLOCK'),('BLOND'),('BLONDE'),('BLUME'),('BLUMEN'),('BLUMIG'),('BLUSE'),('BLUTEN'),('BLÜHEN'),('BLÜTE'),('BLÜTEN'),
('BODEN'),('BOGEN'),('BOHNE'),('BOHNEN'),('BOHRER'),('BOMBE'),('BONBON'),('BOOTE'),('BOOTS'),('BORGEN'),('BORKE'),('BORSTE'),('BORTE'),('BOTEN'),('BOXEN'),('BRAND'),('BRATEN'),('BRAUCH'),('BRAUN'),('BRAUSE'),
('BRAUT'),('BRAVE'),('BRECHEN'),('BREIT'),('BREITE'),('BREMEN'),('BREMSE'),('BRENNEN'),('BRETT'),('BREZEL'),('BRIEF'),('BRIEFE'),('BRILLE'),('BRINGEN'),('BRISE'),('BROCKEN'),('BRONZE'),('BROSCH'),('BROSCHE'),('BROTE'),
('BRUDER'),('BRUMMEN'),('BRUMMER'),('BRUNNEN'),('BRUST'),('BRÜCKE'),('BRÜCKEN'),('BRÜDER'),('BUCHEN'),('BUCHT'),('BUMMELN'),('BUNTE'),('BUNTEN'),('BURGEN'),('BURGER'),('BUSCH'),('BUSCHIG'),('BUSSE'),('BUTTER'),('BÄCHE'),
('BÄCKER'),('BÄLLE'),('BÄREN'),('BÄUME'),('BÖDEN'),('BÜCHER'),('BÜGEL'),('BÜHNE'),('BÜHNEN'),('BÜNDEL'),('BÜRDE'),('BÜRGER'),('BÜRSTE'),('BÜSTE'),('CADIZ'),('CAMPER'),('CHANCE'),('CHAOS'),('CHEFIN'),('CHEMIE'),
('CHIFFRE'),('CHINA'),('CHIPS'),('CHÖRE'),('CLEVER'),('CLOWN'),('COMIC'),('COUSIN'),('CREME'),('DACHS'),('DACKEL'),('DAHEIM'),('DAMALS'),('DAMEN'),('DAMPF'),('DAMPFEN'),('DANKE'),('DANKEN'),('DATEN'),('DATTEL'),
('DATUM'),('DAUER'),('DAUMEN'),('DECKE'),('DECKEL'),('DECKEN'),('DEFEKT'),('DEGEN'),('DEHNEN'),('DEICH'),('DELFIN'),('DELLE'),('DENKEN'),('DENKMAL'),('DEPOT'),('DESIGN'),('DESSERT'),('DEUTEN'),('DICHTE'),('DICHTEN'),
('DICHTER'),('DICKE'),('DIEBE'),('DIENEN'),('DIENST'),('DIESEL'),('DIESER'),('DINGE'),('DIRNDL'),('DISCO'),('DISTEL'),('DOCHT'),('DOCKE'),('DOHLE'),('DOKTOR'),('DOLCH'),('DOMINO'),('DONNER'),('DOPPEL'),('DOSEN'),
('DRACHE'),('DRACHEN'),('DRAHT'),('DRAMA'),('DRECK'),('DREHEN'),('DRESDEN'),('DRINGEN'),('DRINNEN'),('DROGE'),('DROHEN'),('DROSSEL'),('DRUCK'),('DRUCKEN'),('DUCKEN'),('DUETT'),('DUETTE'),('DUFTEN'),('DULDEN'),('DUMME'),
('DUMPF'),('DUNKEL'),('DUNKLE'),('DUNST'),('DURCH'),('DURST'),('DUSCHE'),('DUSCHEN'),('DUSEL'),('DÄCHER'),('DÄMMERN'),('DÖRFER'),('DÜBEL'),('DÜFTE'),('DÜNEN'),('DÜNGER'),('DÜRFEN'),('EBENE'),('ECHSE'),('ECKEN'),
('ECKIGE'),('EFFEKT'),('EGOIST'),('EHEMANN'),('EHREN'),('EHRLICH'),('EICHE'),('EICHEL'),('EIFER'),('EIFRIG'),('EIGEN'),('EIGENE'),('EILEN'),('EILIG'),('EIMER'),('EINBAND'),('EINFACH'),('EINGANG'),('EINHEIT'),('EINIG'),
('EINKAUF'),('EINLASS'),('EINSAM'),('EINTRAG'),('EINZELN'),('EINZIG'),('EISBÄR'),('EISEN'),('EISZEIT'),('EITEL'),('EKELIG'),('ELEFANT'),('ELEGANT'),('ELEND'),('ELFEN'),('ELSTER'),('ELTERN'),('EMPFANG'),('EMPORE'),('ENDEN'),
('ENDLICH'),('ENERGIE'),('ENGEL'),('ENGEN'),('ENGLAND'),('ENGPASS'),('ENKEL'),('ENORM'),('ENTEN'),('ENTLANG'),('ENTWURF'),('ERBEN'),('ERBSE'),('ERBSEN'),('ERDBEER'),('ERDEN'),('ERFOLG'),('ERLAUBT'),('ERLEBEN'),('ERNST'),
('ERNSTE'),('ERNTE'),('ERNTEN'),('ERSTER'),('ERTRAG'),('ESCHE'),('ESSEN'),('ESSIG'),('ETAGE'),('ETIKETT'),('ETWAS'),('EULEN'),('EUROPA'),('EXAKT'),('EXTRA'),('FABEL'),('FABRIK'),('FACHEN'),('FACKEL'),('FADEN'),
('FAHNE'),('FAHNEN'),('FAHRBAR'),('FAHREN'),('FAHRT'),('FAKTEN'),('FAKTOR'),('FALKE'),('FALLE'),('FALLEN'),('FALSCH'),('FALTEN'),('FALTER'),('FAMILIE'),('FANCLUB'),('FANDEN'),('FANGEN'),('FANPASS'),('FARBE'),('FARBEN'),
('FASAN'),('FASER'),('FASSADE'),('FASSEN'),('FASTEN'),('FAULE'),('FAUST'),('FAXEN'),('FAZIT'),('FEDER'),('FEDERN'),('FEGEN'),('FEHLEN'),('FEHLER'),('FEIER'),('FEIERN'),('FEIERTE'),('FEIGE'),('FEILE'),('FEIND'),
('FEINE'),('FEINER'),('FELDER'),('FELSEN'),('FELSIG'),('FENCHEL'),('FENSTER'),('FERIEN'),('FERKEL'),('FERNE'),('FERNSEH'),('FERTIG'),('FESTE'),('FESTEN'),('FESTIG'),('FETTE'),('FETZEN'),('FEUCHT'),('FEUCHTE'),('FEUER'),
('FICHTE'),('FIEBER'),('FIELEN'),('FIGUR'),('FILIALE'),('FILME'),('FILTER'),('FINAL'),('FINALE'),('FINDEN'),('FINGER'),('FINKEN'),('FINSTER'),('FIRMA'),('FIRMEN'),('FISCH'),('FISCHE'),('FISCHER'),('FLACH'),('FLACHE'),
('FLAGGE'),('FLAMME'),('FLANKE'),('FLASCHE'),('FLAUTE'),('FLECK'),('FLEISS'),('FLIEDER'),('FLIEGE'),('FLIEGEN'),('FLIEHEN'),('FLINK'),('FLITZER'),('FLOCKE'),('FLORA'),('FLOTTE'),('FLUCHT'),('FLUGS'),('FLUSS'),('FLUSSE'),
('FLÖTE'),('FLÜGEL'),('FOLGE'),('FOLGEN'),('FORDERN'),('FORELLE'),('FORMEN'),('FORSCH'),('FORST'),('FOTOS'),('FOYER'),('FRAGE'),('FRAGEN'),('FRAUEN'),('FRECH'),('FREIE'),('FREIEN'),('FREITAG'),('FREMD'),('FREMDE'),
('FRESSEN'),('FREUDE'),('FREUDEN'),('FREUEN'),('FREUND'),('FRIEDEN'),('FRIEREN'),('FRISCH'),('FRISCHE'),('FRISEUR'),('FRIST'),('FROHE'),('FROHEN'),('FROMM'),('FROSCH'),('FRUCHT'),('FRUHE'),('FRÜHER'),('FUCHS'),('FUCHSE'),
('FUGEN'),('FUNFZIG'),('FUNKE'),('FUNKELN'),('FUNKELT'),('FUNKEN'),('FURCHT'),('FUSSEL'),('FUTTER'),('FUTTERN'),('FÄCHER'),('FÄDEN'),('FÄHRE'),('FÜCHSE'),('FÜHLEN'),('FÜHRE'),('FÜHREN'),('FÜLLEN'),('FÜSSE'),('GABEL'),
('GABEN'),('GALERIE'),('GALOPP'),('GANZE'),('GANZEN'),('GARAGE'),('GAREN'),('GARNELE'),('GARSTIG'),('GARTEN'),('GASSE'),('GATTE'),('GATTUNG'),('GEBEN'),('GEBET'),('GEBIET'),('GEBIRGE'),('GEBOREN'),('GEBÄCK'),('GEDULD'),
('GEFAHR'),('GEFÜHL'),('GEFÜHLE'),('GEGEND'),('GEGNER'),('GEHALT'),('GEHEN'),('GEHÖR'),('GEIER'),('GEIGE'),('GEIGEN'),('GEIST'),('GEIZIG'),('GELBE'),('GELBEN'),('GELDER'),('GELENK'),('GELIEBT'),('GEMEIN'),('GEMÄLDE'),
('GEMÜSE'),('GENAU'),('GENIE'),('GENUSS'),('GEPÄCK'),('GERADE'),('GERICHT'),('GERNE'),('GERÄT'),('GESANG'),('GESELLE'),('GESICHT'),('GESTALT'),('GESTERN'),('GESUND'),('GESUNDE'),('GETRÄNK'),('GEWALT'),('GEWAND'),('GEWICHT'),
('GEWINN'),('GEWÜRZ'),('GIEBEL'),('GIESSEN'),('GINGEN'),('GIPFEL'),('GIRAFFE'),('GITARRE'),('GITTER'),('GLANZ'),('GLASUR'),('GLATT'),('GLATTE'),('GLAUBE'),('GLAUBEN'),('GLEICH'),('GLEICHE'),('GLEITEN'),('GLITZER'),('GLOBUS'),
('GLOCKE'),('GLOCKEN'),('GLÄNZEN'),('GLÄNZT'),('GLÄSER'),('GLÄTTEN'),('GLÜCK'),('GNADE'),('GOLDEN'),('GOLDENE'),('GOLDIG'),('GONDEL'),('GORILLA'),('GRABEN'),('GRAFIK'),('GRATIS'),('GREIFEN'),('GREIS'),('GRENZE'),('GRIESS'),
('GRIFF'),('GRILLE'),('GRIMM'),('GRINSEN'),('GRIPPE'),('GROLLEN'),('GROSS'),('GROSSE'),('GROSSEN'),('GROTTE'),('GRUBE'),('GRUFT'),('GRUND'),('GRUPPE'),('GRUPPEN'),('GRÜBELN'),('GRÜNDE'),('GRÜNE'),('GRÜNEN'),('GRÜSSE'),
('GRÜSSEN'),('GUCKEN'),('GULASCH'),('GUMMI'),('GUNST'),('GURGELN'),('GURKE'),('GURKEN'),('GUTEM'),('GUTEN'),('GUTER'),('GUTES'),('GÄHNEN'),('GÄRTEN'),('GÄSTE'),('GÜRTEL'),('HAARE'),('HABEN'),('HAFEN'),('HAFER'),
('HAFTEN'),('HAGEL'),('HAKEN'),('HALBE'),('HALLE'),('HALLO'),('HALTEN'),('HAMBURG'),('HAMMER'),('HAMSTER'),('HANDEL'),('HANDELN'),('HANTEL'),('HARFE'),('HARKEN'),('HARMLOS'),('HARTE'),('HASEN'),('HASSEN'),('HAUEN'),
('HAUFEN'),('HAUPT'),('HEBEL'),('HEBEN'),('HECHT'),('HECKE'),('HEFTIG'),('HEIDE'),('HEILEN'),('HEIMAT'),('HEISS'),('HEISSE'),('HEISSER'),('HEITERE'),('HEIZEN'),('HEIZUNG'),('HEKTIK'),('HELDEN'),('HELENE'),('HELFEN'),
('HELFER'),('HELLE'),('HELLEN'),('HEMDEN'),('HENKEL'),('HENNE'),('HERBE'),('HERBST'),('HERDE'),('HEROLD'),('HERZEN'),('HERZOG'),('HESSEN'),('HETZE'),('HEUER'),('HEULEN'),('HEUTE'),('HEXEN'),('HIELTEN'),('HILFE'),
('HIMMEL'),('HINKEN'),('HINTEN'),('HINWEG'),('HIRSCH'),('HIRTE'),('HITZE'),('HITZIG'),('HOBBY'),('HOCKER'),('HOFFEN'),('HOHEN'),('HOHLE'),('HOLEN'),('HONIG'),('HOPFEN'),('HORCHEN'),('HORDE'),('HORMON'),('HOSEN'),
('HOTEL'),('HUMMEL'),('HUMOR'),('HUNDE'),('HUNDERT'),('HUNGER'),('HUPEN'),('HURRA'),('HUSCHEN'),('HUSTEN'),('HÄHNE'),('HÄNDE'),('HÄNGEN'),('HÄUSER'),('HÖCKER'),('HÖFLICH'),('HÖHEN'),('HÖHLE'),('HÖRBAR'),('HÖREN'),
('HÖRER'),('HÜBSCH'),('HÜBSCHE'),('HÜGEL'),('HÜLLE'),('HÜRDE'),('HÜTEN'),('HÜTTE'),('IDEEN'),('IDYLL'),('IMAGE'),('IMBISS'),('IMKER'),('IMMER'),('IMPULS'),('INDIEN'),('INFEKT'),('INHALT'),('INSEKT'),('INSEL'),
('INSELN'),('INSERAT'),('INTERN'),('IRONIE'),('IRREN'),('ITALIEN'),('JACKE'),('JACKEN'),('JAGEN'),('JAHRE'),('JAMMERN'),('JANUAR'),('JEANS'),('JODELN'),('JODLER'),('JOGHURT'),('JUBEL'),('JUBELN'),('JUNGE'),('JUNGEN'),
('JUWEL'),('JUWELEN'),('JÄGER'),('JÄTEN'),('KABEL'),('KABINE'),('KACHEL'),('KAFFEE'),('KAISER'),('KAKAO'),('KAKTUS'),('KALIBER'),('KALTE'),('KALTER'),('KAMEL'),('KAMEN'),('KAMERA'),('KAMILLE'),('KAMIN'),('KAMPF'),
('KANAL'),('KANNE'),('KANONE'),('KANTE'),('KAPELLE'),('KAPERN'),('KAPITEL'),('KAPPE'),('KAROTTE'),('KARTE'),('KARTEN'),('KARTON'),('KASPER'),('KASSE'),('KASTEN'),('KATER'),('KATZE'),('KATZEN'),('KAUEN'),('KAUFEN'),
('KEGEL'),('KEHLE'),('KEHLEN'),('KEHREN'),('KEIMEN'),('KELLE'),('KELLER'),('KELLNER'),('KENNEN'),('KERBE'),('KERKER'),('KERNE'),('KERZE'),('KERZEN'),('KESSEL'),('KETTE'),('KETTEN'),('KEULE'),('KICHERN'),('KIEFER'),
('KINDER'),('KIRCHE'),('KIRSCHE'),('KISSEN'),('KISTE'),('KITTEL'),('KLAGEN'),('KLANG'),('KLAPPE'),('KLAPPEN'),('KLASSE'),('KLATSCH'),('KLAVIER'),('KLEBEN'),('KLEBER'),('KLEID'),('KLEIDER'),('KLEIN'),('KLEINE'),('KLEMME'),
('KLIMA'),('KLINGE'),('KLINGEN'),('KLIPPE'),('KLIPPEN'),('KLOPFEN'),('KLOSTER'),('KLOTZ'),('KLUGE'),('KLÖSSE'),('KNABE'),('KNACKEN'),('KNALL'),('KNAPPE'),('KNEIPE'),('KNETEN'),('KNIEN'),('KNOCHEN'),('KNOLLE'),('KNOPF'),
('KNOSPE'),('KNOTEN'),('KOBOLD'),('KOCHEN'),('KOFFER'),('KOHLE'),('KOKOS'),('KOMET'),('KOMIKER'),('KOMMA'),('KOMMEN'),('KOMPASS'),('KONTAKT'),('KONTO'),('KONZERT'),('KOPIE'),('KORKEN'),('KOSMOS'),('KOSTEN'),('KRABBE'),
('KRAFT'),('KRAGEN'),('KRANK'),('KRANZ'),('KRAPFEN'),('KRATER'),('KRAULEN'),('KRAUT'),('KREBS'),('KREIDE'),('KREIS'),('KREISEL'),('KREUZ'),('KRIEG'),('KRINGEL'),('KRIPPE'),('KROKUS'),('KRONE'),('KRUMME'),('KRUSTE'),
('KRÄFTE'),('KRÄFTIG'),('KRÜCKE'),('KRÜMEL'),('KUCHEN'),('KUGEL'),('KUGELN'),('KUMMER'),('KUNDE'),('KUNDEN'),('KUNST'),('KUPFER'),('KURBEL'),('KURVE'),('KURZE'),('KURZEN'),('KUTSCHE'),('KÄFIG'),('KÄLTE'),('KÄMME'),
('KÄMMEN'),('KÄMPFEN'),('KÖCHE'),('KÖNIG'),('KÖNIGIN'),('KÖNNEN'),('KÖPFE'),('KÖRBE'),('KÖRPER'),('KÜBEL'),('KÜCHE'),('KÜHLE'),('KÜHLEN'),('KÜKEN'),('KÜMMERN'),('KÜNSTE'),('KÜRBIS'),('KÜSSE'),('KÜSSEN'),('KÜSTE'),
('KÜSTEN'),('LABOR'),('LACHEN'),('LACHTE'),('LACHTEN'),('LACKIER'),('LADEN'),('LAGER'),('LAGERN'),('LAGUNE'),('LAKEN'),('LAKRITZ'),('LAMPE'),('LANDE'),('LANDEN'),('LANGE'),('LANGER'),('LANGSAM'),('LAPPEN'),('LASCHE'),
('LASSEN'),('LASSO'),('LASTER'),('LATEIN'),('LATERNE'),('LATTE'),('LAUFEN'),('LAUNE'),('LAUTE'),('LAUTER'),('LAWINE'),('LEBEN'),('LECKEN'),('LEDER'),('LEERE'),('LEEREN'),('LEGEN'),('LEGENDE'),('LEHNE'),('LEHNEN'),
('LEHREN'),('LEHRER'),('LEICHE'),('LEICHT'),('LEICHTE'),('LEIDEN'),('LEIDER'),('LEIER'),('LEIHEN'),('LEINEN'),('LEIPZIG'),('LEISE'),('LEISTE'),('LEISTEN'),('LEITER'),('LEKTION'),('LENKEN'),('LERNEN'),('LESEN'),('LESER'),
('LESUNG'),('LETZTE'),('LEUCHT'),('LEUTE'),('LEXIKON'),('LIBELLE'),('LICHT'),('LICHTER'),('LIEBE'),('LIEBEN'),('LIEBER'),('LIEBSTE'),('LIEBTE'),('LIEBTEN'),('LIEDER'),('LIEFEN'),('LIEFERN'),('LIEGE'),('LIEGEN'),('LILIE'),
('LIMETTE'),('LINDE'),('LINIE'),('LINKS'),('LINSE'),('LIPPE'),('LISTE'),('LITER'),('LOBBY'),('LOBEN'),('LOCKE'),('LOCKEN'),('LOCKIG'),('LOHNEN'),('LONDON'),('LORBEER'),('LOTSE'),('LOTTO'),('LUCHS'),('LUNGE'),
('LUSTIG'),('LÄCHELN'),('LÄDEN'),('LÄNDER'),('LÄNGE'),('LÄNGST'),('LÖCHER'),('LÖFFEL'),('LÖSEN'),('LÖWEN'),('LÖWIN'),('LÜCKE'),('LÜGEN'),('MACHEN'),('MACHT'),('MAGEN'),('MAGIE'),('MAGNET'),('MAHLEN'),('MAKRELE'),
('MALAGA'),('MALEN'),('MALER'),('MALEREI'),('MAMMUT'),('MANDEL'),('MANGEL'),('MANGELN'),('MANTEL'),('MARDER'),('MARKE'),('MARKT'),('MARMOR'),('MARONE'),('MARSCH'),('MASCHE'),('MASKE'),('MASSE'),('MATROSE'),('MATTE'),
('MAUER'),('MEDIEN'),('MEERE'),('MEIDEN'),('MEILE'),('MEINEN'),('MEINUNG'),('MEISE'),('MEISTER'),('MELDEN'),('MELODIE'),('MELONE'),('MENGE'),('MENSCH'),('MERKEN'),('MERKMAL'),('MESSE'),('MESSEN'),('MESSER'),('MESSING'),
('METALL'),('METER'),('MIENE'),('MIETE'),('MILBE'),('MILCH'),('MILDE'),('MINUTE'),('MINZE'),('MISCHEN'),('MITTAG'),('MITTE'),('MITTEL'),('MIXER'),('MODELL'),('MOLCH'),('MONAT'),('MONDE'),('MONTAG'),('MORAL'),
('MORGEN'),('MORSCH'),('MOTIV'),('MOTOR'),('MOTTE'),('MUFFIN'),('MULDE'),('MUMIE'),('MUNTER'),('MUNTERE'),('MUSCHEL'),('MUSEUM'),('MUSIK'),('MUSIKER'),('MUSKEL'),('MUSTER'),('MUTIG'),('MUTIGE'),('MUTTER'),('MÄCHTE'),
('MÄDCHEN'),('MÄHNE'),('MÄRCHEN'),('MÖBEL'),('MÖGEN'),('MÖNCHE'),('MÜCKE'),('MÜDER'),('MÜHLE'),('MÜNCHEN'),('MÜNZE'),('MÜSLI'),('MÜSSEN'),('MÜTTER'),('MÜTZEN'),('NABEL'),('NACHBAR'),('NACHT'),('NACKEN'),('NADEL'),
('NAGEL'),('NAHEN'),('NAHMEN'),('NAHRUNG'),('NAMEN'),('NARBE'),('NASCHEN'),('NASHORN'),('NASSE'),('NATUR'),('NEBEL'),('NECKEN'),('NEFFE'),('NEHMEN'),('NEIGEN'),('NEKTAR'),('NELKE'),('NENNEN'),('NERVEN'),('NERVÖS'),
('NETTE'),('NEUBAU'),('NEUEN'),('NEUER'),('NEUES'),('NEUJAHR'),('NEUNZIG'),('NICHTE'),('NICKEL'),('NICKEN'),('NIERE'),('NISCHE'),('NOBEL'),('NONNE'),('NORDEN'),('NOTAR'),('NOTIZ'),('NOVELLE'),('NUDEL'),('NUDELN'),
('NUMMER'),('NUTZEN'),('NÄCHTE'),('NÄHEN'),('NÜSSE'),('OCHSE'),('OFFEN'),('OFFENE'),('OHREN'),('OKTOBER'),('OLIVE'),('OMELETT'),('ONKEL'),('OPFER'),('OPTIK'),('ORAKEL'),('ORANGE'),('ORDEN'),('ORDNEN'),('ORDNER'),
('ORGEL'),('ORKAN'),('OSTEN'),('OSTERN'),('OTTER'),('OZEAN'),('PAARE'),('PACKEN'),('PADDEL'),('PAKET'),('PALAST'),('PALETTE'),('PALMA'),('PALME'),('PALMEN'),('PANDA'),('PANIK'),('PANZER'),('PAPAGEI'),('PAPIER'),
('PAPRIKA'),('PARFÜM'),('PARIS'),('PARTY'),('PASSEN'),('PASTELL'),('PASTETE'),('PAUSE'),('PEDAL'),('PEGEL'),('PELLE'),('PENDEL'),('PERLE'),('PERLEN'),('PERSON'),('PERÜCKE'),('PFANNE'),('PFEFFER'),('PFEIFE'),('PFEIFEN'),
('PFEIL'),('PFENNIG'),('PFERD'),('PFERDE'),('PFLANZE'),('PFLAUME'),('PFLEGE'),('PFLEGEN'),('PFORTE'),('PFOTE'),('PFÜTZE'),('PILOT'),('PINGUIN'),('PINSEL'),('PIRAT'),('PISTE'),('PIZZA'),('PLAGE'),('PLAKAT'),('PLANE'),
('PLANEN'),('PLANET'),('PLANKE'),('PLATIN'),('PLATTE'),('PLATZ'),('PLATZEN'),('PLÄTZE'),('PLÜSCH'),('POKAL'),('POLEN'),('POLKA'),('POLLEN'),('POLSTER'),('POMMES'),('PORTAL'),('PORTO'),('PORTRÄT'),('POSAUNE'),('POSTEN'),
('POSTER'),('PRACHT'),('PRAHLEN'),('PRALINE'),('PREIS'),('PREISE'),('PRINZ'),('PRISE'),('PROBE'),('PROBEN'),('PROFI'),('PROSA'),('PRÜFEN'),('PRÜFUNG'),('PUDDEL'),('PUDEL'),('PUDER'),('PULVER'),('PUMPE'),('PUNKT'),
('PUPPE'),('PUSTEN'),('PUTZEN'),('PÄSSE'),('QUAKEN'),('QUALLE'),('QUARK'),('QUASTE'),('QUELLE'),('QUELLEN'),('RABATT'),('RADIO'),('RADLER'),('RAFFEL'),('RAHMEN'),('RAKETE'),('RAMPE'),('RANKE'),('RAPPEL'),('RASCHE'),
('RASEN'),('RASSEL'),('RATEN'),('RATHAUS'),('RAUBEN'),('RAUCHEN'),('RAUPE'),('RAUSCH'),('RECHEN'),('RECHNEN'),('RECHT'),('RECHTE'),('REDEN'),('REGAL'),('REGEL'),('REGEN'),('REGNEN'),('REHKITZ'),('REIBEN'),('REICH'),
('REICHE'),('REICHEN'),('REIFE'),('REIFEN'),('REIHE'),('REIHER'),('REINE'),('REISE'),('REISEN'),('REITEN'),('REITER'),('REIZEN'),('RENNEN'),('RENTE'),('RENTIER'),('REPTIL'),('RETTEN'),('RETTICH'),('REVIER'),('RHEIN'),
('RICHTEN'),('RICHTER'),('RIECHEN'),('RIEFEN'),('RIEGEL'),('RIESE'),('RIESEN'),('RINDE'),('RINGE'),('RINGEN'),('RINNE'),('RIPPE'),('RISPE'),('RITTER'),('ROBBE'),('RODEL'),('ROGGEN'),('ROLLE'),('ROLLEN'),('ROMAN'),
('ROSEN'),('ROSIG'),('ROSINE'),('ROSTEN'),('ROTEN'),('RUDER'),('RUDERN'),('RUFEN'),('RUHEN'),('RUHIG'),('RUNDE'),('RUTSCHE'),('RÄDER'),('RÄTSEL'),('RÄUME'),('RÄUMEN'),('RÖCKE'),('RÜCKEN'),('RÜHREN'),('RÜSSEL'),
('SACHE'),('SACHEN'),('SACHSEN'),('SAFARI'),('SAGEN'),('SAHEN'),('SAHNE'),('SAITE'),('SALAMI'),('SALAT'),('SALBE'),('SALBEI'),('SAMBA'),('SAMEN'),('SAMMELN'),('SANDALE'),('SANFT'),('SANFTE'),('SANGEN'),('SARDINE'),
('SASSEN'),('SATTE'),('SATTEL'),('SATTELN'),('SAUBER'),('SAUER'),('SAUGEN'),('SAURE'),('SCHAF'),('SCHALE'),('SCHALL'),('SCHAM'),('SCHAR'),('SCHARFE'),('SCHATZ'),('SCHAUEN'),('SCHAUM'),('SCHEIN'),('SCHELLE'),('SCHEMEL'),
('SCHERE'),('SCHERZ'),('SCHEUNE'),('SCHIENE'),('SCHIFF'),('SCHILD'),('SCHIRM'),('SCHLAF'),('SCHLAG'),('SCHLOSS'),('SCHLUSS'),('SCHMERZ'),('SCHNEE'),('SCHNELL'),('SCHNUR'),('SCHOLLE'),('SCHOTEN'),('SCHRITT'),('SCHUH'),('SCHUHE'),
('SCHULE'),('SCHUSS'),('SCHUTZ'),('SCHWACH'),('SCHWAMM'),('SCHWAN'),('SCHWARZ'),('SCHWEBT'),('SCHWEIN'),('SCHWEIZ'),('SCHWER'),('SCHÖN'),('SCHÖNE'),('SCHÖNEN'),('SCHÖNER'),('SCHÖNES'),('SCHÜRZE'),('SECHS'),('SEEHUND'),('SEELE'),
('SEGEL'),('SEGELN'),('SEGEN'),('SEHEN'),('SEIDE'),('SEIFE'),('SEITE'),('SEITEN'),('SEKUNDE'),('SELBST'),('SELTEN'),('SEMMEL'),('SENAT'),('SENDEN'),('SENKE'),('SERIE'),('SESSEL'),('SETZEN'),('SEUFZEN'),('SICHEL'),
('SICHERE'),('SICHERN'),('SIEBEN'),('SIEBZIG'),('SIEDEN'),('SIEGEL'),('SIGNAL'),('SILBER'),('SINGEN'),('SINGLE'),('SINKEN'),('SIRENE'),('SITZEN'),('SKELETT'),('SKIZZE'),('SOCKE'),('SOCKEN'),('SOMMER'),('SONNE'),('SONNEN'),
('SORGE'),('SORGEN'),('SORTE'),('SPALTEN'),('SPANIEN'),('SPAREN'),('SPATE'),('SPATEN'),('SPATZ'),('SPECHT'),('SPECK'),('SPEISE'),('SPIEGEL'),('SPIEL'),('SPIELE'),('SPIELEN'),('SPIELTE'),('SPINAT'),('SPINDEL'),('SPINNE'),
('SPINNEN'),('SPITZE'),('SPORT'),('SPRACHE'),('SPROSSE'),('SPRUCH'),('SPULE'),('SPULEN'),('SPÄSSE'),('SPÄTER'),('SPÜREN'),('STAAT'),('STACHEL'),('STADION'),('STADT'),('STAFFEL'),('STAHL'),('STALL'),('STAMM'),('STAND'),
('STANDEN'),('STANGE'),('STARK'),('STARKE'),('STARTEN'),('STAUB'),('STAUNEN'),('STECHEN'),('STECKEN'),('STEHEN'),('STEIGEN'),('STEIN'),('STEINE'),('STELLE'),('STELLEN'),('STEMPEL'),('STERBEN'),('STERN'),('STERNE'),('STIEFEL'),
('STIER'),('STIFT'),('STILLE'),('STIMME'),('STIMMEN'),('STIRN'),('STOCK'),('STOFF'),('STOLZ'),('STOLZE'),('STOPFEN'),('STORCH'),('STOSSEN'),('STRAHLT'),('STRAND'),('STRASSE'),('STRAUCH'),('STREBEN'),('STREIT'),('STREUEN'),
('STROM'),('STRUDEL'),('STRÄNDE'),('STUBE'),('STUCK'),('STUHL'),('STUMMEL'),('STUNDE'),('STURM'),('STUTE'),('STUTZEN'),('STÄDTE'),('STÄMME'),('STÄNGEL'),('STÖPSEL'),('STÖREN'),('STÜCKE'),('STÜHLE'),('STÜRME'),('STÜRZEN'),
('STÜTZE'),('SUCHE'),('SUCHEN'),('SUMMEN'),('SUMPF'),('SUPPE'),('SURFEN'),('SYMBOL'),('SZENE'),('SÄCKE'),('SÄFTE'),('SÄNGER'),('SÄTZE'),('SÖHNE'),('SÜDEN'),('TABAK'),('TABLETT'),('TADELN'),('TAFEL'),('TALENT'),
('TANKEN'),('TANNE'),('TANTE'),('TANZEN'),('TANZTE'),('TANZTEN'),('TAPETE'),('TAPFER'),('TASCHE'),('TASSE'),('TASTE'),('TASTEN'),('TATZE'),('TAUBE'),('TAUBEN'),('TAUCHEN'),('TAUEN'),('TAUFE'),('TAUFEN'),('TAUSEND'),
('TEICH'),('TEILEN'),('TELLER'),('TEMPEL'),('TEMPO'),('TENNIS'),('TENOR'),('TEPPICH'),('TERMIN'),('TESTEN'),('TEUFEL'),('TEURE'),('TEXTE'),('THEATER'),('THEKE'),('THEMA'),('THYMIAN'),('TIEFE'),('TIERE'),('TIGER'),
('TINKTUR'),('TINTE'),('TIROL'),('TISCH'),('TITEL'),('TOBEN'),('TOCHTER'),('TOLLE'),('TOMATE'),('TONNE'),('TOPAS'),('TORTE'),('TOURNEE'),('TRACHT'),('TRAGEN'),('TRAUBE'),('TRAUEN'),('TRAUERN'),('TRAUM'),('TREFFEN'),
('TREIBEN'),('TRENNEN'),('TRENSE'),('TREPPE'),('TRETEN'),('TREUE'),('TRIBÜNE'),('TRICK'),('TRIKOT'),('TRINKEN'),('TROLLEY'),('TROMMEL'),('TROPFEN'),('TROST'),('TRUGEN'),('TRUHE'),('TRÄNEN'),('TRÄUME'),('TRÄUMEN'),('TRÄUMTE'),
('TRÖSTEN'),('TRÜBE'),('TUKAN'),('TULPE'),('TUNNEL'),('TURNEN'),('TUSCHE'),('TÄNZE'),('TÖCHTER'),('TÖNEN'),('TÜCHER'),('TÜMPEL'),('TÜREN'),('TÜRME'),('TÜTEN'),('UFERN'),('UHREN'),('UHRZEIT'),('UMARMEN'),('UMHANG'),
('UMWEG'),('UMZUG'),('UNFALL'),('UNGERN'),('UNKRAUT'),('UNRUHE'),('UNTEN'),('URLAUB'),('URTEIL'),('URWALD'),('VANILLE'),('VATER'),('VENTIL'),('VEREIN'),('VERLAG'),('VESPER'),('VIDEO'),('VIERZIG'),('VILLA'),('VIOLINE'),
('VLIES'),('VOGEL'),('VOLLE'),('VORHANG'),('VORRAT'),('VULKAN'),('VÄTER'),('VÖGEL'),('VÖLKER'),('WAAGE'),('WACHE'),('WACHEN'),('WACHS'),('WACHSEN'),('WACHTEL'),('WAFFE'),('WAFFEL'),('WAGEN'),('WAHRE'),('WALNUSS'),
('WALROSS'),('WALZEN'),('WANDERN'),('WANNE'),('WANZE'),('WAPITI'),('WAPPEN'),('WAREN'),('WARNEN'),('WARTEN'),('WASCHEN'),('WASSER'),('WATTE'),('WEBEN'),('WEBER'),('WECHSEL'),('WECKEN'),('WEHEN'),('WEICHE'),('WEICHEN'),
('WEIDE'),('WEINEN'),('WEISE'),('WEISEN'),('WEITE'),('WEIZEN'),('WELLE'),('WELLEN'),('WELTEN'),('WENDE'),('WENDEN'),('WERBEN'),('WERDEN'),('WERFEN'),('WERTE'),('WESEN'),('WESPE'),('WESTE'),('WESTEN'),('WETTEN'),
('WETTER'),('WIEGE'),('WIEGEN'),('WIESE'),('WIESEL'),('WIESEN'),('WILDE'),('WILLE'),('WIMPEL'),('WINDE'),('WINDEL'),('WINKEL'),('WINKEN'),('WINTER'),('WIRBEL'),('WIRKEN'),('WIRRE'),('WISCHEN'),('WISSEN'),('WOCHE'),
('WOCHEN'),('WOHNEN'),('WOLKE'),('WOLKEN'),('WOLLE'),('WOLLEN'),('WORTE'),('WUNDE'),('WUNDER'),('WUNSCH'),('WURST'),('WURZEL'),('WÄHLEN'),('WÄLDER'),('WÄNDE'),('WÄRME'),('WÖLFE'),('WÜRDE'),('WÜRFEL'),('WÜRFELN'),
('WÜRZE'),('WÜSTE'),('ZACKE'),('ZAHLEN'),('ZANGE'),('ZAPFEN'),('ZARTE'),('ZARTEN'),('ZAUBER'),('ZAUBERN'),('ZEBRA'),('ZECHE'),('ZECKE'),('ZEDER'),('ZEICHEN'),('ZEIGEN'),('ZEITEN'),('ZEITUNG'),('ZELTE'),('ZELTEN'),
('ZETTEL'),('ZEUGE'),('ZIEGE'),('ZIEGEL'),('ZIEHEN'),('ZIELE'),('ZIELEN'),('ZIMMER'),('ZIPFEL'),('ZIRKUS'),('ZITRONE'),('ZITRUS'),('ZITTERN'),('ZUCKEN'),('ZUCKER'),('ZUFALL'),('ZUGABE'),('ZUNGE'),('ZWANZIG'),('ZWEIG'),
('ZWERG'),('ZWIEBEL'),('ZWINGER'),('ZWOLF'),('ZÄHMEN'),('ZÄHNE'),('ZÄUNE'),('ZÖGERN'),('ZÜNDER'),('ZÜRICH'),('ÄHNLICH'),('ÄPFEL'),('ÄRGER'),('ÄRMEL'),('ÖFFNEN'),('ÖFTER'),('ÖLBAUM'),('ÜBRIG'),('ÜBUNG')
on conflict (wort) do nothing;

-- ---------- Tagesrätsel Januar 2027 (im Admin änderbar) ----------
insert into public.raetsel_tage (datum, wort, kategorie, info) values
('2027-01-01', 'NEUJAHR', 'Fanwelt', 'Frohes neues Jahr! Mit diesem Wort startet heute WIR RÄTSELN – schön, dass du von Anfang an dabei bist. 🥂'),
('2027-01-02', 'HELENE', 'Helene', 'Helene Fischer wurde am 5. August 1984 in Krasnojarsk in Sibirien geboren und wuchs im rheinland-pfälzischen Wöllstein auf.'),
('2027-01-03', 'STERNE', 'Fanwelt', 'Sterne sammeln kannst du auch hier: Jedes gelöste Tageswort bringt dir Sternenstaub für dein Sammelalbum und die Hall of Fame. ✨'),
('2027-01-04', 'BÜHNE', 'Karriere', 'Ihren ersten großen TV-Auftritt hatte Helene im Mai 2005 – mit einem Duett mit Florian Silbereisen in der ARD.'),
('2027-01-05', 'ATEMLOS', 'Songs', '„Atemlos durch die Nacht“ erschien 2013 auf dem Album „Farbenspiel“ und wurde zu einem der bekanntesten deutschen Songs überhaupt.'),
('2027-01-06', 'SCHNEE', 'Jahreszeit', 'Heute ist der letzte Tag des Weihnachts-Fanpasses – speicher deine Weihnachtsedition, solange es sie noch gibt! ❄️'),
('2027-01-07', 'MUSIK', 'Karriere', 'Helenes erstes Album „Von hier bis unendlich“ erschien 2006 – seitdem sind über 20 Jahre Musik zusammengekommen.'),
('2027-01-08', 'RAUSCH', 'Alben', '„Rausch“ hieß Helenes Album von 2021. Die große Tournee dazu folgte 2023.'),
('2027-01-09', 'KONZERT', 'Tourneen', 'Rund 750.000 Menschen erlebten Helene im Sommer 2026 auf ihrer 360°-Stadiontour.'),
('2027-01-10', 'HERZEN', 'Fanwelt', 'Das Logo unseres Helene Fischer Song Contests ist ein Herz aus bunten Federn – schon entdeckt? 💛'),
('2027-01-11', 'ZUGABE', 'Konzerte', 'Eine Zugabe gehört zu jedem großen Konzert – und manchmal ist sie der schönste Moment des ganzen Abends.'),
('2027-01-12', 'MELODIE', 'Musik', 'Manche Melodien erkennt man schon nach zwei Tönen. Welcher Helene-Song ist bei dir so ein Kandidat?'),
('2027-01-13', 'SCHIFF', 'Fleetopia', 'Helene ist Taufpatin der „Mein Schiff 3“ – und 2027 beim Fleetopia-Finale in Málaga dabei. ⚓'),
('2027-01-14', 'LIEBE', 'Alben', 'Auf ihrem Album „WIR“ singt Helene viel über Liebe, Familie und das Zusammensein.'),
('2027-01-15', 'TANZEN', 'Musik', 'Viele Songs auf „WIR“ sind echte Tanzflächen-Hits – allen voran „Heute Nacht“.'),
('2027-01-16', 'STADION', 'Tourneen', 'Bei einer 360°-Show steht die Bühne so, dass das Publikum sie von allen Seiten sehen kann – so war es auch 2026.'),
('2027-01-17', 'FEDERN', 'Fanwelt', 'Federn tauchen in der Fanwelt immer wieder auf – im Song-Contest-Herz und auf vielen Sammelkarten. 🪶'),
('2027-01-18', 'DUETT', 'TV', 'In der Helene Fischer Show 2026 sang Helene Duette u. a. mit Nina Chuba, Wincent Weiss, Unheilig, Ronan Keating und Josh Groban.'),
('2027-01-19', 'GLITZER', 'Show', 'Glitzer, Konfetti, Lichtershow – Helenes Auftritte sind für ihre spektakulären Inszenierungen bekannt.'),
('2027-01-20', 'ALBUM', 'Alben', '„WIR“ erschien am 4. Dezember 2026 und hat 20 Lieder.'),
('2027-01-21', 'FANPASS', 'Fanwelt', 'Deinen persönlichen Fanpass findest du unter „Mein Fanpass“ – zum Ausdrucken und Teilen. 🎟️'),
('2027-01-22', 'MALAGA', 'Fleetopia', 'Am 21. September 2027 steht Helene beim Fleetopia-Finale in Málaga auf der Bühne – an Land, nicht an Bord.'),
('2027-01-23', 'WINTER', 'Jahreszeit', 'Mitten im Winter – Zeit für warme Getränke, eine Decke und Helenes Musik. ☕'),
('2027-01-24', 'PLATIN', 'Erfolge', 'Gold und Platin hat Helene unzählige Male bekommen – alle Auszeichnungen findest du unter „Erfolge“.'),
('2027-01-25', 'SAMMELN', 'Fanwelt', '„WIR SAMMELN“ heißt unser Sammelalbum – wie viele Karten hast du schon? ✦'),
('2027-01-26', 'FREUDE', 'Musik', 'Musik verbindet: In der Fanwelt treffen sich Fans aus Deutschland, Österreich, der Schweiz, den Niederlanden und von überall.'),
('2027-01-27', 'TOURNEE', 'Tourneen', 'Eine große Tournee braucht monatelange Vorbereitung – von den Proben bis zu Licht, Ton und Kostümen.'),
('2027-01-28', 'ZAUBER', 'TV', 'In der Helene Fischer Show 2026 sorgte Illusionist Hans Klok für zauberhafte Momente.'),
('2027-01-29', 'KLAVIER', 'TV', 'Weltstar Lang Lang saß in der Helene Fischer Show 2026 am Flügel.'),
('2027-01-30', 'SINGLE', 'Erfolge', '„Heute Nacht“ wurde 2026 Helenes erste Nummer-1-Single als Solokünstlerin in Deutschland.'),
('2027-01-31', 'FUNKELN', 'Fanwelt', 'Letzter Tag im Januar – danke, dass du jeden Tag mitgerätselt hast! ✨')
on conflict (datum) do nothing;
-- ---------- Zeitplan: jede Nacht um 00:10 Uhr (Winterzeit; im Sommer 01:10 Uhr) den Vortag auswerten ----------
create extension if not exists pg_cron with schema pg_catalog;
select cron.unschedule(jobid) from cron.job where jobname = 'raetsel-auswertung';
select cron.schedule('raetsel-auswertung', '10 23 * * *', $job$ select public.raetsel_alles_auswerten(); $job$);

notify pgrst, 'reload schema';
select (select count(*) from public.raetsel_woerter) as woerter, (select count(*) from public.raetsel_tage) as tagesraetsel,
       (select aktiv from public.raetsel_einstellungen) as freigeschaltet;
