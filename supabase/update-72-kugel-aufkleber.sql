-- =====================================================================
--  UPDATE 72: Weihnachtskugeln frei schmücken
--  Fans können Noten, Herzen, Schneeflocken, Sterne & mehr frei auf ihre
--  Kugel ziehen, drehen, vergrößern und mischen.
--  Einmal im Supabase SQL-Editor ausführen.
-- =====================================================================

-- Jeder Schmuck: { "t": Motiv, "x"/"y": Position auf der Kugel (-1 bis 1),
--                  "g": Größe, "w": Drehung in Grad, "f": Farbe }
alter table public.weihnachtskugeln add column if not exists aufkleber jsonb not null default '[]'::jsonb;

create or replace function public.aufkleber_gueltig(a jsonb) returns boolean
language sql immutable as $$
  select jsonb_typeof(a) = 'array' and jsonb_array_length(a) <= 40
     and not exists (
       select 1 from jsonb_array_elements(a) e
        where jsonb_typeof(e) <> 'object'
           or coalesce(e->>'t', '') not in ('stern','herz','flocke','note','noten','glocke','tanne','mond','funkel','mikro','geschenk','kristall')
           or jsonb_typeof(e->'x') <> 'number' or jsonb_typeof(e->'y') <> 'number'
           or jsonb_typeof(e->'g') <> 'number' or jsonb_typeof(e->'w') <> 'number'
           or abs((e->>'x')::numeric) > 1.2 or abs((e->>'y')::numeric) > 1.2
           or (e->>'g')::numeric not between 0.03 and 0.6
           or coalesce(e->>'f', '') !~ '^#[0-9a-fA-F]{6}$'
           or (select count(*) from jsonb_object_keys(e)) > 6);
$$;

alter table public.weihnachtskugeln drop constraint if exists weihnachtskugeln_aufkleber_check;
alter table public.weihnachtskugeln add constraint weihnachtskugeln_aufkleber_check check (public.aufkleber_gueltig(aufkleber));

-- Der Baum liefert den Schmuck mit
create or replace function public.weihnachtsbaum(p_jahr int)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare w public.weihnachten;
begin
  if auth.uid() is null then return null; end if;                       -- nur Mitglieder
  select * into w from public.weihnachten where jahr = p_jahr;
  if not found then return null; end if;
  if now() < w.enthuellung and not public.is_admin() then
    raise exception 'Der Weihnachtsbaum ist noch geheim 🎄';
  end if;
  return coalesce((select jsonb_agg(jsonb_build_object(
      'id', k.id, 'farbe', k.farbe, 'farbe2', k.farbe2, 'muster', k.muster, 'verzierung', k.verzierung, 'kappe', k.kappe,
      'aufkleber', k.aufkleber,
      'botschaft', k.botschaft,
      'name', case when k.name_zeigen then coalesce(k.name, p.username) end,
      'nummer', case when k.name_zeigen then p.mitgliedsnummer end,
      'eigene', k.user_id = auth.uid()) order by k.id)
    from public.weihnachtskugeln k left join public.profiles p on p.id = k.user_id
    where k.jahr = p_jahr and not k.ausgeblendet), '[]'::jsonb);
end; $$;
revoke all on function public.weihnachtsbaum(int) from public, anon;
grant execute on function public.weihnachtsbaum(int) to authenticated;

notify pgrst, 'reload schema';
select 'Kugel-Schmuck bereit ✨' as status;
