-- =====================================================================
--  UPDATE 28: Automatischer Abgleich mit Brevo (Exklusive Mitgliederinfo)
--
--  VORHER (einmalig, nur du):
--    1. Brevo → oben rechts dein Name → „SMTP & API“ → Reiter „API-Schlüssel“
--       → „Neuen API-Schlüssel generieren“ (Name z. B. „Fanwelt Supabase“) → kopieren
--    2. Im Supabase SQL-Editor EINMAL ausführen (deinen Schlüssel einsetzen):
--         select vault.create_secret('HIER-DEIN-BREVO-SCHLUESSEL', 'brevo_api_key');
--       Danach diese Zeile wieder aus dem Editor löschen. Den Schlüssel
--       NIEMALS in Dateien, auf GitHub oder in Chats speichern.
--  DANN diese Datei ausführen. Mehrfach ausführbar.
--
--  Was passiert danach automatisch:
--   - Mitglied stimmt zu (Registrierung, Profil, Nachfrage) und hat seine
--     E-Mail bestätigt → wird in die Brevo-Liste eingetragen
--   - Häkchen raus → wird aus der Brevo-Liste entfernt
--   - E-Mail-Adresse geändert → alte raus, neue rein
--   - Konto gelöscht → Kontakt wird bei Brevo komplett gelöscht
--  Wer in einer Mail „abbestellen“ klickt, bleibt bei Brevo gesperrt –
--  auch wenn er hier noch zugestimmt hat.
-- =====================================================================

create extension if not exists pg_net;

-- ---------- Einstellungen ----------
-- ID deiner Brevo-Liste „Fanwelt-Mitglieder“ (steht in Brevo unter CRM → Listen, bei dir: #3)
create or replace function public.brevo_liste() returns int
language sql immutable as $$ select 3 $$;

create or replace function public.brevo_kopf() returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('api-key', s.decrypted_secret, 'accept', 'application/json', 'content-type', 'application/json')
    from vault.decrypted_secrets s where s.name = 'brevo_api_key' limit 1;
$$;

create or replace function public.brevo_kodieren(t text) returns text
language sql immutable as $$
  select replace(replace(replace(replace(t, '%', '%25'), '+', '%2B'), '@', '%40'), '#', '%23');
$$;

-- ---------- Bausteine ----------
create or replace function public.brevo_eintragen(p_email text) returns void
language plpgsql security definer set search_path = public as $$
declare k jsonb := public.brevo_kopf();
begin
  if k is null or p_email is null then return; end if;          -- noch kein Schlüssel hinterlegt
  perform net.http_post(
    url := 'https://api.brevo.com/v3/contacts',
    headers := k,
    body := jsonb_build_object('email', lower(p_email), 'listIds', jsonb_build_array(public.brevo_liste()), 'updateEnabled', true));
exception when others then null;                                -- Anmeldung darf nie an Brevo scheitern
end; $$;

create or replace function public.brevo_austragen(p_email text) returns void
language plpgsql security definer set search_path = public as $$
declare k jsonb := public.brevo_kopf();
begin
  if k is null or p_email is null then return; end if;
  perform net.http_post(
    url := 'https://api.brevo.com/v3/contacts/lists/' || public.brevo_liste() || '/contacts/remove',
    headers := k,
    body := jsonb_build_object('emails', jsonb_build_array(lower(p_email))));
exception when others then null;
end; $$;

create or replace function public.brevo_loeschen(p_email text) returns void
language plpgsql security definer set search_path = public as $$
declare k jsonb := public.brevo_kopf();
begin
  if k is null or p_email is null then return; end if;
  perform net.http_delete(url := 'https://api.brevo.com/v3/contacts/' || public.brevo_kodieren(lower(p_email)), headers := k);
exception when others then null;
end; $$;

revoke execute on function public.brevo_kopf(), public.brevo_eintragen(text), public.brevo_austragen(text), public.brevo_loeschen(text)
  from public, anon, authenticated;

-- ---------- 1) Zustimmung im Profil ändert sich ----------
create or replace function public.brevo_profil_geaendert() returns trigger
language plpgsql security definer set search_path = public as $$
declare e text; bestaetigt boolean;
begin
  if tg_op = 'UPDATE' and new.mitgliederinfo is not distinct from old.mitgliederinfo then return new; end if;
  select u.email, u.email_confirmed_at is not null into e, bestaetigt from auth.users u where u.id = new.id;
  if new.mitgliederinfo and bestaetigt then perform public.brevo_eintragen(e);
  elsif not new.mitgliederinfo and tg_op = 'UPDATE' then perform public.brevo_austragen(e);
  end if;
  return new;
end; $$;
drop trigger if exists brevo_profil_geaendert on public.profiles;
create trigger brevo_profil_geaendert after insert or update of mitgliederinfo on public.profiles
  for each row execute function public.brevo_profil_geaendert();

-- ---------- 2) E-Mail bestätigt oder geändert ----------
create or replace function public.brevo_konto_geaendert() returns trigger
language plpgsql security definer set search_path = public as $$
declare info boolean;
begin
  select p.mitgliederinfo into info from public.profiles p where p.id = new.id;
  if not coalesce(info, false) then return new; end if;
  -- gerade bestätigt
  if old.email_confirmed_at is null and new.email_confirmed_at is not null then
    perform public.brevo_eintragen(new.email);
  -- Adresse geändert
  elsif new.email is distinct from old.email and new.email_confirmed_at is not null then
    perform public.brevo_loeschen(old.email);
    perform public.brevo_eintragen(new.email);
  end if;
  return new;
end; $$;
drop trigger if exists brevo_konto_geaendert on auth.users;
create trigger brevo_konto_geaendert after update of email, email_confirmed_at on auth.users
  for each row execute function public.brevo_konto_geaendert();

-- ---------- 3) Konto gelöscht ----------
create or replace function public.brevo_konto_geloescht() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  perform public.brevo_loeschen(old.email);
  return old;
end; $$;
drop trigger if exists brevo_konto_geloescht on auth.users;
create trigger brevo_konto_geloescht after delete on auth.users
  for each row execute function public.brevo_konto_geloescht();

-- ---------- 4) Alle bisherigen Zustimmungen einmal übertragen ----------
create or replace function public.brevo_alle_abgleichen() returns int
language plpgsql security definer set search_path = public as $$
declare r record; n int := 0;
begin
  if public.brevo_kopf() is null then raise exception 'Noch kein Brevo-Schlüssel im Vault (Name: brevo_api_key).'; end if;
  for r in select u.email from auth.users u join public.profiles p on p.id = u.id
            where p.mitgliederinfo and u.email_confirmed_at is not null loop
    perform public.brevo_eintragen(r.email); n := n + 1;
  end loop;
  return n;
end; $$;
revoke execute on function public.brevo_alle_abgleichen() from public, anon, authenticated;

-- Jetzt einmal abgleichen (gibt die Anzahl übertragener Mitglieder zurück)
select case when public.brevo_kopf() is null
            then 'Noch kein Brevo-Schlüssel im Vault – bitte Schritt 2 oben erledigen und diese Datei nochmal ausführen.'
            else public.brevo_alle_abgleichen()::text || ' Mitglieder an Brevo übertragen ✓' end as ergebnis;
