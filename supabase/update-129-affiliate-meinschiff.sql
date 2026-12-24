-- =====================================================================
--  UPDATE 129: Zweiter Affiliate-Partner „Mein Schiff (AWIN)“ für Fleetopia 2027
--  Bleibt AUS (aktiv = false), bis Mike ihn in der Verwaltung freigibt.
--  jpc ist davon unberührt. Darf mehrfach ausgeführt werden.
-- =====================================================================
alter table public.affiliate_produkte add column if not exists bereich text not null default 'diskografie';
do $$ begin
  alter table public.affiliate_produkte add constraint affiliate_produkte_bereich_check check (bereich in ('diskografie', 'fleetopia'));
exception when duplicate_object then null; end $$;

insert into public.affiliate_partner (schluessel, name, aktiv, partner_id, knopf_text, einstellungen)
values ('meinschiff', 'Mein Schiff (AWIN)', false, '3189479', 'Fleetopia bei Mein Schiff entdecken',
        '{"awinmid":"9127","clickrefs":["fleetopia2027"],"netzwerk":"AWIN","hinweis":"Nur Fleetopia-Reisen bewerben"}'::jsonb)
on conflict (schluessel) do update set partner_id = excluded.partner_id, einstellungen = excluded.einstellungen, name = excluded.name;

-- Offizielle Fleetopia-Zielseiten (von Mike aus dem Mein-Schiff-Angebot, 24.12.2026)
insert into public.affiliate_produkte (partner, bereich, titel, format, produkt_url, notiz, reihenfolge)
select 'meinschiff', 'fleetopia', x.titel, x.format, x.url, 'Zielseite laut Mike, 24.12.2026', x.r
from (values
  ('Fleetopia 2027 – Übersicht', 'Übersicht', 'https://www.meinschiff.com/de/fleetopia', 0),
  ('Mein Schiff 2 · 14.–24.09.2027 · Bremerhaven–Palma', 'Mein Schiff 2', 'https://www.meinschiff.com/de/trips/10-naechte-fleetopia-spaniens-und-portugals-kuesten-voller-entdeckungen-ab-bremerhavenbis-palma-ZWO2730SEE', 1),
  ('Mein Schiff 3 · 15.–23.09.2027 · ab/bis Palma', 'Mein Schiff 3', 'https://www.meinschiff.com/de/trips/8-naechte-fleetopia-faszination-zwischen-atlantik-und-mittelmeer-abbis-palma-MSD2721SEE', 2),
  ('Mein Schiff Flow · 16.–26.09.2027 · ab/bis Palma', 'Mein Schiff Flow', 'https://www.meinschiff.com/de/trips/10-naechte-fleetopia-faszinierende-kuesten-zwischen-marokko-und-spanien-abbis-palma-MSN275960SEE', 3),
  ('Mein Schiff Flow · 17.–27.09.2027 · ab/bis Palma', 'Mein Schiff Flow', 'https://www.meinschiff.com/de/trips/10-naechte-fleetopia-faszinierende-kuesten-zwischen-marokko-und-spanien-abbis-palma-MSN276061SEE', 4)
) as x(titel, format, url, r)
where not exists (select 1 from public.affiliate_produkte p where p.produkt_url = x.url);

notify pgrst, 'reload schema';
select schluessel, name, aktiv as oeffentlich_aktiv, partner_id from public.affiliate_partner order by schluessel;
select bereich, partner, count(*) as produkte from public.affiliate_produkte group by 1, 2 order by 1, 2;
