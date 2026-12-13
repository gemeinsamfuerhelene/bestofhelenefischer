-- =====================================================================
--  UPDATE 76: Das Heiligabend-Geschenk
--  Ab der Enthüllung (24.12., 18 Uhr) bekommen alle beim Besuch der Startseite
--  ein Geschenk zum Auspacken – darin Mikes Weihnachtsbrief und der
--  persönliche Weihnachts-Fanpass. Der Brief ist bis dahin auf dem Server gesperrt.
--  Einmal im Supabase SQL-Editor ausführen.
-- =====================================================================
alter table public.weihnachten add column if not exists brief text check (brief is null or char_length(brief) <= 6000);

create or replace function public.weihnachtsbrief(p_jahr int)
returns text language plpgsql stable security definer set search_path = public as $$
declare w public.weihnachten;
begin
  select * into w from public.weihnachten where jahr = p_jahr;
  if not found then return null; end if;
  if now() < w.enthuellung and not public.is_admin() then
    raise exception 'Das Geschenk ist noch verpackt 🎁';
  end if;
  return w.brief;
end; $$;
revoke all on function public.weihnachtsbrief(int) from public;
grant execute on function public.weihnachtsbrief(int) to anon, authenticated;

notify pgrst, 'reload schema';
select 'Weihnachtsgeschenk bereit 🎁' as status;
