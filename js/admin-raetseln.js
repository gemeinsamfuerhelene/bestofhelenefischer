// 🧩 Verwaltung: WIR RÄTSELN – Das Tageswort (update-142)
import { supabase, esc, msgHtml, deFehler } from './app.js';

const box = 'border:1px solid var(--border);border-radius:14px;padding:1rem 1.1rem;background:var(--surface)';
const tag = d => new Date(d + 'T12:00:00').toLocaleDateString('de-DE', { weekday: 'short', day: '2-digit', month: '2-digit' });
const NAMEN = { geloest: 'Gelöst', erster: 'Bonus 1. Versuch', drei: 'Bonus bis 3 Versuche', platz1: 'Platz 1', platz2: 'Platz 2', platz3: 'Platz 3', teilnahme: 'Mitgemacht ohne Lösung' };

export async function zeigen(body) {
  body.innerHTML = '<p class="meta">Lade …</p>';
  const [{ data: e, error }, { data: p, error: e2 }] = await Promise.all([
    supabase.from('raetsel_einstellungen').select('*').eq('id', 1).maybeSingle(),
    supabase.rpc('admin_raetsel_planung'),
  ]);
  if (error || e2 || !e) {
    const f = error || e2;
    body.innerHTML = msgHtml(!e && !f || /does not exist|schema cache/i.test(f?.message || '') ? 'Bitte zuerst update-142-wir-raetseln.sql im Supabase-Editor ausführen.' : 'Fehler: ' + (f?.message || 'unbekannt'), 'warn'); return;
  }
  const an = e.aktiv;
  body.innerHTML = `<div style="display:grid;gap:1rem">
    <div style="${box}">
      <h3 style="margin:0 0 .5rem">🧩 WIR RÄTSELN – Das Tageswort</h3>
      <p style="margin:0 0 .8rem">Status: <strong>${an ? '✓ für alle Mitglieder freigeschaltet' : '⏸ aus – nur ihr Admins könnt testen'}</strong></p>
      <div style="display:flex;flex-wrap:wrap;gap:.5rem">
        <button class="btn btn-small${an ? ' btn-ghost' : ''}" type="button" id="ra-schalter">${an ? 'Ausschalten' : 'Für alle freischalten'}</button>
        <a class="btn btn-small btn-ghost" href="raetseln.html" target="_blank">👀 Spielseite öffnen</a>
        <button class="btn btn-small btn-ghost" type="button" id="ra-auswerten">Vergangene Tage jetzt auswerten</button>
      </div>
      <p class="meta" style="margin:.7rem 0 0">Die Tagesrangliste wird jede Nacht um 0:10 Uhr automatisch endgültig ausgewertet (Plätze, Wettbewerbspunkte, Sternenstaub für Platz 1–3). Wörterbuch: ${p.woerter} Wörter.</p>
      <div id="ra-msg"></div>
    </div>
    ${p.fehlend_14 ? `<div class="notice warn">⚠️ In den nächsten 14 Tagen fehlen noch <strong>${p.fehlend_14}</strong> Tagesrätsel – an diesen Tagen sehen die Fans „Heute gibt es kein Tageswort“.</div>` : ''}
    <div style="${box}">
      <h3 style="margin:0 0 .5rem">📅 Planung</h3>
      <form id="ra-form" style="display:grid;gap:.5rem;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));align-items:end;margin-bottom:.8rem">
        <label style="display:grid;gap:.2rem">Datum<input name="datum" type="date" required></label>
        <label style="display:grid;gap:.2rem">Lösungswort (5–7 Buchstaben)<input name="wort" required maxlength="7" style="text-transform:uppercase"></label>
        <label style="display:grid;gap:.2rem">Thema<input name="kategorie" maxlength="40" placeholder="z. B. Songs, Fanwelt"></label>
        <label style="display:grid;gap:.2rem;grid-column:1/-1">„Gewusst?“ (erscheint nach dem Spiel)<textarea name="info" rows="2" maxlength="400"></textarea></label>
        <div style="grid-column:1/-1;display:flex;gap:.5rem;align-items:center"><button class="btn btn-small" type="submit">Speichern</button><span class="meta" data-m></span></div>
      </form>
      <div style="overflow-x:auto"><table style="width:100%;border-collapse:collapse;font-size:.9rem">
        <thead><tr style="text-align:left"><th>Tag</th><th>Wort</th><th>Thema</th><th>Gewusst?</th><th>Spieler</th><th></th></tr></thead>
        <tbody>${p.tage.map(t => `<tr style="border-top:1px solid var(--border);${t.datum === p.heute ? 'background:rgba(243,220,140,.08)' : ''}">
          <td>${tag(t.datum)}${t.datum === p.heute ? ' <strong>heute</strong>' : ''}</td>
          <td>${t.wort ? `<strong>${esc(t.wort)}</strong>${t.doppelt ? ' <span title="Wort wurde schon an einem anderen Tag verwendet">⚠️</span>' : ''}` : '<span style="color:#f2b8c4">– fehlt –</span>'}</td>
          <td>${esc(t.kategorie || '')}</td><td class="meta">${esc((t.info || '').slice(0, 60))}${(t.info || '').length > 60 ? '…' : ''}</td>
          <td>${t.wort ? `${t.spieler} / ✓ ${t.geloest}` : ''}</td>
          <td>${t.datum >= p.heute ? `<button class="btn btn-small btn-ghost" type="button" data-edit='${esc(JSON.stringify(t))}'>${t.wort ? 'Ändern' : 'Eintragen'}</button>` : ''}</td></tr>`).join('')}</tbody>
      </table></div>
      <p class="meta" style="margin:.5rem 0 0">Das Lösungswort des heutigen Tages lieber nicht mehr ändern, wenn schon jemand spielt. Lösungswörter kommen automatisch ins Wörterbuch.</p>
    </div>
    <div style="${box}">
      <h3 style="margin:0 0 .5rem">📖 Wörterbuch erweitern</h3>
      <p class="meta" style="margin:0 0 .5rem">Wörter, die Fans eingeben dürfen (5–7 Buchstaben). Mehrere Wörter mit Leerzeichen oder Komma trennen.</p>
      <form id="ra-wb" style="display:flex;flex-wrap:wrap;gap:.5rem"><input name="w" style="flex:1;min-width:220px" placeholder="z. B. ZAUBER, FUNKELN, GLITZER"><button class="btn btn-small" type="submit">Hinzufügen</button></form>
      <div data-wbm class="meta" style="margin-top:.4rem"></div>
    </div>
    <details style="${box}"><summary><strong>✦ Sternenstaub-Belohnungen</strong></summary>
      <form id="ra-bel" style="display:grid;gap:.5rem;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));margin-top:.6rem">
        ${Object.entries(NAMEN).map(([k, l]) => `<label style="display:grid;gap:.2rem">${l}<input name="${k}" type="number" min="0" max="500" value="${Number(e.belohnung?.[k] ?? 0)}"></label>`).join('')}
        <div style="grid-column:1/-1"><button class="btn btn-small" type="submit">Speichern</button> <span class="meta" data-bm></span></div>
      </form></details>
  </div>`;

  body.querySelector('#ra-schalter').addEventListener('click', async () => {
    if (!an && !confirm('WIR RÄTSELN jetzt für alle Mitglieder freischalten?')) return;
    const { error } = await supabase.from('raetsel_einstellungen').update({ aktiv: !an, geaendert_am: new Date().toISOString() }).eq('id', 1);
    if (error) return (body.querySelector('#ra-msg').innerHTML = msgHtml(deFehler(error), 'error'));
    zeigen(body);
  });
  body.querySelector('#ra-auswerten').addEventListener('click', async () => {
    const { data: n, error } = await supabase.rpc('admin_raetsel_auswerten');
    body.querySelector('#ra-msg').innerHTML = error ? msgHtml(deFehler(error), 'error') : `<div class="notice success" style="margin-top:.6rem">✓ Ausgewertet (${n} Platzierungen).</div>`;
  });
  const form = body.querySelector('#ra-form');
  body.querySelectorAll('[data-edit]').forEach(b => b.addEventListener('click', () => {
    const t = JSON.parse(b.dataset.edit);
    form.datum.value = t.datum; form.wort.value = t.wort || ''; form.kategorie.value = t.kategorie || ''; form.info.value = t.info || '';
    form.dataset.id = t.id || ''; form.scrollIntoView({ behavior: 'smooth', block: 'center' }); form.wort.focus();
  }));
  form.addEventListener('submit', async ev => {
    ev.preventDefault();
    const row = { datum: form.datum.value, wort: form.wort.value.trim().toUpperCase(), kategorie: form.kategorie.value.trim() || null, info: form.info.value.trim() || null };
    if (!/^[A-ZÄÖÜ]{5,7}$/.test(row.wort)) return (form.querySelector('[data-m]').textContent = 'Bitte 5 bis 7 Buchstaben (A–Z, Ä, Ö, Ü) – ohne Leerzeichen.');
    const id = form.dataset.id;
    const { error } = id ? await supabase.from('raetsel_tage').update(row).eq('id', id) : await supabase.from('raetsel_tage').upsert(row, { onConflict: 'datum' });
    if (error) return (form.querySelector('[data-m]').textContent = deFehler(error));
    zeigen(body);
  });
  body.querySelector('#ra-wb').addEventListener('submit', async ev => {
    ev.preventDefault();
    const liste = [...new Set(ev.currentTarget.w.value.toUpperCase().replace(/ß/g, 'SS').split(/[\s,;]+/).filter(w => /^[A-ZÄÖÜ]{5,7}$/.test(w)))];
    const msg = body.querySelector('[data-wbm]');
    if (!liste.length) return (msg.textContent = 'Keine gültigen Wörter gefunden (5–7 Buchstaben).');
    const { error } = await supabase.from('raetsel_woerter').upsert(liste.map(wort => ({ wort })), { onConflict: 'wort', ignoreDuplicates: true });
    msg.textContent = error ? deFehler(error) : `✓ ${liste.length} Wort/Wörter gespeichert: ${liste.join(', ')}`;
    if (!error) ev.currentTarget.reset();
  });
  body.querySelector('#ra-bel').addEventListener('submit', async ev => {
    ev.preventDefault();
    const b = Object.fromEntries(Object.keys(NAMEN).map(k => [k, Math.max(0, Math.min(500, Number(ev.currentTarget[k].value) || 0))]));
    const { error } = await supabase.from('raetsel_einstellungen').update({ belohnung: b }).eq('id', 1);
    body.querySelector('[data-bm]').textContent = error ? deFehler(error) : '✓ Gespeichert';
  });
}
