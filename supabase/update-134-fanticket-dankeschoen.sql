-- =====================================================================
--  UPDATE 134: ✉️ Eigener Dankeschön-Text pro Event (steht im Brief mit dem Fanticket)
--  Leer = Standardtext. Einmal im Supabase SQL-Editor ausführen.
-- =====================================================================
alter table public.fanwelt_events add column if not exists dankeschoen text check (char_length(dankeschoen) <= 400);

create or replace function public.meine_tickets()
returns jsonb language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'id', t.id, 'ticket_nr', t.ticket_nr, 'reihe', t.reihe, 'platz', t.platz, 'nachrichten', t.nachrichten,
    'name', t.name, 'fanpass_nr', t.fanpass_nr, 'gesehen', t.gesehen,
    'code', e.code, 'titel', e.titel, 'untertitel', e.untertitel, 'datum', e.event_datum, 'einlass', e.einlass,
    'ort', e.ort, 'farbe', e.farbe, 'spruch', e.spruch, 'dankeschoen', e.dankeschoen) order by e.event_datum desc, t.id desc), '[]'::jsonb)
  from public.fantickets t join public.fanwelt_events e on e.id = t.event_id
  where t.user_id = auth.uid();
$$;

update public.fanwelt_events set dankeschoen =
  'danke, dass du gestern bei unserer Watch-Party zur Helene Fischer Show dabei warst! Gemeinsam mitzufiebern, zu lachen und zu staunen – genau dafür gibt es unsere Fanwelt. 💛 Als kleine Erinnerung haben wir dir dein persönliches Fanticket eingepackt …'
 where code = 'HFS26' and dankeschoen is null;

notify pgrst, 'reload schema';
select code, left(dankeschoen, 60) as dankeschoen from public.fanwelt_events;
