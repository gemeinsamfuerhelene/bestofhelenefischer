-- =====================================================================
--  E-Mail-Liste für die Mitgliederpost (Brevo)
--  NUR im Supabase SQL-Editor ausführen – nie auf der Webseite!
--  Danach im Ergebnis oben rechts „Download CSV“ (bzw. „Export“) klicken.
--  Enthält NUR bestätigte Mitglieder, die der Mitgliederinfo ZUGESTIMMT haben
--  (update-27). Datei nach dem Import in Brevo löschen.
-- =====================================================================
select u.email        as "EMAIL",
       p.username     as "BENUTZERNAME",
       to_char(p.mitgliederinfo_seit at time zone 'Europe/Berlin', 'DD.MM.YYYY HH24:MI') as "ZUSTIMMUNG_AM"
  from auth.users u
  join public.profiles p on p.id = u.id
 where u.email_confirmed_at is not null
   and u.deleted_at is null
   and p.mitgliederinfo
 order by p.created_at;
