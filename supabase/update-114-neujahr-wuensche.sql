-- =====================================================================
--  UPDATE 114: Neujahrs-Countdown 2027 – Wünsche der Mitglieder fürs neue Jahr
--  Jedes Mitglied kann einen Wunsch (max. 120 Zeichen) abgeben und bis Neujahr ändern.
--  Lesen: nur Mitglieder. Gäste sehen nur die Anzahl. Darf mehrfach ausgeführt werden.
-- =====================================================================
create table if not exists public.neujahr_wuensche (
  jahr       int  not null default 2027,
  user_id    uuid not null references auth.users(id) on delete cascade,
  text       text not null check (char_length(btrim(text)) between 3 and 120),
  created_at timestamptz not null default now(),
  geaendert_am timestamptz not null default now(),
  primary key (jahr, user_id)
);
alter table public.neujahr_wuensche enable row level security;

drop policy if exists "Wünsche: Admin löschen" on public.neujahr_wuensche;
create policy "Wünsche: Admin löschen" on public.neujahr_wuensche for delete to authenticated using (public.is_admin());
-- kein direktes Lesen/Schreiben – alles über die Funktionen unten
revoke all on public.neujahr_wuensche from anon;
grant delete on public.neujahr_wuensche to authenticated;

create or replace function public.neujahr_wunsch_speichern(p_text text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); t text := btrim(regexp_replace(coalesce(p_text, ''), '\s+', ' ', 'g'));
begin
  if uid is null then raise exception 'Bitte melde dich an.'; end if;
  if now() >= '2027-01-02 00:00:00+01'::timestamptz then raise exception 'Die Wünsche für 2027 sind geschlossen.'; end if;
  if char_length(t) < 3 then raise exception 'Dein Wunsch ist zu kurz.'; end if;
  if char_length(t) > 120 then raise exception 'Bitte höchstens 120 Zeichen.'; end if;
  if t ~* '(https?://|www\.)' then raise exception 'Bitte keine Links im Wunsch.'; end if;
  perform public.text_pruefen(t);
  insert into public.neujahr_wuensche (jahr, user_id, text) values (2027, uid, t)
  on conflict (jahr, user_id) do update set text = excluded.text, geaendert_am = now();
  return jsonb_build_object('text', t);
end; $$;

create or replace function public.neujahr_wuensche_liste() returns jsonb
language sql stable security definer set search_path = public as $$
  select case when auth.uid() is null then null else coalesce((
    select jsonb_agg(jsonb_build_object('name', coalesce(p.username, 'Fan'), 'text', w.text, 'mein', w.user_id = auth.uid()) order by w.created_at desc)
      from (select * from public.neujahr_wuensche where jahr = 2027 order by created_at desc limit 300) w
      left join public.profiles p on p.id = w.user_id), '[]'::jsonb) end;
$$;

create or replace function public.neujahr_wuensche_anzahl() returns int
language sql stable security definer set search_path = public as $$
  select count(*)::int from public.neujahr_wuensche where jahr = 2027;
$$;

revoke execute on function public.neujahr_wunsch_speichern(text) from public, anon;
grant execute on function public.neujahr_wunsch_speichern(text) to authenticated;
revoke execute on function public.neujahr_wuensche_liste() from public;
grant execute on function public.neujahr_wuensche_liste() to anon, authenticated;
revoke execute on function public.neujahr_wuensche_anzahl() from public;
grant execute on function public.neujahr_wuensche_anzahl() to anon, authenticated;

-- Menü-Zahl „neu“ für die Seite, wenn sie online geht
insert into public.seiten_neuigkeiten (seite, zeitpunkt)
select 'neujahr.html', '2026-12-27 00:00:00+01'
 where not exists (select 1 from public.seiten_neuigkeiten where seite = 'neujahr.html');

notify pgrst, 'reload schema';

-- Ein paar Zahlen für den Jahresrückblick (nur Summen, für alle sichtbar)
create or replace function public.neujahr_zahlen() returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'mitglieder', (select count(*) from public.profiles),
    'kugeln',     (select count(*) from public.weihnachtskugeln),
    'karten',     (select count(*) from public.sammel_freischaltungen),
    'wuensche',   (select count(*) from public.neujahr_wuensche where jahr = 2027));
$$;
revoke execute on function public.neujahr_zahlen() from public;
grant execute on function public.neujahr_zahlen() to anon, authenticated;
notify pgrst, 'reload schema';
