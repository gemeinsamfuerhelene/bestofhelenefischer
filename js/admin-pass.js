// ❄️ Verwaltung: Fanwelt-Pass (update-146) – Übersicht, Saison-Einstellungen, Belohnungen
import { supabase, esc, msgHtml, deFehler } from './app.js';

const box = 'border:1px solid var(--border);border-radius:14px;padding:1rem 1.1rem;background:var(--surface)';
const WERTE = [
  ['besuch', 'Besuch pro Tag'], ['serie_pro_tag', 'Serie: je Tag'], ['serie_max', 'Serie: höchstens/Tag'], ['joker_pro_woche', 'Joker pro Woche'],
  ['tageswort', 'Tageswort gespielt'], ['tageswort_geloest', 'Tageswort: Lösungsbonus'], ['chat', 'Chat je Nachricht'], ['chat_max', 'Chat: Nachrichten/Tag'],
  ['hfsc', 'Song-Contest-Stimme'], ['voting', 'Voting'], ['karte', 'Neue Karte'], ['karte_max', 'Karten/Tag'], ['event', 'Event (Fanticket)'],
  ['gaestebuch', 'Gästebuch'], ['gaestebuch_max', 'Gästebuch/Tag'], ['erlebnis', 'Erlebnisbericht'], ['lesen', 'News/Artikel lesen'], ['lesen_max', 'Lesen/Tag'],
];

export async function zeigen(body) {
  body.innerHTML = '<p class="meta">Lade …</p>';
  const { data: saisons, error } = await supabase.from('pass_saisons').select('*').order('von');
  if (error) { body.innerHTML = msgHtml(/does not exist|schema cache/i.test(error.message) ? 'Bitte zuerst update-146-fanwelt-pass.sql im Supabase-Editor ausführen.' : 'Fehler: ' + error.message, 'warn'); return; }
  const s = saisons.find(x => x.aktiv) || saisons[0];
  if (!s) { body.innerHTML = msgHtml('Noch keine Saison angelegt.', 'info'); return; }
  const [{ data: bel }, { data: ueb }] = await Promise.all([
    supabase.from('pass_belohnungen').select('*').eq('saison_id', s.id).order('level').order('nr'),
    supabase.rpc('pass_admin_uebersicht'),
  ]);
  const m = ueb?.mitglieder || [];
  const verteilung = {}; m.forEach(x => { const l = Number(x.level || 0); verteilung[l] = (verteilung[l] || 0) + 1; });

  body.innerHTML = `<div style="display:grid;gap:1rem">
    <div style="${box}">
      <h3 style="margin:0 0 .5rem">❄️ Fanwelt-Pass · ${esc(s.name)}</h3>
      <p style="margin:0 0 .6rem">Saison: <strong>${esc(s.von)} bis ${esc(s.bis)}</strong> · Status: <strong>${s.aktiv ? '✓ aktiv' : '⏸ aus'}</strong> · startet automatisch am ersten Tag (vorher sehen nur Admins die Vorschau).</p>
      <div style="display:flex;flex-wrap:wrap;gap:.5rem"><a class="btn btn-small btn-ghost" href="pass.html" target="_blank">👀 Pass-Seite öffnen</a></div>
    </div>
    <div style="${box}">
      <h3 style="margin:0 0 .5rem">📊 Mitglieder (${m.length})</h3>
      ${m.length ? `<p class="meta" style="margin:0 0 .6rem">Verteilung: ${Object.entries(verteilung).sort((a, b) => b[0] - a[0]).map(([l, n]) => `Level ${l}: <b>${n}</b>`).join(' · ')}</p>
      <div style="max-height:420px;overflow:auto"><table style="width:100%;border-collapse:collapse;font-size:.9rem">
        <thead><tr><th style="text-align:left">#</th><th style="text-align:left">Name</th><th>Level</th><th>Fanpunkte</th><th>Serie</th><th>Rekord</th><th>Abgeholt</th></tr></thead>
        <tbody>${m.map((x, i) => `<tr style="border-top:1px solid var(--border)"><td>${i + 1}</td><td>${esc(x.name)}</td><td style="text-align:center">${Number(x.level)}</td><td style="text-align:center">${Number(x.exp).toLocaleString('de-DE')}</td><td style="text-align:center">${Number(x.serie)}</td><td style="text-align:center">${Number(x.rekord)}</td><td style="text-align:center">${Number(x.abgeholt)}</td></tr>`).join('')}</tbody></table></div>` : '<p class="meta">Noch keine Daten – die Saison hat noch nicht begonnen.</p>'}
    </div>
    <form style="${box}" id="ps-form">
      <h3 style="margin:0 0 .5rem">⚙️ Saison-Einstellungen</h3>
      <div style="display:grid;gap:.6rem;grid-template-columns:repeat(auto-fit,minmax(170px,1fr))">
        <label style="display:grid;gap:.2rem">Name<input name="name" value="${esc(s.name)}" maxlength="60"></label>
        <label style="display:grid;gap:.2rem">Start<input name="von" type="date" value="${esc(s.von)}"></label>
        <label style="display:grid;gap:.2rem">Ende<input name="bis" type="date" value="${esc(s.bis)}"></label>
        <label style="display:grid;gap:.2rem">Abholen noch (Tage nach Ende)<input name="abholen_tage" type="number" min="0" max="90" value="${Number(s.abholen_tage)}"></label>
        <label style="display:grid;gap:.2rem">Fanpunkte für Level 1<input name="exp_basis" type="number" min="10" value="${Number(s.exp_basis)}"></label>
        <label style="display:grid;gap:.2rem">+ Fanpunkte je weiteres Level<input name="exp_schritt" type="number" min="0" value="${Number(s.exp_schritt)}"></label>
        <label style="display:grid;gap:.2rem">Tagesbonus (alle Tagesaufgaben)<input name="tagesbonus" type="number" min="0" value="${Number(s.tagesbonus)}"></label>
        <label style="display:flex;gap:.5rem;align-items:center"><input name="doppel_hfsc" type="checkbox" ${s.doppel_hfsc ? 'checked' : ''}> Doppelte Fanpunkte an Song-Contest-Showtagen</label>
        <label style="display:flex;gap:.5rem;align-items:center"><input name="aktiv" type="checkbox" ${s.aktiv ? 'checked' : ''}> Saison aktiv</label>
        <label style="display:grid;gap:.2rem;grid-column:1/-1">Weitere Tage mit doppelten Fanpunkten (JJJJ-MM-TT, mit Komma getrennt)<input name="doppel_tage" value="${esc((s.doppel_tage || []).join(', '))}"></label>
      </div>
      <h4 style="margin:1rem 0 .4rem">Fanpunkte je Aktivität</h4>
      <div style="display:grid;gap:.5rem;grid-template-columns:repeat(auto-fit,minmax(150px,1fr))">
        ${WERTE.map(([k, l]) => `<label style="display:grid;gap:.2rem">${esc(l)}<input type="number" min="0" max="1000" data-exp="${k}" value="${Number(s.exp?.[k] ?? 0)}"></label>`).join('')}
      </div>
      <p class="meta">Änderungen gelten sofort – auch rückwirkend für die ganze Saison, weil die Fanpunkte immer neu berechnet werden. Bereits abgeholte Belohnungen bleiben.</p>
      <div style="display:flex;gap:.5rem;align-items:center"><button class="btn btn-small" type="submit">Speichern</button><span class="meta" data-m></span></div>
    </form>
    <div style="${box}">
      <h3 style="margin:0 0 .5rem">🎁 Belohnungen (${(bel || []).length})</h3>
      <p class="meta" style="margin:0 0 .6rem">Titel und Menge kannst du hier ändern. Karten, Titel und Rahmen brauchen einen passenden Code (Kartencode bzw. Rahmen-Design).</p>
      <div style="max-height:520px;overflow:auto"><table style="width:100%;border-collapse:collapse;font-size:.88rem">
        <thead><tr><th>Level</th><th>Art</th><th>Menge</th><th style="text-align:left">Titel</th><th></th></tr></thead>
        <tbody>${(bel || []).map(b => `<tr style="border-top:1px solid var(--border)" data-l="${b.level}" data-n="${b.nr}">
          <td style="text-align:center">${b.level}${b.nr > 1 ? '.' + b.nr : ''}</td><td>${esc(b.symbol || '')} ${esc(b.art)}</td>
          <td><input type="number" min="1" style="width:5.5rem" value="${b.menge ?? ''}" ${b.art === 'sternenstaub' ? '' : 'disabled'} data-f="menge"></td>
          <td><input style="width:100%" maxlength="80" value="${esc(b.titel)}" data-f="titel"></td>
          <td><button class="btn btn-small btn-ghost" type="button" data-speichern>Speichern</button></td></tr>`).join('')}</tbody></table></div>
    </div>
  </div>`;

  body.querySelector('#ps-form').addEventListener('submit', async e => {
    e.preventDefault();
    const f = e.target, msg = f.querySelector('[data-m]');
    const exp = { ...(s.exp || {}) };
    f.querySelectorAll('[data-exp]').forEach(i => { exp[i.dataset.exp] = Math.max(0, Number(i.value) || 0); });
    const tage = f.doppel_tage.value.split(/[ ,;]+/).map(x => x.trim()).filter(x => /^\d{4}-\d{2}-\d{2}$/.test(x));
    const { error: x } = await supabase.from('pass_saisons').update({
      name: f.name.value.trim(), von: f.von.value, bis: f.bis.value, abholen_tage: Number(f.abholen_tage.value),
      exp_basis: Number(f.exp_basis.value), exp_schritt: Number(f.exp_schritt.value), tagesbonus: Number(f.tagesbonus.value),
      doppel_hfsc: f.doppel_hfsc.checked, aktiv: f.aktiv.checked, doppel_tage: tage, exp, geaendert_am: new Date().toISOString(),
    }).eq('id', s.id);
    msg.textContent = x ? 'Fehler: ' + deFehler(x) : 'Gespeichert ✓';
  });
  body.querySelector('tbody')?.parentElement && body.addEventListener('click', async e => {
    const b = e.target.closest('[data-speichern]'); if (!b) return;
    const tr = b.closest('tr');
    const upd = { titel: tr.querySelector('[data-f="titel"]').value.trim() };
    const mg = tr.querySelector('[data-f="menge"]'); if (!mg.disabled) upd.menge = Number(mg.value) || null;
    const { error: x } = await supabase.from('pass_belohnungen').update(upd).eq('saison_id', s.id).eq('level', tr.dataset.l).eq('nr', tr.dataset.n);
    b.textContent = x ? 'Fehler' : 'Gespeichert ✓';
    if (x) alert(deFehler(x));
  });
}
