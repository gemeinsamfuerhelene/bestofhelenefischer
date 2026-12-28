-- =====================================================================
--  UPDATE 148: ❄️ Titel & Rahmen aus dem Fanwelt-Pass für alle sichtbar
--  • im Fan-Chat (am Profilbild + Titel neben dem Namen)
--  • in der Mitgliederliste und im Steckbrief
--  • Schutz: Titel/Rahmen lassen sich nur setzen, wenn man sie wirklich abgeholt hat
--  Nach update-146 ausführen. Darf mehrfach ausgeführt werden.
-- =====================================================================

-- 1) Fan-Chat liest Titel und Rahmen direkt mit
grant select (pass_titel, pass_rahmen) on public.profiles to authenticated;

-- 2) Mitgliederliste + Steckbrief: Titel und Rahmen mitliefern
do $$
declare d text; f regprocedure;
begin
  foreach f in array array['public.mitglieder_liste()'::regprocedure, 'public.mitglied_steckbrief(uuid,bigint)'::regprocedure] loop
    d := pg_get_functiondef(f);
    if position('''pass_titel''' in d) = 0 and position('''team'', p.is_admin,' in d) > 0 then
      execute replace(d, '''team'', p.is_admin,', '''team'', p.is_admin, ''pass_titel'', p.pass_titel, ''pass_rahmen'', p.pass_rahmen,');
    end if;
  end loop;
end $$;

-- 3) Niemand kann sich einen Titel/Rahmen eintragen, den er nicht abgeholt hat
create or replace function public.pass_auswahl_pruefen() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.pass_titel is distinct from old.pass_titel and new.pass_titel is not null and not exists (
       select 1 from public.pass_abholungen a join public.pass_belohnungen b on b.saison_id = a.saison_id and b.level = a.level and b.nr = a.nr
        where a.user_id = new.id and b.art = 'titel' and b.code = new.pass_titel) then
    raise exception 'Dieser Titel ist noch nicht freigeschaltet.';
  end if;
  if new.pass_rahmen is distinct from old.pass_rahmen and new.pass_rahmen is not null and not exists (
       select 1 from public.pass_abholungen a join public.pass_belohnungen b on b.saison_id = a.saison_id and b.level = a.level and b.nr = a.nr
        where a.user_id = new.id and b.art = 'rahmen' and b.code = new.pass_rahmen) then
    raise exception 'Dieser Rahmen ist noch nicht freigeschaltet.';
  end if;
  return new;
end $$;
drop trigger if exists pass_auswahl_pruefen on public.profiles;
create trigger pass_auswahl_pruefen before update of pass_titel, pass_rahmen on public.profiles
  for each row execute function public.pass_auswahl_pruefen();

notify pgrst, 'reload schema';
select 'Titel & Rahmen sind jetzt im Fan-Chat und in der Mitgliederliste sichtbar ✓' as ergebnis;
