-- =====================================================================
--  E-Mail-Liste für die Mitgliederpost (Brevo)
--  NUR im Supabase SQL-Editor ausführen – nie auf der Webseite!
--  Danach im Ergebnis oben rechts „Download CSV“ (bzw. „Export“) klicken.
--  Enthält nur bestätigte Mitglieder. Datei nach dem Import in Brevo löschen.
-- =====================================================================
select u.email        as "EMAIL",
       p.username     as "BENUTZERNAME",
       to_char(p.created_at at time zone 'Europe/Berlin', 'DD.MM.YYYY') as "MITGLIED_SEIT"
  from auth.users u
  join public.profiles p on p.id = u.id
 where u.email_confirmed_at is not null
   and u.deleted_at is null
 order by p.created_at;
