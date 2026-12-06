-- =====================================================================
--  UPDATE 23: Leseproben für Gäste
--  Einmal im Supabase SQL-Editor ausführen. Mehrfach möglich.
--
--  Gäste bekommen von den veröffentlichten News NUR:
--   Überschrift, Datum, Bild und den Anfang des ersten Absatzes (max. 220 Zeichen).
--  Der restliche Text, die Kauf-/Stream-Knöpfe und alles von Mitgliedern
--  (Erlebnisse, Chat, Gästebuch) bleiben weiterhin nur für Mitglieder.
-- =====================================================================
create or replace function public.gast_leseproben(p_id bigint default null)
returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object(
           'id', id, 'titel', titel, 'created_at', created_at, 'bild_url', bild_url,
           'auszug', case when char_length(absatz) > 220
                          then regexp_replace(left(absatz, 220), '\s+\S*$', '') || ' …'
                          else absatz end,
           'mehr', char_length(btrim(inhalt)) > char_length(absatz))
         order by created_at desc), '[]'::jsonb)
  from (
    select id, titel, created_at, bild_url, inhalt,
           btrim(split_part(regexp_replace(btrim(inhalt), '\r', '', 'g'), E'\n\n', 1)) as absatz
      from public.news
     where veroeffentlicht and (p_id is null or id = p_id)
     order by created_at desc
     limit case when p_id is null then 12 else 1 end
  ) n;
$$;
revoke execute on function public.gast_leseproben(bigint) from public;
grant execute on function public.gast_leseproben(bigint) to anon, authenticated;
