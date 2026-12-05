-- =====================================================================
--  UPDATE 16: Vorschau für Gäste auf der Startseite
--  Einmal im Supabase SQL-Editor ausführen. Mehrfach möglich.
--
--  Gäste (nicht angemeldet) bekommen über diese eine Funktion NUR:
--   - die Überschriften der 3 neuesten veröffentlichten News (ohne Text/Bild)
--   - die nächsten 3 TV-Termine und 3 Live-Konzerte (öffentliche Infos)
--  Gold & Platin und „Hinter den Zeilen“ bleiben für Gäste komplett verborgen.
--  Keine Namen, keine Inhalte von Mitgliedern, keine E-Mail-Adressen.
-- =====================================================================
create or replace function public.gast_vorschau()
returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'news', coalesce((
      select jsonb_agg(jsonb_build_object('titel', titel, 'datum', created_at) order by created_at desc)
        from (select titel, created_at from public.news where veroeffentlicht
               order by created_at desc limit 3) n), '[]'::jsonb),
    'tv', coalesce((
      select jsonb_agg(jsonb_build_object('datum', datum, 'uhrzeit', uhrzeit, 'sender', sender, 'sendung', sendung) order by datum, uhrzeit)
        from (select * from public.tv_termine
               where datum >= (now() at time zone 'Europe/Berlin')::date
               order by datum, uhrzeit nulls last limit 3) t), '[]'::jsonb),
    'live', coalesce((
      select jsonb_agg(jsonb_build_object('datum', datum, 'uhrzeit', uhrzeit, 'stadt', stadt, 'ort', location) order by datum)
        from (select * from public.konzerte
               where datum >= (now() at time zone 'Europe/Berlin')::date
               order by datum limit 3) k), '[]'::jsonb)
  );
$$;
revoke execute on function public.gast_vorschau() from public;
grant execute on function public.gast_vorschau() to anon, authenticated;
