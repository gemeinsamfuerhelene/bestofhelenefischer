-- =====================================================================
--  UPDATE 80: Sammelkarte „Als die Lichter angingen“
--  Für alle Mitglieder, die den enthüllten Fanwelt-Weihnachtsbaum
--  zwischen Heiligabend 18 Uhr und dem 26. Dezember (Mitternacht) anschauen.
--  Vorher das Bild img/karten/weihnachtsbaum-2026.svg zu GitHub hochladen.
--  Einmal im Supabase SQL-Editor ausführen.
-- =====================================================================
insert into public.sammelkarten (code, titel, untertitel, beschreibung, kategorie_id, bedingung, bedingung_wert, punkte, seltenheit, gueltig_von, gueltig_bis, bild_url, reihenfolge)
select 'weihnachtsbaum-2026', 'Als die Lichter angingen', 'Limitiert · Fanwelt-Weihnacht 2026',
       'Sei dabei, wenn unser Fanwelt-Weihnachtsbaum enthüllt wird: Schau ihn dir zwischen Heiligabend, 18 Uhr, und dem 26. Dezember 2026 an.',
       (select id from public.sammel_kategorien where name = 'Exklusive Sondereditionen'),
       'manuell', 1, 30, 'Episch', '2026-12-24', '2026-12-26', 'img/karten/weihnachtsbaum-2026.svg', 114
on conflict (code) do nothing;

-- Wird von der Weihnachtsseite aufgerufen, sobald der enthüllte Baum geladen ist.
-- Der Server prüft selbst, ob gerade das Zeitfenster ist.
create or replace function public.weihnachtsbaum_karte(p_jahr int)
returns boolean language plpgsql security definer set search_path = public as $$
declare w public.weihnachten; k public.sammelkarten; ende timestamptz;
begin
  if auth.uid() is null then return false; end if;
  select * into w from public.weihnachten where jahr = p_jahr;
  if not found then return false; end if;
  ende := ((p_jahr || '-12-27')::date)::timestamp at time zone 'Europe/Berlin';   -- 26.12. bis Mitternacht
  if now() < w.enthuellung or now() >= ende then return false; end if;
  select * into k from public.sammelkarten where code = 'weihnachtsbaum-' || p_jahr and aktiv;
  if not found then return false; end if;
  insert into public.sammel_freischaltungen (user_id, karte_id, punkte)
  select auth.uid(), k.id, k.punkte where exists (select 1 from public.profiles where id = auth.uid())
  on conflict (user_id, karte_id) do nothing;
  return found;
end; $$;
revoke all on function public.weihnachtsbaum_karte(int) from public, anon;
grant execute on function public.weihnachtsbaum_karte(int) to authenticated;

notify pgrst, 'reload schema';
select code, titel, seltenheit, punkte from public.sammelkarten where code = 'weihnachtsbaum-2026';
