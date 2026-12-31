// ✉️ Verwaltung: gemeldete Postfach-Nachrichten (update-159)
// Das Team sieht NUR Gespräche, aus denen eine Nachricht gemeldet wurde.
import { supabase, esc, msgHtml } from './app.js';

const zeit = d => new Date(d).toLocaleString('de-DE', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Berlin' });

export async function zeigen(body) {
  body.innerHTML = '<p class="meta">Lade …</p>';
  const { data, error } = await supabase.rpc('postfach_meldungen_admin');
  if (error) { body.innerHTML = msgHtml(/postfach_meldungen_admin/.test(error.message) ? 'Bitte zuerst update-159-postfach.sql im Supabase-Editor ausführen.' : 'Fehler: ' + error.message, 'warn'); return; }
  const offen = data.filter(m => !m.erledigt).length;
  body.innerHTML = `
    <p class="meta">Hier erscheinen nur Postfach-Nachrichten, die ein Mitglied gemeldet hat – mit den letzten Nachrichten davor als Zusammenhang. Alle anderen privaten Gespräche bleiben privat.
      Zum Antworten: <a href="postfach.html">Postfach</a> (als Team kannst du jedem Mitglied schreiben, z. B. über dessen Steckbrief).</p>
    <p><strong>${offen}</strong> offene Meldung${offen === 1 ? '' : 'en'}</p>
    ${data.length ? data.map(m => `<article class="card" style="margin:.8rem 0;${m.erledigt ? 'opacity:.6' : ''}">
      <p><strong>${esc(m.melder || '?')}</strong> meldet eine Nachricht von <strong>${esc(m.absender || '?')}</strong> · ${zeit(m.zeit)}${m.erledigt ? ' · ✅ erledigt' : ''}</p>
      ${m.grund ? `<p class="meta">Grund: ${esc(m.grund)}</p>` : ''}
      <div style="display:flex;flex-direction:column;gap:.4rem;margin:.6rem 0">${(m.verlauf || []).map(v => `
        <div style="padding:.5rem .8rem;border-radius:12px;background:${v.gemeldet ? 'rgba(224,49,79,.25)' : 'rgba(255,255,255,.06)'}">
          <small class="meta">${esc(v.von || '?')} · ${zeit(v.zeit)}${v.gemeldet ? ' · <b>gemeldet</b>' : ''}</small><br>${esc(v.text).replace(/\n/g, '<br>')}</div>`).join('')}</div>
      ${m.erledigt ? '' : `<button class="btn btn-small" data-erledigt="${m.id}">Als erledigt markieren</button>`}
      ${m.absender_id ? `<a class="btn btn-small btn-ghost" href="postfach.html?mit=${encodeURIComponent(m.absender_id)}">✉️ ${esc(m.absender)} schreiben</a>` : ''}
    </article>`).join('') : msgHtml('Keine Meldungen – alles friedlich. 🕊️', 'info')}`;
  body.querySelectorAll('[data-erledigt]').forEach(b => b.addEventListener('click', async () => {
    b.disabled = true;
    const { error: e } = await supabase.rpc('postfach_meldung_erledigt', { p_id: Number(b.dataset.erledigt) });
    if (e) { alert(e.message); b.disabled = false; return; }
    zeigen(body);
  }));
}
