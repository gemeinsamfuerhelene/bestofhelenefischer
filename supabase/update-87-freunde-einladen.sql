-- =====================================================================
--  UPDATE 87: Freunde einladen 💌 + Sammelkarten-Reihe „Gemeinsam WIR“
--
--  So funktioniert es:
--  • Jedes Mitglied hat einen persönlichen Einladungslink (Profil → „Freunde einladen“).
--  • Wer sich über den Link registriert, ist „eingeladen“ – die Einladung zählt aber erst,
--    wenn die neue Person wirklich dabei ist:
--      – E-Mail bestätigt, seit mind. 3 Tagen Mitglied, an mind. 3 verschiedenen Tagen da
--      – und mind. 3 von 6 Aktivitäten erledigt (Fanpass, Top-Liste, 3 News gelesen,
--        3 Chat-Nachrichten, Profil ausgefüllt, Lieblingssongs gewählt)
--  • Schutz vor Mehrfach-Accounts: Wir merken uns pro Mitglied verschlüsselte Fingerabdrücke
--    der Internetverbindung (nur ein Hash, NIE die IP-Adresse selbst; nach 90 Tagen gelöscht).
--    Gleiche Verbindung wie der Einladende oder wie ein anderer Eingeladener desselben Mitglieds
--    → die Einladung landet zur Prüfung beim Admin statt automatisch zu zählen.
--  • Karten gibt es nur für bestätigte Einladungen.
--
--  Darf mehrfach ausgeführt werden.
-- =====================================================================

-- 1) Geheimer Schlüssel für die Fingerabdrücke (niemand kann ihn lesen – keine Policies)
create table if not exists public.einladung_geheim (id int primary key default 1 check (id = 1), salz text not null);
alter table public.einladung_geheim enable row level security;
insert into public.einladung_geheim (salz) select encode(gen_random_bytes(24), 'hex')
 where not exists (select 1 from public.einladung_geheim);
revoke all on public.einladung_geheim from anon, authenticated;

-- 2) Persönlicher Einladungscode
alter table public.profiles add column if not exists einladecode text;
create unique index if not exists profiles_einladecode_key on public.profiles (einladecode) where einladecode is not null;

-- 3) Einladungen
create table if not exists public.einladungen (
  id              bigint generated always as identity primary key,
  einlader_id     uuid not null references public.profiles(id) on delete cascade,
  eingeladener_id uuid unique references public.profiles(id) on delete set null,
  status          text not null default 'wartet' check (status in ('wartet', 'pruefung', 'bestaetigt', 'abgelehnt')),
  grund           text,
  created_at      timestamptz not null default now(),
  bestaetigt_am   timestamptz
);
create index if not exists einladungen_einlader on public.einladungen (einlader_id);
alter table public.einladungen enable row level security;
drop policy if exists "einladungen lesen" on public.einladungen;
create policy "einladungen lesen" on public.einladungen for select using (auth.uid() in (einlader_id, eingeladener_id) or public.is_admin());

-- 4) Verbindungs-Fingerabdrücke (bewusst ohne Fremdschlüssel: bleiben 90 Tage auch nach Kontolöschung –
--    sonst könnte man Konto löschen, neu anlegen und erneut kassieren)
create table if not exists public.einladung_netze (
  user_id  uuid not null,
  netz     text not null,
  zuletzt  timestamptz not null default now(),
  primary key (user_id, netz)
);
alter table public.einladung_netze enable row level security;   -- keine Policies: nur die Funktionen unten

-- Fingerabdruck der aktuellen Verbindung (IPv6 nur die ersten 4 Blöcke = ein Anschluss)
create or replace function public.einladung_netz() returns text
language plpgsql stable security definer set search_path = public, extensions as $$
declare
  h json; ip text;
begin
  begin h := current_setting('request.headers', true)::json; exception when others then return null; end;
  if h is null then return null; end if;
  ip := coalesce(nullif(h ->> 'cf-connecting-ip', ''), nullif(btrim(split_part(h ->> 'x-forwarded-for', ',', 1)), ''), nullif(h ->> 'x-real-ip', ''));
  if ip is null then return null; end if;
  if position(':' in ip) > 0 then ip := array_to_string((string_to_array(ip, ':'))[1:4], ':'); end if;
  return encode(sha256(convert_to(ip || (select salz from public.einladung_geheim), 'UTF8')), 'hex');
end; $$;
revoke execute on function public.einladung_netz() from public, anon, authenticated;

-- 5) Beim Anlegen eines neuen Profils: Einladungscode aus der Registrierung übernehmen
create or replace function public.einladung_bei_registrierung() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  code text; einlader uuid;
begin
  select upper(btrim(raw_user_meta_data ->> 'einladung')) into code from auth.users where id = new.id;
  if code is null or code = '' then return new; end if;
  select id into einlader from public.profiles where einladecode = code and id <> new.id;
  if einlader is not null then
    insert into public.einladungen (einlader_id, eingeladener_id) values (einlader, new.id) on conflict do nothing;
  end if;
  return new;
exception when others then return new;   -- die Registrierung darf daran nie scheitern
end; $$;
drop trigger if exists einladung_bei_registrierung on public.profiles;
create trigger einladung_bei_registrierung after insert on public.profiles
  for each row execute function public.einladung_bei_registrierung();

-- 7) Eine wartende Einladung prüfen (bestätigen oder zur Admin-Prüfung geben)
create or replace function public.einladung_pruefen(p_id bigint) returns void
language plpgsql security definer set search_path = public as $$
declare
  e public.einladungen%rowtype;
begin
  select * into e from public.einladungen where id = p_id and status = 'wartet' for update;
  if not found or e.eingeladener_id is null then return; end if;
  if not (public.einladung_fortschritt(e.eingeladener_id) ->> 'fertig')::boolean then return; end if;

  if not exists (select 1 from public.einladung_netze where user_id = e.eingeladener_id) then
    update public.einladungen set status = 'pruefung', grund = 'Keine Verbindungsdaten vorhanden' where id = e.id;
  elsif exists (select 1 from public.einladung_netze a join public.einladung_netze b on a.netz = b.netz
                 where a.user_id = e.eingeladener_id and b.user_id = e.einlader_id) then
    update public.einladungen set status = 'pruefung', grund = 'Gleiche Internetverbindung wie das einladende Mitglied' where id = e.id;
  elsif exists (select 1 from public.einladung_netze a join public.einladung_netze b on a.netz = b.netz
                 where a.user_id = e.eingeladener_id and b.user_id <> e.eingeladener_id
                   and b.user_id in (select eingeladener_id from public.einladungen x
                                      where x.einlader_id = e.einlader_id and x.id <> e.id and x.eingeladener_id is not null
                                     union
                                     select user_id from public.einladung_netze n   -- auch gelöschte Konten (bleiben 90 Tage)
                                      where not exists (select 1 from public.profiles p where p.id = n.user_id))) then
    update public.einladungen set status = 'pruefung', grund = 'Gleiche Internetverbindung wie ein anderes (evtl. gelöschtes) eingeladenes Konto' where id = e.id;
  else
    update public.einladungen set status = 'bestaetigt', bestaetigt_am = now(), grund = null where id = e.id;
  end if;
end; $$;
revoke execute on function public.einladung_pruefen(bigint) from public, anon, authenticated;

-- 8) Bei jedem Seitenaufruf (vor dem Sammelalbum-Check): Verbindung merken + offene Einladungen prüfen
create or replace function public.einladung_tick() returns void
language plpgsql security definer set search_path = public as $$
declare
  uid uuid := auth.uid(); n text := public.einladung_netz(); r record;
begin
  if uid is null then return; end if;
  -- Datensparsam: nur wer seinen Einladungsbereich geöffnet hat oder selbst eingeladen wurde
  if n is not null and (exists (select 1 from public.profiles where id = uid and einladecode is not null)
                        or exists (select 1 from public.einladungen where eingeladener_id = uid)) then
    insert into public.einladung_netze (user_id, netz) values (uid, n)
      on conflict (user_id, netz) do update set zuletzt = now();
  end if;
  delete from public.einladung_netze where zuletzt < now() - interval '90 days';
  for r in select id from public.einladungen where status = 'wartet' and (eingeladener_id = uid or einlader_id = uid) loop
    perform public.einladung_pruefen(r.id);
  end loop;
end; $$;
grant execute on function public.einladung_tick() to authenticated;

-- 9) Mein Einladungsbereich (Code wird beim ersten Aufruf erzeugt)
create or replace function public.meine_einladungen() returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare
  uid uuid := auth.uid(); code text; zeichen text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; ich jsonb;
begin
  if uid is null then raise exception 'Bitte melde dich an.'; end if;
  select einladecode into code from public.profiles where id = uid;
  while code is null loop
    code := 'WIR' || (select string_agg(substr(zeichen, 1 + get_byte(gen_random_bytes(1), 0) % 32, 1), '') from generate_series(1, 5));
    begin
      update public.profiles set einladecode = code where id = uid;
    exception when unique_violation then code := null;
    end;
  end loop;
  perform public.einladung_tick();   -- Verbindung gleich ab dem ersten Öffnen merken
  -- Wurde ich selbst eingeladen? Dann zeige ich meinen eigenen Fortschritt
  select jsonb_build_object('von', p.username, 'status', e.status,
           'fortschritt', case when e.status = 'wartet' then public.einladung_fortschritt(uid) end)
    into ich from public.einladungen e join public.profiles p on p.id = e.einlader_id where e.eingeladener_id = uid;
  return jsonb_build_object(
    'code', code,
    'bestaetigt', (select count(*) from public.einladungen where einlader_id = uid and status = 'bestaetigt' and eingeladener_id is not null),
    'ich', ich,
    'liste', coalesce((select jsonb_agg(jsonb_build_object(
               'name', coalesce(p.username, 'Neues Mitglied'), 'nummer', p.mitgliedsnummer, 'seit', e.created_at,
               'status', e.status,
               'erledigt', case when e.status = 'wartet' then (public.einladung_fortschritt(e.eingeladener_id) ->> 'erledigt')::int end,
               'fortschritt', case when e.status = 'wartet' then public.einladung_fortschritt(e.eingeladener_id) end)
               order by e.created_at desc)
             from public.einladungen e join public.profiles p on p.id = e.eingeladener_id
            where e.einlader_id = uid), '[]'::jsonb));
end; $$;
grant execute on function public.meine_einladungen() to authenticated;

-- 10) Wer lädt mich ein? (für die Login-Seite, auch für Gäste)
create or replace function public.einladung_von(p_code text) returns text
language sql stable security definer set search_path = public as $$
  select coalesce(username, 'Ein Mitglied') from public.profiles where einladecode = upper(btrim(p_code)) limit 1;
$$;
grant execute on function public.einladung_von(text) to anon, authenticated;

-- 11) Admin: Übersicht + Prüffälle entscheiden
create or replace function public.einladungen_admin() returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Nur für Admins'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object(
      'id', e.id, 'status', e.status, 'grund', e.grund, 'seit', e.created_at, 'bestaetigt_am', e.bestaetigt_am,
      'von', a.username, 'von_nr', a.mitgliedsnummer,
      'neu', coalesce(b.username, '(Konto gelöscht)'), 'neu_nr', b.mitgliedsnummer,
      'erledigt', case when e.status = 'wartet' and e.eingeladener_id is not null then (public.einladung_fortschritt(e.eingeladener_id) ->> 'erledigt')::int end)
      order by (e.status = 'pruefung') desc, e.created_at desc)
    from public.einladungen e join public.profiles a on a.id = e.einlader_id left join public.profiles b on b.id = e.eingeladener_id), '[]'::jsonb);
end; $$;
grant execute on function public.einladungen_admin() to authenticated;

create or replace function public.einladung_entscheiden(p_id bigint, p_ok boolean) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Nur für Admins'; end if;
  update public.einladungen
     set status = case when p_ok then 'bestaetigt' else 'abgelehnt' end,
         bestaetigt_am = case when p_ok then now() end,
         grund = case when p_ok then null else coalesce(grund, 'Vom Admin abgelehnt') end
   where id = p_id;
end; $$;
grant execute on function public.einladung_entscheiden(bigint, boolean) to authenticated;

-- 12) Sammelkarten: neue Bedingungen „eingeladen“ (bestätigte Einladungen) und „eingeladen_worden“
do $$ begin
  if not exists (select 1 from pg_proc where proname = 'sammel_fortschritt_basis') then
    alter function public.sammel_fortschritt(uuid) rename to sammel_fortschritt_basis;
  end if;
end $$;
create or replace function public.sammel_fortschritt(p_user uuid) returns jsonb
language sql stable security definer set search_path = public as $$
  select public.sammel_fortschritt_basis(p_user) || jsonb_build_object(
    'eingeladen', (select count(*) from public.einladungen where einlader_id = p_user and status = 'bestaetigt' and eingeladener_id is not null),
    'eingeladen_worden', (select count(*) from public.einladungen where eingeladener_id = p_user and status = 'bestaetigt'));
$$;
-- 6) Was hat die eingeladene Person schon geschafft? (nutzt die Basis-Werte)
create or replace function public.einladung_fortschritt(p_user uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare
  f jsonb := public.sammel_fortschritt_basis(p_user);
  bestaetigt boolean := exists (select 1 from auth.users where id = p_user and email_confirmed_at is not null);
  akt jsonb;
begin
  akt := jsonb_build_array(
    jsonb_build_object('text', 'Fanpass erstellt',             'ok', coalesce((f->>'fanpass')::int, 0) >= 1),
    jsonb_build_object('text', 'Eine Top-Liste gespeichert',   'ok', coalesce((f->>'toplisten')::int, 0) >= 1),
    jsonb_build_object('text', '3 News gelesen',               'ok', coalesce((f->>'news')::int, 0) >= 3),
    jsonb_build_object('text', '3 Nachrichten im Fan-Chat',    'ok', coalesce((f->>'chat')::int, 0) >= 3),
    jsonb_build_object('text', 'Profil ausgefüllt',            'ok', coalesce((f->>'profil')::int, 0) >= 1),
    jsonb_build_object('text', 'Lieblingssongs gewählt',       'ok', coalesce((f->>'lieblingssongs')::int, 0) >= 1));
  return jsonb_build_object(
    'tage',        least(3, coalesce((f->>'mitglied_tage')::int, 0)),
    'besuchstage', least(3, coalesce((f->>'besuchstage')::int, 0)),
    'email',       bestaetigt,
    'aktivitaeten', akt,
    'erledigt',    (select count(*) from jsonb_array_elements(akt) a where (a->>'ok')::boolean),
    'fertig',      bestaetigt and coalesce((f->>'mitglied_tage')::int, 0) >= 3 and coalesce((f->>'besuchstage')::int, 0) >= 3
                   and (select count(*) from jsonb_array_elements(akt) a where (a->>'ok')::boolean) >= 3);
end; $$;
revoke execute on function public.einladung_fortschritt(uuid) from public, anon, authenticated;

alter table public.sammelkarten drop constraint if exists sammelkarten_bedingung;
alter table public.sammelkarten add constraint sammelkarten_bedingung check (bedingung in (
  'registriert','mitglied_tage','fanpass_nummer','besuchstage','besuch_serie','besuch_im_zeitraum','toplisten','voting',
  'erlebnisse','touren','chat','gaestebuch','profil','manuell','topliste_album','topliste_geteilt_album','lieblingssong_album',
  'voting_album','tour','quiz','edition_komplett','seiten','news','artikel','steckbriefe','fanpass','nachteule','fruehaufsteher',
  'wochenende','chattage','steckbrief_komplett','lieblingssongs','hof_platz','eingeladen','eingeladen_worden'));

-- 13) Kategorie + Kartenreihe „Gemeinsam WIR“
insert into public.sammel_kategorien (name, icon, reihenfolge, farbe)
select 'Gemeinsam WIR', '💌', 105, '#b5652a'
 where not exists (select 1 from public.sammel_kategorien where name = 'Gemeinsam WIR');

drop table if exists pg_temp.neue_karten;
create temporary table neue_karten as select * from (values
  ('einladung-angenommen', 'Willkommen im WIR',     'Über eine Einladung dazugekommen', 'Du bist über die Einladung eines Fans in die Fanwelt gekommen – und richtig angekommen. Schön, dass du ein Teil unseres WIR bist!', 'eingeladen_worden', 1, 40, 'Episch', 'Über eine Einladung registriert und aktiv geworden', 1),
  ('einladen-1',  'Zwei Herzen, ein WIR',  '1 Fan eingeladen',   'Du hast den ersten Fan in die Fanwelt geholt. Gemeinsam ist alles schöner!',                                 'eingeladen', 1,  60,   'Episch',   '1 eingeladener Fan, der aktiv dabei ist', 2),
  ('einladen-3',  'Unser kleiner Kreis',   '3 Fans eingeladen',  'Drei Fans sind dank dir dabei – aus einer Idee wird ein kleiner Freundeskreis.',                              'eingeladen', 3,  150,  'Legendär', '3 eingeladene Fans, die aktiv dabei sind', 3),
  ('einladen-5',  'Gemeinsam leuchten',    '5 Fans eingeladen',  'Fünf neue Lichter in der Fanwelt – und alle hast du angezündet.',                                             'eingeladen', 5,  250,  'Legendär', '5 eingeladene Fans, die aktiv dabei sind', 4),
  ('einladen-10', 'Stimme der Fanwelt',    '10 Fans eingeladen', 'Zehn Fans hast du begeistert. Wenn jemand für die Fanwelt spricht, dann du!',                                 'eingeladen', 10, 500,  'Legendär', '10 eingeladene Fans, die aktiv dabei sind', 5),
  ('einladen-20', 'Herz der Fanwelt',      '20 Fans eingeladen', 'Zwanzig Fans sind dank dir Teil unseres WIR. Ohne dich wäre die Fanwelt nicht dieselbe.',                    'eingeladen', 20, 1000, 'Legendär', '20 eingeladene Fans, die aktiv dabei sind', 6)
) as t(code, titel, untertitel, beschreibung, bedingung, wert, punkte, seltenheit, bedingung_text, nr);

update public.sammelkarten k set titel = n.titel, untertitel = n.untertitel, beschreibung = n.beschreibung, bedingung = n.bedingung,
       bedingung_wert = n.wert, punkte = n.punkte, seltenheit = n.seltenheit, bedingung_text = n.bedingung_text,
       bild_url = 'img/karten/' || n.code || '.svg', reihenfolge = 1050 + n.nr,
       kategorie_id = (select id from public.sammel_kategorien where name = 'Gemeinsam WIR')
  from neue_karten n where k.code = n.code;
insert into public.sammelkarten (code, titel, untertitel, beschreibung, kategorie_id, bedingung, bedingung_wert, punkte, seltenheit, bild_url, reihenfolge, bedingung_text)
select n.code, n.titel, n.untertitel, n.beschreibung, (select id from public.sammel_kategorien where name = 'Gemeinsam WIR'),
       n.bedingung, n.wert, n.punkte, n.seltenheit, 'img/karten/' || n.code || '.svg', 1050 + n.nr, n.bedingung_text
  from neue_karten n where not exists (select 1 from public.sammelkarten k where k.code = n.code);

notify pgrst, 'reload schema';
select code, titel, punkte from public.sammelkarten where code like 'einlad%' order by reihenfolge;
