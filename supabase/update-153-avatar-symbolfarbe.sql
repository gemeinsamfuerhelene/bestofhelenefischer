-- =====================================================================
--  UPDATE 153: 🎨 Avatar – Symbol und Hintergrund getrennt einfärben
--  Nach update-149 und update-152 ausführen. Darf mehrfach ausgeführt werden.
-- =====================================================================
alter table public.profiles add column if not exists avatar_symbolfarbe text;
alter table public.profiles drop constraint if exists profiles_avatar_symbolfarbe_check;
alter table public.profiles add constraint profiles_avatar_symbolfarbe_check check (avatar_symbolfarbe is null or avatar_symbolfarbe in
  ('weiss','gold','rot','rose','blau','eisblau','lila','nacht','bordeaux','schwarz'));
grant select (avatar_symbolfarbe) on public.profiles to authenticated;

drop function if exists public.avatar_setzen(text, text);
create or replace function public.avatar_setzen(p_symbol text, p_farbe text, p_symbolfarbe text default null) returns void
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'Bitte melde dich an.'; end if;
  update public.profiles set avatar_symbol = nullif(p_symbol, ''), avatar_farbe = nullif(p_farbe, ''),
         avatar_symbolfarbe = nullif(p_symbolfarbe, '') where id = auth.uid();
end $$;
revoke all on function public.avatar_setzen(text, text, text) from public, anon;
grant execute on function public.avatar_setzen(text, text, text) to authenticated;

do $$
declare d text; f regprocedure;
begin
  foreach f in array array['public.mitglieder_liste()'::regprocedure, 'public.mitglied_steckbrief(uuid,bigint)'::regprocedure] loop
    d := pg_get_functiondef(f);
    if position('''avatar_symbolfarbe''' in d) = 0 and position('''avatar_farbe'', p.avatar_farbe,' in d) > 0 then
      execute replace(d, '''avatar_farbe'', p.avatar_farbe,', '''avatar_farbe'', p.avatar_farbe, ''avatar_symbolfarbe'', p.avatar_symbolfarbe,');
    end if;
  end loop;
end $$;
notify pgrst, 'reload schema';
select 'Symbolfarbe bereit 🎨' as ergebnis;
