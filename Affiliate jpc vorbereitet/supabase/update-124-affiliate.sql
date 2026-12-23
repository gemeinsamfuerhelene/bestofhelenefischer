-- =====================================================================
--  UPDATE 124: Affiliate-Links (zuerst jpc) – modular für weitere Partner
--  • Alles ist ZUNÄCHST AUSGESCHALTET: Mitglieder sehen nichts, bis du den
--    Partner in der Verwaltung (💿 Musik → 🛒 Affiliate-Links) aktivierst.
--  • Admins sehen die Knöpfe vorher schon als „Vorschau“.
--  • Keine Klick-Zählung, keine Cookies, keine Punkte für Käufe.
--  Mehrfach ausführbar.
-- =====================================================================

-- 1) Partner (jpc jetzt, später z. B. Mein Schiff)
create table if not exists public.affiliate_partner (
  schluessel   text primary key,                 -- z. B. 'jpc'
  name         text not null,                    -- Anzeigename, z. B. 'jpc'
  aktiv        boolean not null default false,   -- zentraler Schalter: erst nach Freigabe auf true
  partner_id   text not null,                    -- bei jpc: pid
  knopf_text   text not null default 'Entdecken',
  einstellungen jsonb not null default '{}'::jsonb, -- partner-spezifisch (z. B. wmid, cpid)
  geaendert_am timestamptz not null default now()
);

insert into public.affiliate_partner (schluessel, name, aktiv, partner_id, knopf_text, einstellungen)
values ('jpc', 'jpc', false, '445', 'Bei jpc entdecken', '{"wmid":"cc","cpid":"1","provision":"8 %","cookie_tage":1,"mindestauszahlung":"40 €"}')
on conflict (schluessel) do nothing;

-- 2) Produkte (je Format eigener Eintrag, z. B. CD, Vinyl, Limitierte Box)
create table if not exists public.affiliate_produkte (
  id          bigint generated always as identity primary key,
  partner     text   not null references public.affiliate_partner(schluessel) on update cascade,
  release_id  bigint references public.releases(id) on delete set null,   -- Diskografie-Eintrag
  titel       text   not null,                    -- z. B. „WIR (CD)“
  format      text   not null default 'CD',       -- CD, Vinyl, Box, DVD, Blu-ray, Single-CD, Limitiert …
  produkt_url text   not null,                    -- gewöhnlicher Händler-Link (ohne Partnerdaten)
  aktiv       boolean not null default true,
  notiz       text,
  reihenfolge int    not null default 0,
  created_at  timestamptz not null default now(),
  constraint affiliate_url_https check (produkt_url ~ '^https://')
);
create index if not exists affiliate_produkte_release on public.affiliate_produkte (release_id);

alter table public.affiliate_partner enable row level security;
alter table public.affiliate_produkte enable row level security;

-- Lesen: Mitglieder/Gäste nur, wenn Partner UND Produkt aktiv sind; Admins immer (für die Vorschau)
drop policy if exists "Affiliate-Partner lesen" on public.affiliate_partner;
create policy "Affiliate-Partner lesen" on public.affiliate_partner for select to anon, authenticated
  using (aktiv or public.is_admin());
drop policy if exists "Affiliate-Partner verwalten" on public.affiliate_partner;
create policy "Affiliate-Partner verwalten" on public.affiliate_partner for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

drop policy if exists "Affiliate-Produkte lesen" on public.affiliate_produkte;
create policy "Affiliate-Produkte lesen" on public.affiliate_produkte for select to anon, authenticated
  using ((aktiv and exists (select 1 from public.affiliate_partner p where p.schluessel = partner and p.aktiv)) or public.is_admin());
drop policy if exists "Affiliate-Produkte verwalten" on public.affiliate_produkte;
create policy "Affiliate-Produkte verwalten" on public.affiliate_produkte for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

grant select on public.affiliate_partner, public.affiliate_produkte to anon, authenticated;
grant insert, update, delete on public.affiliate_partner, public.affiliate_produkte to authenticated;

-- 3) Erstes geprüftes Produkt: der offiziell generierte Link
--    „Was hast du mit mir gemacht“ (Single-CD) – mit der Single in der Diskografie verknüpft, falls vorhanden
insert into public.affiliate_produkte (partner, release_id, titel, format, produkt_url, notiz)
select 'jpc',
       (select id from public.releases where lower(btrim(titel)) = 'was hast du mit mir gemacht' order by id limit 1),
       'Was hast du mit mir gemacht', 'Single-CD',
       'https://www.jpc.de/jpcng/poprock/detail/-/art/helene-fischer-was-hast-du-mit-mir-gemacht/hnum/13078415',
       'Erster offizieller Testlink aus dem jpc-Partnerbereich'
where not exists (select 1 from public.affiliate_produkte where produkt_url like '%/hnum/13078415%');

notify pgrst, 'reload schema';
select schluessel, name, aktiv as oeffentlich_aktiv, partner_id from public.affiliate_partner;
select titel, format, aktiv, (release_id is not null) as mit_diskografie_verknuepft from public.affiliate_produkte;
