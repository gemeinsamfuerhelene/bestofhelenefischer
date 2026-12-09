-- =====================================================================
--  UPDATE 36: „Songwriter“ statt „Hauptautor“ – alle Co-Autoren zählen
--  Passt nur den Text der Top-Listen-News an. Mehrfach ausführbar.
-- =====================================================================
update public.news set inhalt = replace(replace(inhalt,
  'Deshalb steht auf deinem Bild jetzt auch, wer deinen Platz-1-Song geschrieben hat – wenn wir den Autor kennen, schlagen wir ihn dir automatisch vor, sonst trägst du ihn einfach selbst ein. Markiere die Autorin oder den Autor beim Posten auf Instagram',
  'Deshalb stehen auf deinem Bild jetzt auch die Songwriter deines Platz-1-Songs – alle, die daran mitgeschrieben haben. Wenn wir sie kennen, erscheinen sie automatisch, sonst trägst du sie einfach selbst ein. Markiere sie beim Posten auf Instagram'),
  '✍️ Markiere die Autoren!', '✍️ Markiere die Songwriter!')
where titel like 'Neu: Deine Top-Listen%';

select titel, (inhalt like '%Markiere die Songwriter%') as angepasst from public.news where titel like 'Neu: Deine Top-Listen%';
