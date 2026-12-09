-- =====================================================================
--  UPDATE 37: Songwriter – erste Lieferung (26 Songs, 48 Personen)
--  Alben: Farbenspiel (Auswahl), Helene Fischer (Auswahl), Rausch (fast komplett)
--  Quelle: deutschsprachige Wikipedia (Lied-Artikel, „Liste der Lieder von Helene Fischer“)
--  Instagram bleibt leer – bitte nur echte, geprüfte Profile nachtragen.
--
--  Sicher für bereits vorhandene Einträge: Gibt es die Person schon
--  (gleicher Name), werden nur fehlende Songs ergänzt – nichts doppelt.
--  Mehrfach ausführbar.
-- =====================================================================

do $$
declare r record; vorhanden bigint; neu text;
begin
  for r in select * from (values
  ('Alexander Zuckowski', 'Genau dieses Gefühl'),
  ('Alina Wichmann', 'Die Erste deiner Art'),
  ('Basti Becks', 'Danke für dich'),
  ('Benjamin Bistram', 'Nichts auf der Welt'),
  ('Bernie Herms', 'Hand in Hand'),
  ('Björn Steiner', 'Blitz'),
  ('Chris Cronauer', 'Nichts auf der Welt
Rausch
Zeit'),
  ('Chris Karsai', 'Jetzt oder nie'),
  ('Chris Raab', 'Blitz'),
  ('Christoph Papendieck', 'Te quiero'),
  ('Daniel Cronauer', 'Nichts auf der Welt
Rausch
Zeit'),
  ('David Gold', 'Genau dieses Gefühl'),
  ('Der Graf', 'Ein kleines Glück'),
  ('Emily Joe Green', 'Te quiero'),
  ('Fabian Balz', 'Glückwärts'),
  ('Fabian Römer', 'Bis du wieder scheinst'),
  ('Florian Brückl', 'Danke für dich'),
  ('Helene Fischer', 'Bis du wieder scheinst
Danke für dich
Die Erste deiner Art
Genau dieses Gefühl
Glückwärts
Hand in Hand
Nichts auf der Welt
Rausch
Zeit'),
  ('Jean Frankfurter', 'Fehlerfrei
Marathon
Mit keinem andern
Captain meiner Seele
Der Augenblick
Ehrlich und klar
Alice im Wunderland
Auf der Suche nach mir
Das volle Programm
Genau mein Ding'),
  ('Joachim Horn-Bernges', 'Marathon
Mit keinem andern
Captain meiner Seele
Genau mein Ding'),
  ('Keno Seferagic', 'Die Erste deiner Art'),
  ('Konstantin Scherer', 'Nichts auf der Welt
Rausch
Zeit'),
  ('Kristina Bach', 'Atemlos durch die Nacht
Alice im Wunderland
Auf der Suche nach mir'),
  ('Ludi Boberg', 'Gib mir Deine Hand'),
  ('Marcus Brosch', 'Te quiero'),
  ('Marius Gröh', 'Blitz'),
  ('Markus Tumbült', 'Ein kleines Glück'),
  ('Martin Fliegenschmidt', 'Genau dieses Gefühl'),
  ('Matthew Tasa', 'Glückwärts'),
  ('Matthias Zürkler', 'Nichts auf der Welt
Rausch
Zeit'),
  ('Max Kühn', 'Jetzt oder nie'),
  ('Michael Ochs', 'Te quiero'),
  ('Natalie Grant', 'Hand in Hand'),
  ('Nico Fehlisch', 'Jetzt oder nie'),
  ('Oliver Pinelli', 'Ein kleines Glück'),
  ('Patrick Pyke Salmy', 'Bis du wieder scheinst'),
  ('Paul T. Duncan', 'Hand in Hand'),
  ('Ricardo Muñoz', 'Bis du wieder scheinst'),
  ('Robert Wroblewski', 'Nur mit dir'),
  ('Robin Haefs', 'Die Erste deiner Art
Nichts auf der Welt
Rausch
Zeit'),
  ('Roland Spremberg', 'Te quiero'),
  ('Sebastian Rätzel', 'Nur mit dir'),
  ('Stepan Cebotarev', 'Glückwärts'),
  ('Tobias Reitz', 'Fehlerfrei
Der Augenblick
Ehrlich und klar
Das volle Programm'),
  ('Tobias Röger', 'Te quiero'),
  ('Tobias Schwall', 'Nur mit dir'),
  ('Udo Brinkmann', 'Glückwärts'),
  ('Vincent Stein', 'Nichts auf der Welt
Rausch
Zeit')
  ) as t(autor, songs)
  loop
    select id into vorhanden from public.song_autoren where lower(btrim(autor)) = lower(r.autor) order by id limit 1;
    if vorhanden is null then
      insert into public.song_autoren (autor, songs) values (r.autor, r.songs);
    else
      -- nur Songs anhängen, die dort noch nicht stehen
      select string_agg(s, E'\n') into neu from unnest(string_to_array(r.songs, E'\n')) s
       where lower(s) not in (select lower(btrim(x)) from unnest(string_to_array((select songs from public.song_autoren where id = vorhanden), E'\n')) x);
      if neu is not null then
        update public.song_autoren set songs = songs || E'\n' || neu where id = vorhanden;
      end if;
    end if;
  end loop;
end $$;

-- Kontrolle: alle Songwriter mit Anzahl Songs
select autor, instagram, array_length(string_to_array(songs, E'\n'), 1) as songs
from public.song_autoren order by autor;
