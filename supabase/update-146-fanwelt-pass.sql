-- =====================================================================
--  UPDATE 146: ❄️ Fanwelt-Pass – Saison 1 „Winterzauber“ (1.1.–28.2.2027)
--  • EXP werden NUR auf dem Server berechnet – aus dem, was ohnehin schon
--    gespeichert ist (Besuchstage, Tageswort, Chat, Song Contest, Votings,
--    Karten, Fantickets, Gästebuch, Erlebnisse, News lesen). Nichts Neues
--    wird über die Mitglieder gespeichert, außer: welche Belohnung abgeholt wurde.
--  • 30 Level, Login-Serie mit Serienjoker (1 pro Woche), Tages- und
--    Wochenaufgaben, doppelte EXP an Song-Contest-Showtagen
--  • Belohnungen zum Abholen: Sternenstaub, Sammelkarten, Titel, Rahmen, Urkunde
--  • Dauerhaftes Fanpass-Level (Ränge 1–30) aus allen EXP seit Beitritt
--  • Sammelkarte „Wintereinzug“: um Mitternacht für alle + Neuanmeldungen bis 31.1.
--  • Um Mitternacht wird außerdem WIR RÄTSELN automatisch für alle freigeschaltet
--  • Alles startet automatisch am 1.1.2027 um 0:00 Uhr (vorher nur für Admins sichtbar)
--  Einmal im Supabase SQL-Editor ausführen. Darf mehrfach ausgeführt werden.
-- =====================================================================

-- ---------- 1) Saisons (alles im Admin änderbar) ----------
create table if not exists public.pass_saisons (
  id            bigint generated always as identity primary key,
  code          text not null unique check (code ~ '^[a-z0-9-]{3,40}$'),
  name          text not null check (char_length(name) between 2 and 60),
  untertitel    text check (char_length(untertitel) <= 120),
  farbe         text not null default 'winter' check (farbe ~ '^[a-z]{3,20}$'),
  von           date not null,
  bis           date not null,
  aktiv         boolean not null default true,
  level_max     smallint not null default 30 check (level_max between 5 and 100),
  exp_basis     int not null default 100 check (exp_basis between 10 and 10000),
  exp_schritt   int not null default 5 check (exp_schritt between 0 and 1000),
  exp           jsonb not null default '{}',
  tagesaufgaben jsonb not null default '[]',
  tagesbonus    int not null default 20 check (tagesbonus between 0 and 1000),
  wochenaufgaben jsonb not null default '[]',
  doppel_tage   date[] not null default '{}',
  doppel_hfsc   boolean not null default true,
  abholen_tage  smallint not null default 14 check (abholen_tage between 0 and 90),
  geaendert_am  timestamptz not null default now(),
  check (bis >= von)
);
alter table public.pass_saisons enable row level security;
revoke all on public.pass_saisons from anon;
grant select, insert, update, delete on public.pass_saisons to authenticated;
drop policy if exists "Saisons lesen" on public.pass_saisons;
create policy "Saisons lesen" on public.pass_saisons for select to authenticated
  using ((aktiv and von <= public.sammel_heute()) or public.is_admin());
drop policy if exists "Saisons verwalten" on public.pass_saisons;
create policy "Saisons verwalten" on public.pass_saisons for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- ---------- 2) Belohnungen je Level ----------
create table if not exists public.pass_belohnungen (
  saison_id   bigint not null references public.pass_saisons(id) on delete cascade,
  level       smallint not null check (level between 1 and 100),
  nr          smallint not null default 1 check (nr between 1 and 9),
  art         text not null check (art in ('sternenstaub','karte','titel','rahmen','urkunde')),
  menge       int check (menge between 1 and 10000),
  code        text check (char_length(code) <= 60),
  titel       text not null check (char_length(titel) between 1 and 80),
  beschreibung text check (char_length(beschreibung) <= 300),
  symbol      text check (char_length(symbol) <= 8),
  primary key (saison_id, level, nr)
);
alter table public.pass_belohnungen enable row level security;
revoke all on public.pass_belohnungen from anon;
grant select, insert, update, delete on public.pass_belohnungen to authenticated;
drop policy if exists "Belohnungen lesen" on public.pass_belohnungen;
create policy "Belohnungen lesen" on public.pass_belohnungen for select to authenticated
  using (public.is_admin() or exists (select 1 from public.pass_saisons s where s.id = saison_id and s.aktiv and s.von <= public.sammel_heute()));
drop policy if exists "Belohnungen verwalten" on public.pass_belohnungen;
create policy "Belohnungen verwalten" on public.pass_belohnungen for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- ---------- 3) Abgeholte Belohnungen ----------
create table if not exists public.pass_abholungen (
  user_id     uuid not null references auth.users(id) on delete cascade,
  saison_id   bigint not null references public.pass_saisons(id) on delete cascade,
  level       smallint not null,
  nr          smallint not null,
  abgeholt_am timestamptz not null default now(),
  primary key (user_id, saison_id, level, nr)
);
alter table public.pass_abholungen enable row level security;
revoke all on public.pass_abholungen from anon;
grant select on public.pass_abholungen to authenticated;
drop policy if exists "Eigene Abholungen" on public.pass_abholungen;
create policy "Eigene Abholungen" on public.pass_abholungen for select to authenticated using (user_id = auth.uid() or public.is_admin());

-- Gewählter Titel / Rahmen (nur über pass_auswahl änderbar, nur was man abgeholt hat)
alter table public.profiles add column if not exists pass_titel text check (char_length(pass_titel) <= 60);
alter table public.profiles add column if not exists pass_rahmen text check (char_length(pass_rahmen) <= 60);

-- ---------- 4) Hilfsfunktionen ----------
create or replace function public.pass_plus(j jsonb, k text, v int) returns jsonb language sql immutable as $$
  select case when coalesce(v, 0) = 0 then j else jsonb_set(j, array[k], to_jsonb(coalesce((j ->> k)::int, 0) + v)) end;
$$;

-- Level aus EXP: Level n kostet basis + schritt·(n−1) EXP  (100, 105, 110 … → 5.175 EXP für Level 30)
create or replace function public.pass_level(p_exp int, p_basis int, p_schritt int, p_max int) returns jsonb
language plpgsql immutable as $$
declare l int := 0; rest int := greatest(coalesce(p_exp, 0), 0); kosten int;
begin
  loop
    exit when l >= p_max;
    kosten := p_basis + p_schritt * l;
    exit when rest < kosten;
    rest := rest - kosten; l := l + 1;
  end loop;
  return jsonb_build_object('level', l, 'im_level', case when l >= p_max then 0 else rest end,
                            'fuer_naechstes', case when l >= p_max then 0 else p_basis + p_schritt * l end, 'max', l >= p_max);
end $$;

-- Dauerhafte Fanpass-Ränge (Level 1–30): ab Level n braucht man 50·(n−1)² EXP
create or replace function public.fanpass_rang(p_level int) returns text language sql immutable as $$
  select (array['Neuankömmling','Ohrwurm','Taktgefühl','Notenfreund','Melodiefänger','Herzklopfen','Gänsehaut',
                'Sternenstaubsammler','Fanwelt-Funke','Bühnenfieber','Fanwelt-Stern','Goldstern','Glitzerherz','Lichtermeer',
                'Achterbahn','Herzbeben','Regenbogenfarben','Sternenfänger','Showtalent','Phänomen','Ehrengast',
                'Herz der Fanwelt','Goldene Stimme','Lichtgestalt','Atemlos','Fanwelt-Legende','Ewige Flamme',
                'Sternenkrone','Herzschlag der Fanwelt','Unendlich'])[greatest(1, least(30, p_level))];
$$;
create or replace function public.fanpass_level(p_exp int) returns jsonb language plpgsql immutable as $$
declare l int := 1;
begin
  while l < 30 and coalesce(p_exp, 0) >= 50 * l * l loop l := l + 1; end loop;
  return jsonb_build_object('exp', coalesce(p_exp, 0), 'level', l, 'rang', public.fanpass_rang(l),
    'schwelle', 50 * (l - 1) * (l - 1),
    'naechste_schwelle', case when l < 30 then 50 * l * l end,
    'naechster_rang', case when l < 30 then public.fanpass_rang(l + 1) end);
end $$;

-- ---------- 5) Aktivitäten je Tag (nur Zählen – Tage in deutscher Zeit) ----------
create or replace function public.pass_aktivitaeten(p_user uuid, p_von date, p_bis date)
returns table (tag date, quelle text, n int)
language sql stable security definer set search_path = public as $$
  with g as (select (p_von::timestamp at time zone 'Europe/Berlin') as a, ((p_bis + 1)::timestamp at time zone 'Europe/Berlin') as b),
  roh as (
    select e.schluessel::date as tag, 'besuch'::text as quelle, 1 as n from public.sammel_ereignisse e
     where e.user_id = p_user and e.art = 'besuch' and e.schluessel ~ '^\d{4}-\d{2}-\d{2}$' and e.schluessel::date between p_von and p_bis
    union all
    select t.datum, case when s.geloest then 'tageswort_geloest' else 'tageswort' end, 1
      from public.raetsel_spiele s join public.raetsel_tage t on t.id = s.tag_id
     where s.user_id = p_user and s.beendet_am is not null and t.datum between p_von and p_bis
    union all
    select (c.created_at at time zone 'Europe/Berlin')::date, 'chat', 1 from public.chat_nachrichten c, g
     where c.user_id = p_user and c.geburtstag_von is null and c.created_at >= g.a and c.created_at < g.b
    union all
    select (h.created_at at time zone 'Europe/Berlin')::date, 'hfsc', 1 from public.hfsc_stimmen h, g
     where h.user_id = p_user and h.created_at >= g.a and h.created_at < g.b
    union all
    select (v.created_at at time zone 'Europe/Berlin')::date, 'voting', 1 from public.voting_stimmen v, g
     where v.user_id = p_user and v.created_at >= g.a and v.created_at < g.b
    union all
    select (f.freigeschaltet_am at time zone 'Europe/Berlin')::date, 'karte', 1
      from public.sammel_freischaltungen f join public.sammelkarten k on k.id = f.karte_id, g
     where f.user_id = p_user and not f.rueckwirkend and k.code not like 'pass-%'
       and f.freigeschaltet_am >= g.a and f.freigeschaltet_am < g.b
    union all
    select (t.created_at at time zone 'Europe/Berlin')::date, 'event', 1 from public.fantickets t, g
     where t.user_id = p_user and t.created_at >= g.a and t.created_at < g.b
    union all
    select (x.created_at at time zone 'Europe/Berlin')::date, 'gaestebuch', 1 from public.gaestebuch x, g
     where x.user_id = p_user and x.created_at >= g.a and x.created_at < g.b
    union all
    select (b.created_at at time zone 'Europe/Berlin')::date, 'erlebnis', 1 from public.konzert_berichte b, g
     where b.user_id = p_user and b.freigegeben and b.created_at >= g.a and b.created_at < g.b
    union all
    select (e.created_at at time zone 'Europe/Berlin')::date, 'lesen', 1 from public.sammel_ereignisse e, g
     where e.user_id = p_user and e.art in ('news','artikel') and e.created_at >= g.a and e.created_at < g.b
  )
  select tag, quelle, sum(n)::int from roh group by tag, quelle;
$$;
revoke all on function public.pass_aktivitaeten(uuid, date, date) from public, anon, authenticated;

-- ---------- 6) Die eigentliche Berechnung einer Saison ----------
create or replace function public.pass_rechnen(p_user uuid, s public.pass_saisons, p_mit_details boolean default true)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare
  w jsonb := s.exp;
  heute date := public.sammel_heute();
  ende date := least(s.bis, heute);
  akt jsonb := '{}';
  doppel date[] := s.doppel_tage;
  rtage date[];
  raetsel_an boolean := coalesce((select aktiv from public.raetsel_einstellungen where id = 1), false);
  d date; wk date; tw jsonb; dexp int; serie int := 0; rekord int := 0;
  joker_wochen date[] := '{}'; joker_tage date[] := '{}';
  q jsonb := '{}'; zaehler jsonb := '{}'; wochen jsonb := '{}'; ws jsonb;
  a jsonb; alle boolean; k text; n int; gesamt int := 0; v int; ziel int; stand int;
  heute_auf jsonb := '[]'; woche_auf jsonb := '[]'; ta_tage int;
  -- EXP-Werte (mit Standardwerten, falls im Admin etwas fehlt)
  e_besuch int := coalesce((w->>'besuch')::int, 10);
  e_serie int := coalesce((w->>'serie_pro_tag')::int, 2);
  e_serie_max int := coalesce((w->>'serie_max')::int, 20);
  e_joker int := coalesce((w->>'joker_pro_woche')::int, 1);
begin
  if s.doppel_hfsc then
    doppel := doppel || coalesce((select array_agg((show_am at time zone 'Europe/Berlin')::date) from public.hfsc_runden where show_am is not null), '{}');
  end if;
  select coalesce(array_agg(datum), '{}') into rtage from public.raetsel_tage where datum between s.von and s.bis;

  if ende >= s.von then
    select coalesce(jsonb_object_agg(tag::text, m), '{}') into akt
      from (select x0.tag, jsonb_object_agg(x0.quelle, x0.n) m from public.pass_aktivitaeten(p_user, s.von, ende) x0 group by x0.tag) x;
  end if;

  d := s.von;
  while d <= ende loop
    tw := coalesce(akt -> d::text, '{}');
    wk := greatest(date_trunc('week', d)::date, s.von);
    ws := coalesce(wochen -> wk::text, jsonb_build_object('tage', 0));
    ws := public.pass_plus(ws, 'tage', 1);
    dexp := 0;

    -- 👋 Besuch + 🔥 Login-Serie (ein verpasster Tag pro Woche wird vom Serienjoker überbrückt)
    if tw ? 'besuch' then
      serie := serie + 1; rekord := greatest(rekord, serie);
      dexp := dexp + e_besuch; q := public.pass_plus(q, 'besuch', e_besuch); zaehler := public.pass_plus(zaehler, 'besuch', 1);
      v := least(e_serie_max, (serie - 1) * e_serie);
      dexp := dexp + v; q := public.pass_plus(q, 'serie', v);
      ws := public.pass_plus(ws, 'besuchstage', 1);
    elsif d < heute then
      if serie > 0 and e_joker > 0
         and coalesce((select count(*) from unnest(joker_wochen) j where j = date_trunc('week', d)::date), 0) < e_joker then
        joker_wochen := joker_wochen || date_trunc('week', d)::date; joker_tage := joker_tage || d;
      else
        serie := 0;
      end if;
    end if;

    -- 🧩 Tageswort, 💬 Chat, 🎤 Song Contest, 🗳️ Voting, 🃏 Karten, 🎟️ Events, 📖 Gästebuch, 🎤 Erlebnisse, 📰 Lesen
    foreach k in array array['tageswort','tageswort_geloest','chat','hfsc','voting','karte','event','gaestebuch','erlebnis','lesen'] loop
      n := coalesce((tw ->> k)::int, 0);
      continue when n = 0;
      if k = 'tageswort_geloest' then   -- gelöst = gespielt + Lösungsbonus
        v := coalesce((w->>'tageswort')::int, 15) + coalesce((w->>'tageswort_geloest')::int, 10);
        q := public.pass_plus(q, 'tageswort', v); zaehler := public.pass_plus(zaehler, 'tageswort', 1);
        ws := public.pass_plus(ws, 'tageswort', 1); ws := public.pass_plus(ws, 'tageswort_geloest', 1);
      else
        n := least(n, coalesce((w->>(k || '_max'))::int, case k when 'chat' then 4 when 'karte' then 5 when 'gaestebuch' then 1 when 'lesen' then 2 when 'tageswort' then 1 else 99 end));
        v := n * coalesce((w->>k)::int, case k when 'tageswort' then 15 when 'chat' then 5 when 'hfsc' then 30 when 'voting' then 30
                                                when 'karte' then 20 when 'event' then 100 when 'gaestebuch' then 10 when 'erlebnis' then 30 else 5 end);
        q := public.pass_plus(q, k, v); zaehler := public.pass_plus(zaehler, k, n);
        ws := public.pass_plus(ws, k, n);
        if k = 'chat' then ws := public.pass_plus(ws, 'chattage', 1); end if;
      end if;
      dexp := dexp + v;
    end loop;

    -- ✅ Tagesaufgaben: alle geschafft → Tagesbonus (Tageswort zählt nur an Tagen mit Rätsel)
    alle := jsonb_array_length(s.tagesaufgaben) > 0;
    for a in select * from jsonb_array_elements(s.tagesaufgaben) loop
      k := a ->> 'key';
      if k = 'tageswort' and (not raetsel_an or not (d = any(rtage))) then continue; end if;
      if not (tw ? k or (k = 'tageswort' and tw ? 'tageswort_geloest')) then alle := false; end if;
    end loop;
    if alle then
      dexp := dexp + s.tagesbonus; q := public.pass_plus(q, 'tagesbonus', s.tagesbonus);
      zaehler := public.pass_plus(zaehler, 'tagesaufgaben', 1); ws := public.pass_plus(ws, 'tagesaufgaben', 1);
    end if;

    -- ✨ Doppelte EXP an Showtagen
    if d = any(doppel) and dexp > 0 then q := public.pass_plus(q, 'doppel', dexp); dexp := dexp * 2; end if;
    gesamt := gesamt + dexp;
    wochen := jsonb_set(wochen, array[wk::text], ws);

    if p_mit_details and d = heute then
      for a in select * from jsonb_array_elements(s.tagesaufgaben) loop
        k := a ->> 'key';
        heute_auf := heute_auf || jsonb_build_object('key', k, 'titel', a->>'titel', 'symbol', a->>'symbol',
          'entfaellt', k = 'tageswort' and (not raetsel_an or not (d = any(rtage))),
          'erledigt', tw ? k or (k = 'tageswort' and tw ? 'tageswort_geloest'));
      end loop;
    end if;
    d := d + 1;
  end loop;

  -- 🗓️ Wochenaufgaben (Kurzwochen am Saisonrand: Tagesziele passen sich an)
  for k in select jsonb_object_keys(wochen) loop
    ws := wochen -> k;
    for a in select * from jsonb_array_elements(s.wochenaufgaben) loop
      ziel := greatest(1, coalesce((a->>'ziel')::int, 1));
      if (a->>'key') in ('besuchstage','chattage','tagesaufgaben') then
        ziel := least(ziel, least(s.bis, date_trunc('week', k::date)::date + 6) - k::date + 1);
      end if;
      stand := coalesce((ws ->> (a->>'key'))::int, 0);
      if stand >= ziel then
        v := coalesce((a->>'exp')::int, 0);
        gesamt := gesamt + v; q := public.pass_plus(q, 'woche', v); zaehler := public.pass_plus(zaehler, 'wochenaufgaben', 1);
      end if;
      if p_mit_details and k::date = greatest(date_trunc('week', heute)::date, s.von) then
        woche_auf := woche_auf || jsonb_build_object('key', a->>'key', 'titel', a->>'titel', 'symbol', a->>'symbol',
                       'ziel', ziel, 'stand', least(stand, ziel), 'exp', (a->>'exp')::int, 'erledigt', stand >= ziel);
      end if;
    end loop;
  end loop;
  if p_mit_details and jsonb_array_length(woche_auf) = 0 and heute between s.von and s.bis then
    for a in select * from jsonb_array_elements(s.wochenaufgaben) loop
      woche_auf := woche_auf || jsonb_build_object('key', a->>'key', 'titel', a->>'titel', 'symbol', a->>'symbol',
                     'ziel', (a->>'ziel')::int, 'stand', 0, 'exp', (a->>'exp')::int, 'erledigt', false);
    end loop;
  end if;

  if not p_mit_details then return jsonb_build_object('exp', gesamt); end if;
  return jsonb_build_object(
    'exp', gesamt,
    'level', public.pass_level(gesamt, s.exp_basis, s.exp_schritt, s.level_max),
    'quellen', q, 'zaehler', zaehler,
    'serie', jsonb_build_object('aktuell', serie, 'rekord', rekord,
               'heute_dabei', (akt -> heute::text) ? 'besuch',
               'joker_frei', greatest(0, e_joker - coalesce((select count(*) from unnest(joker_wochen) j where j = date_trunc('week', heute)::date), 0)),
               'joker_tage', to_jsonb(joker_tage)),
    'heute', jsonb_build_object('aufgaben', heute_auf, 'bonus', s.tagesbonus, 'doppel', heute = any(doppel)),
    'woche', jsonb_build_object('aufgaben', woche_auf, 'ende', date_trunc('week', heute)::date + 6),
    'naechster_doppel', (select min(x) from unnest(doppel) x where x >= heute and x <= s.bis));
end $$;
revoke all on function public.pass_rechnen(uuid, public.pass_saisons, boolean) from public, anon, authenticated;

-- Aktuelle Saison (läuft, oder bis zu „abholen_tage“ nach dem Ende noch zum Abholen offen)
create or replace function public.pass_aktuelle_saison() returns public.pass_saisons
language sql stable security definer set search_path = public as $$
  select * from public.pass_saisons
   where aktiv and von <= public.sammel_heute() and bis + abholen_tage >= public.sammel_heute()
   order by von desc limit 1;
$$;

-- ---------- 7) Dauerhaftes Fanpass-Level: alle EXP seit Beitritt ----------
-- Vor der ersten Saison zählen die Tages-EXP (ohne Wochenaufgaben/Doppel-EXP), danach jede Saison komplett.
create or replace function public.fanpass_exp(p_user uuid) returns int
language plpgsql stable security definer set search_path = public as $$
declare s public.pass_saisons; erste public.pass_saisons; summe int := 0; beitritt date;
begin
  select * into erste from public.pass_saisons where aktiv order by von limit 1;
  if not found then return 0; end if;
  select (created_at at time zone 'Europe/Berlin')::date into beitritt from public.profiles where id = p_user;
  if beitritt is not null and beitritt < erste.von then
    s := erste; s.von := beitritt; s.bis := erste.von - 1; s.wochenaufgaben := '[]'; s.doppel_tage := '{}'; s.doppel_hfsc := false;
    summe := summe + (public.pass_rechnen(p_user, s, false) ->> 'exp')::int;
  end if;
  for s in select * from public.pass_saisons where aktiv and von <= public.sammel_heute() order by von loop
    summe := summe + (public.pass_rechnen(p_user, s, false) ->> 'exp')::int;
  end loop;
  return summe;
end $$;
revoke all on function public.fanpass_exp(uuid) from public, anon, authenticated;

-- ---------- 8) Für die Seite: mein Pass ----------
create or replace function public.mein_pass() returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare uid uuid := auth.uid(); admin boolean := public.is_admin(); s public.pass_saisons; r jsonb; lvl int; vorschau boolean := false;
begin
  if uid is null then return jsonb_build_object('angemeldet', false); end if;
  s := public.pass_aktuelle_saison();
  if s.id is null and admin then   -- Admin-Vorschau vor dem Start
    select * into s from public.pass_saisons where aktiv and von > public.sammel_heute() order by von limit 1;
    vorschau := s.id is not null;
  end if;
  if s.id is null then
    return jsonb_build_object('angemeldet', true, 'saison', null,
      'fanpass', public.fanpass_level(public.fanpass_exp(uid)));
  end if;
  r := public.pass_rechnen(uid, s, true);
  lvl := (r -> 'level' ->> 'level')::int;
  return r || jsonb_build_object(
    'angemeldet', true, 'admin', admin, 'vorschau', vorschau, 'jetzt', now(),
    'saison', jsonb_build_object('id', s.id, 'code', s.code, 'name', s.name, 'untertitel', s.untertitel, 'farbe', s.farbe,
                'von', s.von, 'bis', s.bis, 'level_max', s.level_max, 'basis', s.exp_basis, 'schritt', s.exp_schritt,
                'abholen_bis', s.bis + s.abholen_tage, 'beendet', public.sammel_heute() > s.bis),
    'werte', s.exp || jsonb_build_object('tagesbonus', s.tagesbonus),
    'belohnungen', coalesce((select jsonb_agg(jsonb_build_object('level', b.level, 'nr', b.nr, 'art', b.art, 'menge', b.menge,
                      'code', b.code, 'titel', b.titel, 'beschreibung', b.beschreibung, 'symbol', b.symbol,
                      'bild', case when b.art = 'karte' then (select bild_url from public.sammelkarten where code = b.code) end,
                      'erreicht', b.level <= lvl, 'abgeholt', a.user_id is not null) order by b.level, b.nr)
                    from public.pass_belohnungen b
                    left join public.pass_abholungen a on a.user_id = uid and a.saison_id = b.saison_id and a.level = b.level and a.nr = b.nr
                   where b.saison_id = s.id), '[]'),
    'auswahl', (select jsonb_build_object('titel', pass_titel, 'rahmen', pass_rahmen) from public.profiles where id = uid),
    'fanpass', public.fanpass_level(public.fanpass_exp(uid)));
end $$;
grant execute on function public.mein_pass() to authenticated;

-- ---------- 9) Belohnungen abholen ----------
create or replace function public.pass_abholen(p_level int default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); s public.pass_saisons; lvl int; b record; neu jsonb := '[]';
begin
  if uid is null then raise exception 'Bitte melde dich an.'; end if;
  s := public.pass_aktuelle_saison();
  if s.id is null then raise exception 'Gerade läuft keine Fanwelt-Pass-Saison.'; end if;
  lvl := (public.pass_level((public.pass_rechnen(uid, s, false) ->> 'exp')::int, s.exp_basis, s.exp_schritt, s.level_max) ->> 'level')::int;
  for b in select * from public.pass_belohnungen
            where saison_id = s.id and level <= lvl and (p_level is null or level = p_level)
              and not exists (select 1 from public.pass_abholungen a where a.user_id = uid and a.saison_id = s.id and a.level = pass_belohnungen.level and a.nr = pass_belohnungen.nr)
            order by level, nr loop
    insert into public.pass_abholungen (user_id, saison_id, level, nr) values (uid, s.id, b.level, b.nr) on conflict do nothing;
    if not found then continue; end if;
    if b.art = 'sternenstaub' then
      perform public.sternenstaub_buchen(uid, b.menge, 'Fanwelt-Pass „' || s.name || '“ – Level ' || b.level, 'pass', 'pass:' || s.code || ':' || b.level || ':' || b.nr);
    elsif b.art = 'karte' then
      insert into public.sammel_freischaltungen (user_id, karte_id, punkte, manuell, gesehen)
      select uid, k.id, k.punkte, true, false from public.sammelkarten k where k.code = b.code
      on conflict do nothing;
    end if;
    neu := neu || jsonb_build_object('level', b.level, 'nr', b.nr, 'art', b.art, 'menge', b.menge, 'titel', b.titel, 'symbol', b.symbol);
  end loop;
  return neu;
end $$;
grant execute on function public.pass_abholen(int) to authenticated;

-- ---------- 10) Titel / Rahmen wählen (nur Abgeholtes; null = keiner) ----------
create or replace function public.pass_auswahl(p_art text, p_code text) returns void
language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid();
begin
  if uid is null then raise exception 'Bitte melde dich an.'; end if;
  if p_art not in ('titel','rahmen') then raise exception 'Unbekannte Auswahl.'; end if;
  if p_code is not null and not exists (
       select 1 from public.pass_abholungen a join public.pass_belohnungen b
         on b.saison_id = a.saison_id and b.level = a.level and b.nr = a.nr
        where a.user_id = uid and b.art = p_art and b.code = p_code) then
    raise exception 'Das hast du noch nicht freigeschaltet.';
  end if;
  if p_art = 'titel' then update public.profiles set pass_titel = p_code where id = uid;
  else update public.profiles set pass_rahmen = p_code where id = uid; end if;
end $$;
grant execute on function public.pass_auswahl(text, text) to authenticated;

-- ---------- 11) Admin: Übersicht aller Mitglieder ----------
create or replace function public.pass_admin_uebersicht() returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare s public.pass_saisons; r jsonb := '[]'; p record; x jsonb;
begin
  if not public.is_admin() then raise exception 'Nur für Admins.'; end if;
  s := public.pass_aktuelle_saison();
  if s.id is null then select * into s from public.pass_saisons where aktiv order by von limit 1; end if;
  if s.id is null then return '[]'; end if;
  for p in select id, username from public.profiles where username is not null loop
    x := public.pass_rechnen(p.id, s, true);
    r := r || jsonb_build_object('id', p.id, 'name', p.username, 'exp', x->'exp', 'level', x->'level'->'level',
           'serie', x->'serie'->'aktuell', 'rekord', x->'serie'->'rekord',
           'abgeholt', (select count(*) from public.pass_abholungen a where a.user_id = p.id and a.saison_id = s.id));
  end loop;
  return jsonb_build_object('saison', s.name, 'mitglieder',
    (select coalesce(jsonb_agg(e order by (e->>'exp')::int desc), '[]') from jsonb_array_elements(r) e));
end $$;
grant execute on function public.pass_admin_uebersicht() to authenticated;

-- ---------- 12) Saison 1: „Winterzauber“ ----------
insert into public.pass_saisons (code, name, untertitel, farbe, von, bis, exp, tagesaufgaben, tagesbonus, wochenaufgaben)
values ('winterzauber-2027', 'Winterzauber', 'Saison 1 · 1. Januar – 28. Februar 2027', 'winter', '2027-01-01', '2027-02-28',
  '{"besuch":10,"serie_pro_tag":2,"serie_max":20,"joker_pro_woche":1,
    "tageswort":15,"tageswort_geloest":10,"chat":5,"chat_max":4,"hfsc":30,"voting":30,
    "karte":20,"karte_max":5,"event":100,"gaestebuch":10,"gaestebuch_max":1,"erlebnis":30,"lesen":5,"lesen_max":2}',
  '[{"key":"besuch","titel":"Schau in der Fanwelt vorbei","symbol":"👋"},
    {"key":"tageswort","titel":"Spiel das Tageswort","symbol":"🧩"},
    {"key":"chat","titel":"Schreib etwas im Fan-Chat","symbol":"💬"}]',
  20,
  '[{"key":"besuchstage","ziel":5,"exp":50,"titel":"Besuch die Fanwelt an 5 Tagen","symbol":"📅"},
    {"key":"tageswort_geloest","ziel":3,"exp":40,"titel":"Löse 3 Tageswörter","symbol":"🧩"},
    {"key":"chattage","ziel":3,"exp":30,"titel":"Schreib an 3 Tagen im Fan-Chat","symbol":"💬"},
    {"key":"tagesaufgaben","ziel":3,"exp":30,"titel":"Schaff 3-mal alle Tagesaufgaben","symbol":"✅"}]')
on conflict (code) do nothing;

-- Belohnungen (nur anlegen, was noch fehlt – Änderungen im Admin bleiben erhalten)
insert into public.pass_belohnungen (saison_id, level, nr, art, menge, code, titel, beschreibung, symbol)
select s.id, x.level, x.nr, x.art, x.menge, x.code, x.titel, x.beschreibung, x.symbol
  from public.pass_saisons s,
  (values
   (1,1,'sternenstaub',10,null,'10 Sternenstaub','Dein erster Schritt in den Winterzauber.','✨'),
   (2,1,'sternenstaub',15,null,'15 Sternenstaub',null,'✨'),
   (3,1,'titel',null,'schneeflocke','Titel „Schneeflocke“','Zeig ihn in deinem Fanpass.','❄️'),
   (4,1,'sternenstaub',20,null,'20 Sternenstaub',null,'✨'),
   (5,1,'rahmen',null,'eiskristall','Rahmen „Eiskristall“','Ein frostiger Rahmen für deinen Fanpass.','🖼️'),
   (6,1,'karte',null,'pass-winterzauber-1','Sammelkarte „Erster Schnee“','Die erste Karte der Winterzauber-Reihe.','🃏'),
   (7,1,'sternenstaub',25,null,'25 Sternenstaub',null,'✨'),
   (8,1,'titel',null,'frostfunke','Titel „Frostfunke“',null,'❄️'),
   (9,1,'sternenstaub',25,null,'25 Sternenstaub',null,'✨'),
   (10,1,'karte',null,'pass-winterzauber-2','Sammelkarte „Eisblumen“','Die zweite Karte der Winterzauber-Reihe.','🃏'),
   (11,1,'sternenstaub',30,null,'30 Sternenstaub',null,'✨'),
   (12,1,'rahmen',null,'polarlicht','Rahmen „Polarlicht“',null,'🖼️'),
   (13,1,'sternenstaub',30,null,'30 Sternenstaub',null,'✨'),
   (14,1,'titel',null,'wintermelodie','Titel „Wintermelodie“',null,'❄️'),
   (15,1,'karte',null,'pass-winterzauber-3','Sammelkarte „Polarlicht“','Halbzeit! Die dritte Karte der Winterzauber-Reihe.','🃏'),
   (16,1,'sternenstaub',35,null,'35 Sternenstaub',null,'✨'),
   (17,1,'titel',null,'sternenglanz','Titel „Sternenglanz“',null,'❄️'),
   (18,1,'sternenstaub',40,null,'40 Sternenstaub',null,'✨'),
   (19,1,'rahmen',null,'mitternachtsblau','Rahmen „Mitternachtsblau“',null,'🖼️'),
   (20,1,'karte',null,'pass-winterzauber-4','Sammelkarte „Sternennacht“','Die vierte Karte der Winterzauber-Reihe.','🃏'),
   (21,1,'sternenstaub',45,null,'45 Sternenstaub',null,'✨'),
   (22,1,'titel',null,'winterherz','Titel „Winterherz“',null,'❄️'),
   (23,1,'sternenstaub',50,null,'50 Sternenstaub',null,'✨'),
   (24,1,'rahmen',null,'silberfrost','Rahmen „Silberfrost“',null,'🖼️'),
   (25,1,'karte',null,'pass-winterzauber-5','Sammelkarte „Winterglanz“','Die fünfte Karte der Winterzauber-Reihe.','🃏'),
   (26,1,'sternenstaub',60,null,'60 Sternenstaub',null,'✨'),
   (27,1,'titel',null,'polarstern','Titel „Polarstern“',null,'❄️'),
   (28,1,'sternenstaub',75,null,'75 Sternenstaub',null,'✨'),
   (29,1,'rahmen',null,'goldener-winter','Rahmen „Goldener Winter“',null,'🖼️'),
   (30,1,'karte',null,'pass-winterzauber-legende','Legendäre Karte „Winterzauber“','Nur wer Level 30 erreicht, bekommt diese Karte.','👑'),
   (30,2,'urkunde',null,'winterzauber-2027','Saisonurkunde','Deine persönliche Urkunde zum Herunterladen und Drucken.','📜'),
   (30,3,'titel',null,'winterzauber-legende','Titel „Winterzauber-Legende“',null,'👑'),
   (30,4,'sternenstaub',100,null,'100 Sternenstaub',null,'✨')
  ) as x(level, nr, art, menge, code, titel, beschreibung, symbol)
 where s.code = 'winterzauber-2027'
on conflict (saison_id, level, nr) do nothing;

-- ---------- 13) Sammelkarten: Pass-Reihe + „Wintereinzug“ (erst um Mitternacht sichtbar) ----------
insert into public.sammel_kategorien (name, icon, farbe, reihenfolge, aktiv)
select 'Fanwelt-Pass', '❄️', (select farbe from public.sammel_kategorien where name = 'Feiertags-Edition' limit 1), 108, true
 where not exists (select 1 from public.sammel_kategorien where name = 'Fanwelt-Pass');

insert into public.sammelkarten (code, titel, untertitel, beschreibung, kategorie_id, bedingung, bedingung_wert, punkte, seltenheit,
                                 bild_url, gueltig_von, gueltig_bis, aktiv, bonus, reihenfolge)
select x.code, x.titel, x.untertitel, x.beschreibung, c.id, x.bedingung, 1, x.punkte, x.seltenheit,
       'img/karten/' || x.code || '.svg', '2027-01-01', x.bis::date, false, true, x.rf
  from (values
   ('wintereinzug-2027','Wintereinzug','Winter 2027','Willkommen im neuen Jahr! Diese limitierte Karte bekommen alle Mitglieder – und alle, die bis zum 31. Januar 2027 dazukommen.','Exklusive Sondereditionen','registriert',25,'Selten','2027-01-31',595),
   ('pass-winterzauber-1','Erster Schnee','Fanwelt-Pass · Winterzauber','Belohnung im Fanwelt-Pass „Winterzauber“ – Level 6.','Fanwelt-Pass','manuell',30,'Selten','2027-03-14',1201),
   ('pass-winterzauber-2','Eisblumen','Fanwelt-Pass · Winterzauber','Belohnung im Fanwelt-Pass „Winterzauber“ – Level 10.','Fanwelt-Pass','manuell',40,'Selten','2027-03-14',1202),
   ('pass-winterzauber-3','Polarlicht','Fanwelt-Pass · Winterzauber','Belohnung im Fanwelt-Pass „Winterzauber“ – Level 15.','Fanwelt-Pass','manuell',50,'Episch','2027-03-14',1203),
   ('pass-winterzauber-4','Sternennacht','Fanwelt-Pass · Winterzauber','Belohnung im Fanwelt-Pass „Winterzauber“ – Level 20.','Fanwelt-Pass','manuell',60,'Episch','2027-03-14',1204),
   ('pass-winterzauber-5','Winterglanz','Fanwelt-Pass · Winterzauber','Belohnung im Fanwelt-Pass „Winterzauber“ – Level 25.','Fanwelt-Pass','manuell',75,'Episch','2027-03-14',1205),
   ('pass-winterzauber-legende','Winterzauber','Legendär · Saison 1','Nur wer im Fanwelt-Pass „Winterzauber“ Level 30 erreicht, bekommt diese Karte.','Fanwelt-Pass','manuell',150,'Legendär','2027-03-14',1206)
  ) as x(code, titel, untertitel, beschreibung, kategorie, bedingung, punkte, seltenheit, bis, rf)
  join public.sammel_kategorien c on c.name = x.kategorie
 where not exists (select 1 from public.sammelkarten k where k.code = x.code);

-- Um Mitternacht (31.12. 23:00 UTC = 1.1. 0:00 Uhr): Karten sichtbar machen + „Wintereinzug“ an alle Mitglieder
create or replace function public.pass_start_winterzauber() returns int
language plpgsql security definer set search_path = public as $$
declare n int;
begin
  if now() < timestamptz '2027-01-01 00:00:00+01' then return 0; end if;
  update public.sammelkarten set aktiv = true where code in ('wintereinzug-2027','pass-winterzauber-1','pass-winterzauber-2',
    'pass-winterzauber-3','pass-winterzauber-4','pass-winterzauber-5','pass-winterzauber-legende');
  insert into public.sammel_freischaltungen (user_id, karte_id, punkte, gesehen)
  select p.id, k.id, k.punkte, false from public.profiles p, public.sammelkarten k where k.code = 'wintereinzug-2027'
  on conflict do nothing;
  get diagnostics n = row_count;
  -- 🧩 WIR RÄTSELN gleichzeitig für alle freischalten
  update public.raetsel_einstellungen set aktiv = true, geaendert_am = now() where id = 1 and not aktiv;
  return n;
end $$;
revoke all on function public.pass_start_winterzauber() from public, anon, authenticated;

create extension if not exists pg_cron with schema pg_catalog;
select cron.unschedule(jobid) from cron.job where jobname = 'pass-start-winterzauber';
select cron.schedule('pass-start-winterzauber', '0 23 31 12 *', $job$
  select public.pass_start_winterzauber();
  select cron.unschedule('pass-start-winterzauber');
$job$);

notify pgrst, 'reload schema';

-- Kontrolle
select s.name as saison, s.von, s.bis, (select count(*) from public.pass_belohnungen b where b.saison_id = s.id) as belohnungen,
       (select count(*) from public.sammelkarten where code like 'pass-winterzauber%' or code = 'wintereinzug-2027') as neue_karten,
       (select schedule from cron.job where jobname = 'pass-start-winterzauber') as start_utc
  from public.pass_saisons s where s.code = 'winterzauber-2027';
