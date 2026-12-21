-- =====================================================================
--  UPDATE 110: Sechs neue Sammelkarten-Reihen (45 Karten)
--   🎄 Feiertags-Edition 2026/27   🎤 Song Contest 2027   📅 Fanwelt-Kalender 2027
--   🏅 Sammler-Meilensteine        💌 Gemeinsam WIR (neue Karten)   🤫 Geheime Karten
--  Vorher die 45 neuen Bilder in img/karten/ hochladen.
--  Darf mehrfach ausgeführt werden.
-- =====================================================================

-- ---------- 1) Neue Bedingungen + geheime Karten ----------
alter table public.sammelkarten drop constraint if exists sammelkarten_bedingung;
alter table public.sammelkarten add constraint sammelkarten_bedingung check (bedingung in (
  'registriert','mitglied_tage','fanpass_nummer','besuchstage','besuch_serie','besuch_im_zeitraum',
  'toplisten','voting','erlebnisse','touren','chat','gaestebuch','profil','manuell',
  'topliste_album','topliste_geteilt_album','lieblingssong_album','voting_album','tour','quiz','edition_komplett',
  'seiten','news','artikel','steckbriefe','fanpass','nachteule','fruehaufsteher','wochenende','chattage',
  'steckbrief_komplett','lieblingssongs','hof_platz','eingeladen','eingeladen_worden','geburtstag',
  -- neu in update-110
  'karten','punkte_gesamt','erwaehnungen','geburtstagsgruss',
  'hfsc_region','hfsc_stimmen','hfsc_vorrunden','hfsc_halbfinale','hfsc_finale','hfsc_alle','hfsc_douze',
  'chat_zeitfenster','besuche_im_zeitraum','album_komplett'));

alter table public.sammelkarten add column if not exists geheim boolean not null default false;
-- Bonuskarten zählen nicht mit, wenn es ums „Album komplett“ geht (zeitlich begrenzt, Glück oder nur für wenige erreichbar)
alter table public.sammelkarten add column if not exists bonus boolean not null default false;

-- Geheime Karten: Titel und Bedingung erst sichtbar, wenn man sie hat (auch nicht über die Tabelle abrufbar)
drop policy if exists "Karten lesen" on public.sammelkarten;
create policy "Karten lesen" on public.sammelkarten for select to authenticated
  using ((aktiv and not geheim) or public.is_admin()
         or exists (select 1 from public.sammel_freischaltungen f where f.karte_id = sammelkarten.id and f.user_id = auth.uid()));

-- ---------- 2) Kategorien + Kalender-Edition ----------
insert into public.sammel_kategorien (name, icon, reihenfolge, farbe) values
  ('Feiertags-Edition',     '🎄', 106, '#1d6a3c'),
  ('Song Contest 2027',     '🎤', 107, '#8f1a24'),
  ('Fanwelt-Kalender 2027', '🗓️', 108, '#2f4aa8'),
  ('Sammler-Meilensteine',  '🏅', 109, '#b8862c'),
  ('Geheime Karten',        '🤫', 125, '#4b2a6b')
on conflict (name) do update set icon = excluded.icon;

insert into public.sammel_editionen (code, name, kurz, farbe, reihenfolge)
select 'kal27', 'Fanwelt-Kalender 2027', '2027', '#2f4aa8', 200
 where not exists (select 1 from public.sammel_editionen where code = 'kal27');

-- ---------- 3) Die Karten ----------
drop table if exists pg_temp.neue_karten;
create temporary table neue_karten (
  code text, titel text, untertitel text, beschreibung text, kat text, bedingung text, wert int, btext text,
  punkte int, seltenheit text, von date, bis date, geheim boolean default false, edition text, reihenfolge int);

insert into neue_karten values
-- 🎄 Feiertags-Edition (nur in diesem Zeitraum erhältlich)
('heiligabend-2026','Heiligabend','Feiertags-Edition 2026','Besuche die Fanwelt an Heiligabend.','Feiertags-Edition','besuch_im_zeitraum',1,null,25,'Selten','2026-12-24','2026-12-24',false,null,610),
('weihnachtsgruss-2026','Frohe Weihnachten','Feiertags-Edition 2026','Schreib an den Weihnachtstagen (24.–26. Dezember) einen Gruß in den Fan-Chat.','Feiertags-Edition','chat_zeitfenster',1,'00:00-23:59',15,'Gewöhnlich','2026-12-24','2026-12-26',false,null,620),
('mitgefiebert-2026','Mitgefiebert','Helene Fischer-Show 2026','Fiebere am 25. Dezember während der Helene Fischer-Show (ab 20 Uhr) im Fan-Chat mit.','Feiertags-Edition','chat_zeitfenster',1,'20:00-23:59',75,'Episch','2026-12-25','2026-12-25',false,null,630),
('zwischen-jahren-2026','Zwischen den Jahren','Feiertags-Edition 2026','Besuche die Fanwelt an 3 Tagen zwischen dem 27. und 30. Dezember.','Feiertags-Edition','besuche_im_zeitraum',3,null,30,'Selten','2026-12-27','2026-12-30',false,null,640),
('neujahr-2027','Prosit Neujahr','Feiertags-Edition 2026/27','Wünsch der Fanwelt an Neujahr (1. Januar) im Fan-Chat ein frohes neues Jahr.','Feiertags-Edition','chat_zeitfenster',1,'00:00-23:59',25,'Selten','2027-01-01','2027-01-01',false,null,650),
-- 🎤 Song Contest 2027
('hfsc-akkreditiert','Akkreditiert','Song Contest 2027','Wähle auf der Song-Contest-Seite dein Bundesland bzw. deine Region.','Song Contest 2027','hfsc_region',1,null,25,'Gewöhnlich',null,null,false,null,700),
('hfsc-erste-punkte','Erste Punkte','Song Contest 2027','Gib deinen ersten Stimmzettel im Song Contest ab.','Song Contest 2027','hfsc_stimmen',1,null,50,'Selten',null,null,false,null,710),
('hfsc-federsammler','Federsammler','Song Contest 2027','Stimme in 5 Vorrunden des Song Contests ab.','Song Contest 2027','hfsc_vorrunden',5,null,150,'Episch',null,null,false,null,720),
('hfsc-zehn-federn','Zehn Federn','Song Contest 2027','Stimme in allen 9 Vorrunden des Song Contests ab.','Song Contest 2027','hfsc_vorrunden',9,null,400,'Legendär',null,null,false,null,730),
('hfsc-halbfinale','Halbfinal-Jury','Song Contest 2027','Stimme in beiden Halbfinalen ab.','Song Contest 2027','hfsc_halbfinale',2,null,200,'Episch',null,null,false,null,740),
('hfsc-finale','Grand Final','Song Contest 2027','Stimme im großen Finale am 20. März ab.','Song Contest 2027','hfsc_finale',1,null,150,'Episch',null,null,false,null,750),
('hfsc-douze-points','Douze Points','Song Contest 2027','Gib im Finale deine 12 Punkte an den späteren Siegersong.','Song Contest 2027','hfsc_douze',1,null,250,'Legendär',null,null,false,null,760),
('hfsc-ganz-dabei','Ganz dabei','Song Contest 2027','Stimme in allen Runden ab – von der ersten Vorrunde bis zum großen Finale.','Song Contest 2027','hfsc_alle',12,null,750,'Legendär',null,null,false,null,770),
('hfsc-sprecher','Jury-Sprecher/in','Song Contest 2027','Verkünde als Sprecher/in die Punkte deines Bundeslandes. Diese Karte wird von der Fanwelt persönlich verliehen.','Song Contest 2027','manuell',1,null,300,'Legendär',null,null,false,null,780),
-- 📅 Fanwelt-Kalender 2027 (je Monat: an 5 Tagen vorbeischauen)
('kal-2027-01','Januar','Fanwelt-Kalender 2027','Besuche die Fanwelt im Januar 2027 an 5 Tagen.','Fanwelt-Kalender 2027','besuche_im_zeitraum',5,null,25,'Selten','2027-01-01','2027-01-31',false,'kal27',801),
('kal-2027-02','Februar','Fanwelt-Kalender 2027','Besuche die Fanwelt im Februar 2027 an 5 Tagen.','Fanwelt-Kalender 2027','besuche_im_zeitraum',5,null,25,'Selten','2027-02-01','2027-02-28',false,'kal27',802),
('kal-2027-03','März','Fanwelt-Kalender 2027','Besuche die Fanwelt im März 2027 an 5 Tagen.','Fanwelt-Kalender 2027','besuche_im_zeitraum',5,null,25,'Selten','2027-03-01','2027-03-31',false,'kal27',803),
('kal-2027-04','April','Fanwelt-Kalender 2027','Besuche die Fanwelt im April 2027 an 5 Tagen.','Fanwelt-Kalender 2027','besuche_im_zeitraum',5,null,25,'Selten','2027-04-01','2027-04-30',false,'kal27',804),
('kal-2027-05','Mai','Fanwelt-Kalender 2027','Besuche die Fanwelt im Mai 2027 an 5 Tagen.','Fanwelt-Kalender 2027','besuche_im_zeitraum',5,null,25,'Selten','2027-05-01','2027-05-31',false,'kal27',805),
('kal-2027-06','Juni','Fanwelt-Kalender 2027','Besuche die Fanwelt im Juni 2027 an 5 Tagen.','Fanwelt-Kalender 2027','besuche_im_zeitraum',5,null,25,'Selten','2027-06-01','2027-06-30',false,'kal27',806),
('kal-2027-07','Juli','Fanwelt-Kalender 2027','Besuche die Fanwelt im Juli 2027 an 5 Tagen.','Fanwelt-Kalender 2027','besuche_im_zeitraum',5,null,25,'Selten','2027-07-01','2027-07-31',false,'kal27',807),
('kal-2027-08','August','Fanwelt-Kalender 2027','Besuche die Fanwelt im August 2027 an 5 Tagen.','Fanwelt-Kalender 2027','besuche_im_zeitraum',5,null,25,'Selten','2027-08-01','2027-08-31',false,'kal27',808),
('kal-2027-09','September','Fanwelt-Kalender 2027','Besuche die Fanwelt im September 2027 an 5 Tagen.','Fanwelt-Kalender 2027','besuche_im_zeitraum',5,null,25,'Selten','2027-09-01','2027-09-30',false,'kal27',809),
('kal-2027-10','Oktober','Fanwelt-Kalender 2027','Besuche die Fanwelt im Oktober 2027 an 5 Tagen.','Fanwelt-Kalender 2027','besuche_im_zeitraum',5,null,25,'Selten','2027-10-01','2027-10-31',false,'kal27',810),
('kal-2027-11','November','Fanwelt-Kalender 2027','Besuche die Fanwelt im November 2027 an 5 Tagen.','Fanwelt-Kalender 2027','besuche_im_zeitraum',5,null,25,'Selten','2027-11-01','2027-11-30',false,'kal27',811),
('kal-2027-12','Dezember','Fanwelt-Kalender 2027','Besuche die Fanwelt im Dezember 2027 an 5 Tagen.','Fanwelt-Kalender 2027','besuche_im_zeitraum',5,null,25,'Selten','2027-12-01','2027-12-31',false,'kal27',812),
('kal-2027-komplett','Ein ganzes Jahr WIR','Fanwelt-Kalender 2027','Sammle alle 12 Monatskarten des Fanwelt-Kalenders 2027.','Fanwelt-Kalender 2027','edition_komplett',1,null,300,'Legendär',null,null,false,'kal27',813),
-- 🏆 Abschluss der Edition 2026/27
('album-komplett-2026','Album komplett!','Edition 2026/27','Sammle bis Sonntag, 4. April 2027, alle Karten deiner ersten Album-Edition (Bonuskarten zählen nicht mit).','Exklusive Sondereditionen','album_komplett',1,null,500,'Legendär',null,'2027-04-04',false,null,590),
-- 🏅 Sammler-Meilensteine
('sammler-10','Sammelfieber','Sammler-Meilenstein','Sammle 10 Karten.','Sammler-Meilensteine','karten',10,null,15,'Gewöhnlich',null,null,false,null,900),
('sammler-25','Volle Seiten','Sammler-Meilenstein','Sammle 25 Karten.','Sammler-Meilensteine','karten',25,null,40,'Selten',null,null,false,null,910),
('sammler-50','Dickes Album','Sammler-Meilenstein','Sammle 50 Karten.','Sammler-Meilensteine','karten',50,null,100,'Episch',null,null,false,null,920),
('sammler-100','Meistersammler','Sammler-Meilenstein','Sammle 100 Karten.','Sammler-Meilensteine','karten',100,null,250,'Legendär',null,null,false,null,930),
('punkte-500','500 Punkte','Sammler-Meilenstein','Erreiche 500 Sammelpunkte.','Sammler-Meilensteine','punkte_gesamt',500,null,25,'Gewöhnlich',null,null,false,null,940),
('punkte-1000','1.000 Punkte','Sammler-Meilenstein','Erreiche 1.000 Sammelpunkte.','Sammler-Meilensteine','punkte_gesamt',1000,null,50,'Selten',null,null,false,null,950),
('punkte-2500','2.500 Punkte','Sammler-Meilenstein','Erreiche 2.500 Sammelpunkte.','Sammler-Meilensteine','punkte_gesamt',2500,null,100,'Episch',null,null,false,null,960),
('punkte-5000','5.000 Punkte','Sammler-Meilenstein','Erreiche 5.000 Sammelpunkte.','Sammler-Meilensteine','punkte_gesamt',5000,null,250,'Legendär',null,null,false,null,970),
-- 💌 Gemeinsam WIR (neue Karten)
('erwaehnt-1','Hallo du!','Gemeinsam WIR','Erwähne im Fan-Chat ein anderes Mitglied mit @Name.','Gemeinsam WIR','erwaehnungen',1,null,15,'Gewöhnlich',null,null,false,null,1000),
('erwaehnt-10','Wir zwei und du','Gemeinsam WIR','Erwähne im Fan-Chat 10-mal andere Mitglieder mit @Name.','Gemeinsam WIR','erwaehnungen',10,null,40,'Selten',null,null,false,null,1010),
('gratuliert','Alles Gute!','Gemeinsam WIR','Gratuliere im Fan-Chat einem Mitglied an seinem Geburtstag.','Gemeinsam WIR','geburtstagsgruss',1,null,30,'Selten',null,null,false,null,1020),
('chattage-30','Stammgast','Gemeinsam WIR','Schreib an 30 verschiedenen Tagen im Fan-Chat.','Gemeinsam WIR','chattage',30,null,75,'Episch',null,null,false,null,1030),
('gaestebuch-10','Gästebuch-Poet','Gemeinsam WIR','Schreib an 10 verschiedenen Tagen ins Gästebuch.','Gemeinsam WIR','gaestebuch',10,null,60,'Episch',null,null,false,null,1040),
-- 🤫 Geheime Karten
('geheim-mitternacht','Punkt Mitternacht','Geheime Karte','Du hast der Fanwelt in der ersten halben Stunde des neuen Jahres im Fan-Chat geschrieben.','Geheime Karten','chat_zeitfenster',1,'00:00-00:30',80,'Episch','2027-01-01','2027-01-01',true,null,1100),
('geheim-valentin','Herzklopfen','Geheime Karte','Du warst am Valentinstag in der Fanwelt.','Geheime Karten','besuch_im_zeitraum',1,null,40,'Selten','2027-02-14','2027-02-14',true,null,1110),
('geheim-ostern','Osterüberraschung','Geheime Karte','Du warst am Ostersonntag in der Fanwelt.','Geheime Karten','besuch_im_zeitraum',1,null,40,'Selten','2027-03-28','2027-03-28',true,null,1120),
('geheim-helene-geburtstag','Happy Birthday, Helene!','Geheime Karte','Du warst an Helenes Geburtstag (5. August) in der Fanwelt.','Geheime Karten','besuch_im_zeitraum',1,null,80,'Episch','2027-08-05','2027-08-05',true,null,1130),
('geheim-alles-gelesen','Immer bestens informiert','Geheime Karte','Du hast 40 News in der Fanwelt gelesen.','Geheime Karten','news',40,null,60,'Episch',null,null,true,null,1140);

insert into public.sammelkarten (code, titel, untertitel, beschreibung, kategorie_id, bedingung, bedingung_wert, bedingung_text,
                                 punkte, seltenheit, bild_url, gueltig_von, gueltig_bis, geheim, edition_id, reihenfolge, aktiv)
select n.code, n.titel, n.untertitel, n.beschreibung, c.id, n.bedingung, n.wert, n.btext, n.punkte, n.seltenheit,
       'img/karten/' || n.code || '.svg', n.von, n.bis, n.geheim, e.id, n.reihenfolge, true
  from neue_karten n
  join public.sammel_kategorien c on c.name = n.kat
  left join public.sammel_editionen e on e.code = n.edition
on conflict (code) do update set titel = excluded.titel, untertitel = excluded.untertitel, beschreibung = excluded.beschreibung,
  kategorie_id = excluded.kategorie_id, bedingung = excluded.bedingung, bedingung_wert = excluded.bedingung_wert,
  bedingung_text = excluded.bedingung_text, punkte = excluded.punkte, seltenheit = excluded.seltenheit, bild_url = excluded.bild_url,
  gueltig_von = excluded.gueltig_von, gueltig_bis = excluded.gueltig_bis, geheim = excluded.geheim,
  edition_id = excluded.edition_id, reihenfolge = excluded.reihenfolge;

-- Die bisherigen Weihnachtskarten wandern in die Feiertags-Edition
update public.sammelkarten set kategorie_id = (select id from public.sammel_kategorien where name = 'Feiertags-Edition')
 where code in ('weihnachten-2026', 'weihnachtskugel-2026', 'weihnachtsbaum-2026', 'silvester-2026');

-- ---------- 3b) Edition 2026/27: endet Sonntag 4.4.2027 ----------
-- Der Fanwelt-Kalender 2027 und Helenes Geburtstag gehören ins nächste Album: vorerst ausgeblendet
update public.sammelkarten set aktiv = false where code like 'kal-2027-%' or code = 'geheim-helene-geburtstag';
update public.sammel_kategorien set aktiv = false where name = 'Fanwelt-Kalender 2027';
update public.sammel_editionen set aktiv = false where code = 'kal27';

-- Bonuskarten: zeitlich begrenzt, Glück, Einladungen, Konzerte, Hall of Fame, persönlich verliehen, geheim, alte Votings
update public.sammelkarten set bonus = (
     geheim
  or bedingung in ('manuell','fanpass_nummer','hof_platz','erlebnisse','touren','tour','voting','voting_album','eingeladen','eingeladen_worden',
                   'geburtstag','besuch_im_zeitraum','chat_zeitfenster','besuche_im_zeitraum','hfsc_douze','album_komplett','quiz')
  or code in ('besuch-365'));

-- ---------- 4) Fortschritt: neue Zahlen ----------
create or replace function public.sammel_fortschritt(p_user uuid) returns jsonb
language sql stable security definer set search_path = public as $$
  select public.sammel_fortschritt_basis(p_user) || jsonb_build_object(
    'eingeladen', (select count(*) from public.einladungen where einlader_id = p_user and status = 'bestaetigt' and eingeladener_id is not null),
    'eingeladen_worden', (select count(*) from public.einladungen where eingeladener_id = p_user and status = 'bestaetigt'),
    'geburtstag', case when public.hat_geburtstag(p_user)
                        and exists (select 1 from public.geburtstage where user_id = p_user and gesetzt_am <= now() - interval '7 days')
                       then 1 else 0 end,
    -- update-110: Sammler-Meilensteine
    'karten', (select count(*) from public.sammel_freischaltungen where user_id = p_user),
    'punkte_gesamt', coalesce((select sum(punkte) from public.sammel_freischaltungen where user_id = p_user), 0)
                   + coalesce((select sum(punkte) from public.sammel_korrekturen where user_id = p_user), 0),
    -- Gemeinsam WIR: @-Erwähnungen echter anderer Mitglieder (höchstens eine pro Nachricht)
    'erwaehnungen', (select count(*) from public.chat_nachrichten c
                      where c.user_id = p_user and c.geburtstag_von is null and position('@' in c.text) > 0
                        and exists (select 1 from public.profiles pr where pr.id <> p_user and char_length(pr.username) >= 2
                                     and position(lower('@' || pr.username) in lower(c.text)) > 0)),
    -- Geburtstagsgruß: am Geburtstag eines anderen Mitglieds im Chat gratuliert
    'geburtstagsgruss', (select count(distinct g.datum) from public.geburtstag_gruesse g
                          join public.chat_nachrichten c on c.user_id = p_user and c.geburtstag_von is null
                           and (c.created_at at time zone 'Europe/Berlin')::date = g.datum
                           and c.text ~* '(geburtstag|happy birthday|alles gute|gratulier|🎂|🥳)'
                         where g.user_id <> p_user),
    -- Song Contest 2027
    'hfsc_region', (select count(*) from public.hfsc_regionen_mitglieder where user_id = p_user),
    'hfsc_stimmen', (select count(*) from public.hfsc_stimmen where user_id = p_user),
    'hfsc_vorrunden', (select count(*) from public.hfsc_stimmen s join public.hfsc_runden r on r.id = s.runde_id
                        where s.user_id = p_user and r.art = 'vorrunde'),
    'hfsc_halbfinale', (select count(*) from public.hfsc_stimmen s join public.hfsc_runden r on r.id = s.runde_id
                         where s.user_id = p_user and r.art = 'halbfinale'),
    'hfsc_finale', (select count(*) from public.hfsc_stimmen s join public.hfsc_runden r on r.id = s.runde_id
                     where s.user_id = p_user and r.art = 'finale'),
    'hfsc_alle', (select count(*) from public.hfsc_stimmen s join public.hfsc_runden r on r.id = s.runde_id
                   where s.user_id = p_user and r.art in ('vorrunde','halbfinale','finale')),
    'hfsc_douze', (select count(*) from public.hfsc_stimmen s
                     join public.hfsc_runden r on r.id = s.runde_id and r.art = 'finale' and r.abgeschlossen
                     join public.hfsc_qualifikanten q on q.runde_id = r.id and q.platz = 1
                    where s.user_id = p_user and s.songs[1] = q.song));
$$;

-- ---------- 5) Spezial-Bedingungen: Chat im Zeitfenster, Besuche im Zeitraum ----------
create or replace function public.sammel_spezial(p_user uuid, k public.sammelkarten) returns boolean
language plpgsql stable security definer set search_path = public as $$
declare t text := lower(btrim(coalesce(k.bedingung_text, '')));
        von time; bis time;
begin
  case k.bedingung
    when 'topliste_album' then
      return exists (select 1 from public.sammel_ereignisse where user_id = p_user and art = 'topliste' and lower(btrim(schluessel)) = t);
    when 'topliste_geteilt_album' then
      return public.sammel_spezial_geteilt(p_user, k.bedingung_text);
    when 'voting_album' then
      return exists (select 1 from public.sammel_ereignisse e join public.votings v on v.id::text = e.schluessel
                      where e.user_id = p_user and e.art = 'voting' and lower(btrim(v.album)) = t);
    when 'tour' then
      return t <> '' and exists (select 1 from public.konzert_berichte b left join public.konzerte kz on kz.id = b.konzert_id
                      where b.user_id = p_user and b.freigegeben and b.konzert_datum is not null
                        and lower(coalesce(kz.tour, '') || ' ' || coalesce(b.konzert_anlass, '')) like '%' || t || '%');
    when 'lieblingssong_album' then
      return public.sammel_lieblingssong_album(p_user, k.bedingung_text);
    when 'edition_komplett' then
      return k.edition_id is not null
         and exists (select 1 from public.sammelkarten c where c.edition_id = k.edition_id and c.id <> k.id and c.aktiv and c.bedingung <> 'edition_komplett')
         and not exists (select 1 from public.sammelkarten c
                          where c.edition_id = k.edition_id and c.id <> k.id and c.aktiv and c.bedingung <> 'edition_komplett'
                            and not exists (select 1 from public.sammel_freischaltungen f where f.user_id = p_user and f.karte_id = c.id));
    when 'chat_zeitfenster' then
      -- bedingung_text = 'HH:MM-HH:MM' (Berliner Zeit), Tage = gueltig_von … gueltig_bis
      if k.gueltig_von is null or k.gueltig_bis is null or t !~ '^\d{2}:\d{2}-\d{2}:\d{2}$' then return false; end if;
      von := split_part(t, '-', 1)::time; bis := split_part(t, '-', 2)::time;
      return exists (select 1 from public.chat_nachrichten c
                      where c.user_id = p_user and c.geburtstag_von is null and c.news_id is null
                        and c.created_at >= (k.gueltig_von::timestamp at time zone 'Europe/Berlin')
                        and c.created_at <  ((k.gueltig_bis + 1)::timestamp at time zone 'Europe/Berlin')
                        and (c.created_at at time zone 'Europe/Berlin')::time between von and (bis + interval '59 seconds')::time);
    when 'album_komplett' then
      return not exists (select 1 from public.sammelkarten c
                          where c.aktiv and not c.bonus and c.bedingung <> 'quiz'
                            and not exists (select 1 from public.sammel_freischaltungen f where f.user_id = p_user and f.karte_id = c.id));
    when 'besuche_im_zeitraum' then
      if k.gueltig_von is null or k.gueltig_bis is null then return false; end if;
      return (select count(distinct schluessel) from public.sammel_ereignisse
               where user_id = p_user and art = 'besuch' and schluessel ~ '^\d{4}-\d{2}-\d{2}$'
                 and schluessel::date between k.gueltig_von and k.gueltig_bis) >= greatest(1, k.bedingung_wert);
    else return false;
  end case;
end; $$;

-- ---------- 6) Vergeben: neue Spezial-Bedingungen + 7 Tage Nachfrist für Chat-/Zeitraum-Karten ----------
create or replace function public.sammel_vergeben(p_user uuid, p_rueckwirkend boolean default false) returns integer
language plpgsql security definer set search_path = public as $$
declare
  f jsonb := public.sammel_fortschritt(p_user);
  n int; m int; o int;
  spezial constant text[] := array['topliste_album','topliste_geteilt_album','lieblingssong_album','voting_album','tour','quiz',
                                   'edition_komplett','chat_zeitfenster','besuche_im_zeitraum','album_komplett'];
begin
  -- 1) normale Karten
  insert into public.sammel_freischaltungen (user_id, karte_id, punkte, rueckwirkend, gesehen)
  select p_user, k.id, k.punkte, p_rueckwirkend, false
    from public.sammelkarten k
   where k.aktiv and k.bedingung <> 'manuell' and not (k.bedingung = any(spezial))
     and not (p_rueckwirkend and k.bedingung = 'besuch_im_zeitraum')
     and (k.gueltig_von is null or public.sammel_heute() >= k.gueltig_von)
     and (k.gueltig_bis is null or public.sammel_heute() <= k.gueltig_bis)
     and public.sammel_erfuellt(f, k.bedingung, k.bedingung_wert)
  on conflict do nothing;
  get diagnostics n = row_count;
  -- 2) Spezial-Karten (Album, Tour, Chat-Zeitfenster, Besuche im Zeitraum)
  insert into public.sammel_freischaltungen (user_id, karte_id, punkte, rueckwirkend, gesehen)
  select p_user, k.id, k.punkte, p_rueckwirkend, false
    from public.sammelkarten k
   where k.aktiv and k.bedingung = any(spezial) and k.bedingung <> 'edition_komplett'
     and (k.gueltig_von is null or public.sammel_heute() >= k.gueltig_von)
     and (k.gueltig_bis is null or public.sammel_heute() <= k.gueltig_bis
          + case when k.bedingung in ('chat_zeitfenster','besuche_im_zeitraum') then 7 else 0 end)
     and not exists (select 1 from public.sammel_freischaltungen x where x.user_id = p_user and x.karte_id = k.id)
     and public.sammel_spezial(p_user, k)
  on conflict do nothing;
  get diagnostics m = row_count;
  -- 3) goldene Abschlusskarten – erst, wenn alle anderen Karten der Edition da sind
  insert into public.sammel_freischaltungen (user_id, karte_id, punkte, rueckwirkend, gesehen)
  select p_user, k.id, k.punkte, p_rueckwirkend, false
    from public.sammelkarten k
   where k.aktiv and k.bedingung = 'edition_komplett'
     and not exists (select 1 from public.sammel_freischaltungen x where x.user_id = p_user and x.karte_id = k.id)
     and public.sammel_spezial(p_user, k)
  on conflict do nothing;
  get diagnostics o = row_count;
  return n + m + o;
end; $$;

-- ---------- 7) Album: geheime Karten verdeckt zeigen + neue Karten 10 Tage lang als „NEU“ markieren ----------
create or replace function public.mein_sammelalbum() returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare
  uid uuid := auth.uid();
  f jsonb;
begin
  if uid is null then return null; end if;
  f := public.sammel_fortschritt(uid);
  return jsonb_build_object(
    'name', (select username from public.profiles where id = uid),
    'punkte', coalesce((select sum(punkte) from public.sammel_freischaltungen where user_id = uid), 0)
            + coalesce((select sum(punkte) from public.sammel_korrekturen where user_id = uid), 0),
    'kategorien', coalesce((select jsonb_agg(jsonb_build_object('id', id, 'name', name, 'icon', icon, 'farbe', farbe) order by reihenfolge, name)
                              from public.sammel_kategorien where aktiv), '[]'::jsonb),
    'editionen', coalesce((select jsonb_agg(jsonb_build_object('id', id, 'name', name, 'kurz', kurz, 'album', album, 'farbe', farbe) order by reihenfolge, name)
                              from public.sammel_editionen where aktiv), '[]'::jsonb),
    'album', jsonb_build_object('name', 'Edition 2026/27', 'ende', '2027-04-04'),
    'karten', coalesce((
      select jsonb_agg(case when k.geheim and fr.user_id is null then
        jsonb_build_object(
          'id', k.id, 'titel', 'Geheime Karte', 'untertitel', null,
          'beschreibung', 'Wie du diese Karte bekommst, bleibt ein Geheimnis … 🤫 Halte die Augen offen!',
          'kategorie_id', k.kategorie_id, 'edition_id', k.edition_id, 'bedingung', 'geheim', 'bedingung_text', null,
          'ziel', 1, 'punkte', k.punkte, 'seltenheit', k.seltenheit, 'bild_url', null,
          'gueltig_von', null, 'gueltig_bis', null, 'aktuell', null, 'am', null, 'rueckwirkend', null,
          'neu', k.created_at > now() - interval '10 days', 'bonus', k.bonus)
      else jsonb_build_object(
        'id', k.id, 'titel', k.titel, 'untertitel', k.untertitel, 'beschreibung', k.beschreibung,
        'kategorie_id', k.kategorie_id, 'edition_id', k.edition_id, 'bedingung', k.bedingung, 'bedingung_text', k.bedingung_text,
        'ziel', k.bedingung_wert, 'punkte', coalesce(fr.punkte, k.punkte), 'seltenheit', k.seltenheit, 'bild_url', k.bild_url,
        'gueltig_von', k.gueltig_von, 'gueltig_bis', k.gueltig_bis,
        'aktuell', case when k.bedingung in ('registriert','manuell','besuch_im_zeitraum','fanpass_nummer','topliste_album','topliste_geteilt_album',
                                             'lieblingssong_album','voting_album','tour','quiz','edition_komplett','hof_platz',
                                             'chat_zeitfenster','besuche_im_zeitraum','album_komplett') then null
                        else coalesce((f ->> k.bedingung)::bigint, 0) end,
        'am', fr.freigeschaltet_am, 'rueckwirkend', fr.rueckwirkend,
        'neu', k.created_at > now() - interval '10 days', 'bonus', k.bonus)
      end order by k.reihenfolge, k.id)
        from public.sammelkarten k
        left join public.sammel_freischaltungen fr on fr.karte_id = k.id and fr.user_id = uid
        left join public.sammel_editionen e on e.id = k.edition_id
       where fr.user_id is not null
          or (k.aktiv and (e.id is null or e.aktiv) and (k.gueltig_bis is null or k.gueltig_bis >= public.sammel_heute()))
    ), '[]'::jsonb));
end; $$;

notify pgrst, 'reload schema';

select c.name as kategorie, count(*) as karten
  from public.sammelkarten k join public.sammel_kategorien c on c.id = k.kategorie_id
 where k.code in (select code from neue_karten) or k.code in ('weihnachten-2026','weihnachtskugel-2026','weihnachtsbaum-2026','silvester-2026')
 group by c.name, c.reihenfolge order by c.reihenfolge;
