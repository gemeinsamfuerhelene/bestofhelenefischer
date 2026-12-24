// ⚓ Verwaltung: Hauptschalter der Fleetopia-Themenwelt
import { supabase, esc, msgHtml, deFehler } from './app.js';

export async function zeigen(body) {
  body.innerHTML = '<p class="meta">Lade …</p>';
  const [{ data: e, error }, { data: p }, { count: schiffe }, { count: faq }] = await Promise.all([
    supabase.from('fleetopia_einstellungen').select('*').maybeSingle(),
    supabase.from('affiliate_partner').select('aktiv').eq('schluessel', 'meinschiff').maybeSingle(),
    supabase.from('fleetopia_schiffe').select('id', { count: 'exact', head: true }),
    supabase.from('fleetopia_faq').select('id', { count: 'exact', head: true }),
  ]);
  if (error || !e) { body.innerHTML = msgHtml('Die Fleetopia-Tabellen fehlen noch – bitte update-130 im Supabase-Editor ausführen.', 'warn'); return; }
  const an = e.aktiv;
  body.innerHTML = `<div style="display:grid;gap:1rem">
    <div style="border:1px solid var(--border);border-radius:14px;padding:1rem 1.1rem;background:var(--surface)">
      <h3 style="margin:0 0 .5rem">⚓ Fleetopia-Themenwelt</h3>
      <p style="margin:0 0 .8rem">Status: <strong>${an ? '✓ öffentlich sichtbar' : '⏸ aus – Fans sehen nur „Bald an Bord“'}</strong></p>
      <div style="display:flex;flex-wrap:wrap;gap:.5rem">
        <button class="btn btn-small${an ? ' btn-ghost' : ''}" type="button" id="fl-schalter">${an ? 'Themenwelt ausschalten' : 'Themenwelt öffentlich freischalten'}</button>
        <a class="btn btn-small btn-ghost" href="fleetopia.html" target="_blank">👀 Seite ansehen (Vorschau)</a>
      </div>
      <p class="meta" style="margin:.8rem 0 0">Inhalte: ${schiffe ?? 0} Schiffe · ${faq ?? 0} Fragen (Reiter „Fleetopia-Schiffe“ und „Fleetopia-FAQ“). News mit dem Wort „Fleetopia“ erscheinen automatisch auf der Seite.</p>
    </div>
    <div style="border:1px solid var(--border);border-radius:14px;padding:1rem 1.1rem;background:var(--surface)">
      <h3 style="margin:0 0 .5rem">🛒 Buchungslinks (Mein Schiff über AWIN)</h3>
      <p style="margin:0">${p?.aktiv ? '✓ Partner ist öffentlich aktiv – die Buchungsknöpfe sind auf der Seite sichtbar.' : '⏸ Partner ist aus – die Buchungsknöpfe sieht nur ihr Admins als Vorschau.'} Schalten unter <strong>💿 Musik → 🛒 Affiliate-Links</strong>.</p>
    </div>
    <div style="border:1px solid var(--border);border-radius:14px;padding:1rem 1.1rem;background:var(--surface)">
      <h3 style="margin:0 0 .5rem">⏱️ Countdown-Ziel</h3>
      <form id="fl-zeit" style="display:flex;flex-wrap:wrap;gap:.5rem;align-items:end">
        <label style="display:flex;flex-direction:column;gap:.25rem;font-size:.85rem">Konzert in Málaga (deutsche Zeit)
          <input type="datetime-local" name="zeit" value="${esc(new Date(e.event_am).toLocaleString('sv-SE', { timeZone: 'Europe/Berlin' }).slice(0, 16).replace(' ', 'T'))}"></label>
        <button class="btn btn-small" type="submit">Speichern</button>
      </form>
      <p class="meta" style="margin:.5rem 0 0">Steht die genaue Uhrzeit fest, hier eintragen – der Countdown zählt dann bis dahin.</p>
    </div>
    <div class="msg" aria-live="polite"></div>
  </div>`;
  const msg = (t, art) => { body.querySelector('.msg').innerHTML = msgHtml(t, art); };
  body.querySelector('#fl-schalter').onclick = async () => {
    if (!an && !confirm('Fleetopia-Themenwelt jetzt für alle sichtbar machen?\n\n(Die Buchungslinks bleiben davon unabhängig – sie werden separat bei den Affiliate-Links freigeschaltet.)')) return;
    const { error: err } = await supabase.from('fleetopia_einstellungen').update({ aktiv: !an, geaendert_am: new Date().toISOString() }).eq('id', 1);
    if (err) return msg(deFehler(err), 'error');
    zeigen(body);
  };
  body.querySelector('#fl-zeit').onsubmit = async ev => {
    ev.preventDefault();
    const v = ev.target.zeit.value; if (!v) return;
    // als deutsche Zeit speichern (September = Sommerzeit, +02:00)
    const { error: err } = await supabase.from('fleetopia_einstellungen').update({ event_am: `${v}:00+02:00` }).eq('id', 1);
    msg(err ? deFehler(err) : 'Gespeichert.', err ? 'error' : 'success');
  };
}
