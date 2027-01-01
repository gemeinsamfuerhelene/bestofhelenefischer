-- UPDATE 161: WIR RÄTSELN – jedes Wort mit der richtigen Buchstabenzahl ist erlaubt
-- (kein „Dieses Wort kennen wir leider nicht“ mehr). Darf mehrfach ausgeführt werden.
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
  -- Jedes Wort mit der richtigen Länge ist erlaubt (kein Wörterbuch-Abgleich mehr)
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
notify pgrst, 'reload schema';
select 'Alle Wörter erlaubt' as status;
