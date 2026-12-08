-- =====================================================================
--  UPDATE 34: Hauptautoren der Songs (für die Top-Listen)
--  Du trägst im Admin unter „Song-Autoren“ ein, wer welchen Song
--  (haupt-)geschrieben hat – mit Instagram. Die Top-Liste schlägt den
--  Autor des Platz-1-Songs dann automatisch vor und schreibt ihn aufs Bild.
--  Einmal im Supabase SQL-Editor ausführen (mehrfach möglich).
-- =====================================================================

create table if not exists public.song_autoren (
  id          bigint generated always as identity primary key,
  autor       text not null check (char_length(autor) between 1 and 120),
  instagram   text check (instagram is null or instagram ~ '^@?[A-Za-z0-9._]{1,30}$'),
  songs       text not null check (char_length(songs) between 1 and 4000),
  created_at  timestamptz not null default now()
);
comment on column public.song_autoren.songs is 'Ein Song pro Zeile';

alter table public.song_autoren enable row level security;
drop policy if exists "Mitglieder lesen Song-Autoren" on public.song_autoren;
drop policy if exists "Admin pflegt Song-Autoren" on public.song_autoren;
create policy "Mitglieder lesen Song-Autoren" on public.song_autoren for select to authenticated using (true);
create policy "Admin pflegt Song-Autoren" on public.song_autoren for all to authenticated
  using (public.is_admin()) with check (public.is_admin());
revoke all on public.song_autoren from anon, public;
grant select, insert, update, delete on public.song_autoren to authenticated;

-- Falls die Top-Listen-News (update-33) schon angelegt ist: Absatz zu den Autoren ergänzen
update public.news set inhalt = replace(inhalt, '✅ Du entscheidest', '✍️ Markiere die Autoren!
Hinter jedem Song stecken Menschen, die ihn geschrieben haben. Deshalb steht auf deinem Bild jetzt auch, wer deinen Platz-1-Song geschrieben hat – wenn wir den Autor kennen, schlagen wir ihn dir automatisch vor, sonst trägst du ihn einfach selbst ein. Markiere die Autorin oder den Autor beim Posten auf Instagram – so sehen sie, wie sehr ihr ihre Songs liebt!

✅ Du entscheidest')
where titel like 'Neu: Deine Top-Listen%' and inhalt not like '%Markiere die Autoren%';

-- Kontrolle
select count(*) as eingetragene_autoren from public.song_autoren;
