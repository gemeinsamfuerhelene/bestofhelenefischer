-- =====================================================================
--  UPDATE 147: 🎫 Fanpass-Rang – alle starten bei Rang 1
--  Der dauerhafte Fanpass-Rang zählt nur noch Fanpunkte aus den Pass-Saisons
--  (ab 1.1.2027). Was vor dem Pass war, zählt nicht mit – der Vorsprung bleibt
--  beim Sternenstaub. Nur nötig, wenn update-146 schon ausgeführt wurde.
--  Darf mehrfach ausgeführt werden.
-- =====================================================================
-- ---------- 7) Dauerhaftes Fanpass-Level: alle Fanpunkte aus allen Saisons ----------
-- Mit dem Pass starten alle gemeinsam bei Rang 1 – was vor der ersten Saison war, zählt nicht mit.
create or replace function public.fanpass_exp(p_user uuid) returns int
language plpgsql stable security definer set search_path = public as $$
declare s public.pass_saisons; summe int := 0;
begin
  for s in select * from public.pass_saisons where aktiv and von <= public.sammel_heute() order by von loop
    summe := summe + (public.pass_rechnen(p_user, s, false) ->> 'exp')::int;
  end loop;
  return summe;
end $$;
revoke all on function public.fanpass_exp(uuid) from public, anon, authenticated;
notify pgrst, 'reload schema';
select 'Fanpass-Rang: alle starten bei Rang 1 ✓' as ergebnis;
