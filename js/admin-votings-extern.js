// 🗳️ Verwaltung: externe Votings für Helene (update-163)
import { supabase, esc, msgHtml } from './app.js';

const RH = { einmal: 'einmal', taeglich: 'täglich', woechentlich: 'wöchentlich' };
const lokal = d => { if (!d) return ''; const x = new Date(d); const p = n => String(n).padStart(2, '0');
  const b = new Date(x.toLocaleString('en-US', { timeZone: 'Europe/Berlin' })); return `${b.getFullYear()}-${p(b.getMonth() + 1)}-${p(b.getDate())}T${p(b.getHours())}:${p(b.getMinutes())}`; };
const zuZeit = v => v ? new Date(v + ':00+01:00').toISOString() : null;   // Winterzeit; im Sommer um eine Stunde versetzt – für Fristen unkritisch

export async function zeigen(body) {
  const { data, error } = await supabase.from('externe_votings').select('*').order('created_at', { ascending: false });
  if (error) { body.innerHTML = msgHtml(/externe_votings/.test(error.message) ? 'Bitte zuerst update-163-fuer-helene-abstimmen.sql im Supabase-Editor ausführen.' : 'Fehler: ' + error.message, 'warn'); return; }
  body.innerHTML = `
    <p class="meta">Externe Abstimmungen (Radio, Awards …), bei denen Helene dabei ist. Sie erscheinen auf <a href="fuer-helene.html">„Für Helene abstimmen“</a>, solange sie aktiv sind und das Enddatum nicht vorbei ist. Ohne Punkte und Karten.</p>
    <form class="card" id="ev-form" style="display:grid;gap:.6rem;margin:1rem 0">
      <input type="hidden" name="id">
      <label>Titel <input name="titel" required maxlength="120" placeholder="z. B. Schlagerstar des Monats"></label>
      <label>Veranstalter <input name="veranstalter" maxlength="120" placeholder="z. B. Radio XY"></label>
      <label>Link zur Abstimmung (https://…) <input name="url" required type="url" pattern="https://.*"></label>
      <label>Kurzbeschreibung <textarea name="beschreibung" rows="2" maxlength="600"></textarea></label>
      <div style="display:flex;flex-wrap:wrap;gap:.8rem">
        <label>Wie oft? <select name="rhythmus"><option value="taeglich">täglich</option><option value="woechentlich">wöchentlich</option><option value="einmal">einmal</option></select></label>
        <label>Start <input name="start_am" type="datetime-local"></label>
        <label>Ende <input name="ende_am" type="datetime-local"></label>
        <label style="align-self:end"><input name="aktiv" type="checkbox" checked> sichtbar</label>
      </div>
      <div><button class="btn" type="submit">Speichern</button> <button class="btn btn-ghost" type="reset">Neu</button></div>
      <p class="msg" id="ev-msg"></p>
    </form>
    ${(data || []).map(v => `<article class="card" style="margin:.6rem 0">
      <strong>${esc(v.titel)}</strong> ${v.aktiv ? '' : '· <em>aus</em>'}<br>
      <span class="meta">${esc(v.veranstalter || '')} · ${RH[v.rhythmus]} · ${v.ende_am ? 'bis ' + new Date(v.ende_am).toLocaleString('de-DE', { timeZone: 'Europe/Berlin' }) : 'ohne Enddatum'}</span><br>
      <a href="${esc(v.url)}" target="_blank" rel="noopener" class="meta">${esc(v.url)}</a>
      <div style="margin-top:.5rem"><button class="btn btn-small" data-bearb="${v.id}">Bearbeiten</button> <button class="btn btn-small btn-ghost" data-loesch="${v.id}">Löschen</button></div>
    </article>`).join('') || msgHtml('Noch keine externen Votings eingetragen.', 'info')}`;
  const f = body.querySelector('#ev-form'), m = body.querySelector('#ev-msg');
  body.querySelectorAll('[data-bearb]').forEach(b => b.addEventListener('click', () => {
    const v = data.find(x => x.id === Number(b.dataset.bearb)); if (!v) return;
    for (const k of ['id', 'titel', 'veranstalter', 'url', 'beschreibung', 'rhythmus']) f.elements[k].value = v[k] ?? '';
    f.elements.start_am.value = lokal(v.start_am); f.elements.ende_am.value = lokal(v.ende_am); f.elements.aktiv.checked = v.aktiv;
    f.scrollIntoView({ behavior: 'smooth' });
  }));
  body.querySelectorAll('[data-loesch]').forEach(b => b.addEventListener('click', async () => {
    if (!confirm('Dieses Voting löschen?')) return;
    const { error: e } = await supabase.from('externe_votings').delete().eq('id', Number(b.dataset.loesch));
    if (e) return alert(e.message); zeigen(body);
  }));
  f.addEventListener('submit', async e => {
    e.preventDefault();
    const v = Object.fromEntries(new FormData(f));
    const row = { titel: v.titel.trim(), veranstalter: v.veranstalter.trim() || null, url: v.url.trim(), beschreibung: v.beschreibung.trim() || null,
      rhythmus: v.rhythmus, ende_am: zuZeit(v.ende_am), aktiv: f.elements.aktiv.checked };
    if (v.start_am) row.start_am = zuZeit(v.start_am);
    const q = v.id ? supabase.from('externe_votings').update(row).eq('id', Number(v.id)) : supabase.from('externe_votings').insert(row);
    const { error: e2 } = await q;
    if (e2) { m.textContent = 'Fehler: ' + e2.message; m.className = 'msg warn'; return; }
    zeigen(body);
  });
}
