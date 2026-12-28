-- =====================================================================
--  UPDATE 149: 🎨 Avatar-Designer – eigenes Profilbild aus Symbol + Farbe
--  • Kein Foto-Upload: jeder wählt Buchstabe oder Symbol und eine Farbe
--  • sichtbar im Konto, im Fan-Chat, in der Mitgliederliste und im Steckbrief
--  Darf mehrfach ausgeführt werden.
-- =====================================================================
alter table public.profiles add column if not exists avatar_symbol text;
alter table public.profiles add column if not exists avatar_farbe text;
alter table public.profiles drop constraint if exists profiles_avatar_symbol_check;
alter table public.profiles add constraint profiles_avatar_symbol_check check (avatar_symbol is null or avatar_symbol in
  ('herz','stern','note','schnee','krone','mikro','funkel','mond','blume','schmetterling','feder','diamant'));
alter table public.profiles drop constraint if exists profiles_avatar_farbe_check;
alter table public.profiles add constraint profiles_avatar_farbe_check check (avatar_farbe is null or avatar_farbe in
  ('rot','bordeaux','rose','gold','blau','eisblau','lila','nacht','weiss'));

grant select (avatar_symbol, avatar_farbe) on public.profiles to authenticated;

create or replace function public.avatar_setzen(p_symbol text, p_farbe text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'Bitte melde dich an.'; end if;
  update public.profiles set avatar_symbol = nullif(p_symbol, ''), avatar_farbe = nullif(p_farbe, '') where id = auth.uid();
end $$;
revoke all on function public.avatar_setzen(text, text) from public, anon;
grant execute on function public.avatar_setzen(text, text) to authenticated;

-- Mitgliederliste + Steckbrief: Avatar mitliefern
do $$
declare d text; f regprocedure;
begin
  foreach f in array array['public.mitglieder_liste()'::regprocedure, 'public.mitglied_steckbrief(uuid,bigint)'::regprocedure] loop
    d := pg_get_functiondef(f);
    if position('''avatar_symbol''' in d) = 0 and position('''team'', p.is_admin,' in d) > 0 then
      execute replace(d, '''team'', p.is_admin,', '''team'', p.is_admin, ''avatar_symbol'', p.avatar_symbol, ''avatar_farbe'', p.avatar_farbe,');
    end if;
  end loop;
end $$;

notify pgrst, 'reload schema';
select 'Avatar-Designer bereit ✓' as ergebnis;
