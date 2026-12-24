// 🛒 Admin-Reiter „Affiliate-Links“ (unter 💿 Musik)
// Partner zentral ein-/ausschalten, Produktlinks hinterlegen, Affiliate-Links erzeugen und kopieren, Vorschau der Knöpfe.
import { supabase, esc, msgHtml, deFehler } from './app.js';
import { PARTNER, SUBIDS, HINWEIS, affiliateLink, partnerCfg, knoepfeHtml, affiliateStil } from './affiliate.js';

const FORMATE = ['CD', 'Vinyl', 'Single-CD', 'Maxi-CD', 'Limitierte Edition', 'Box-Set', 'DVD', 'Blu-ray', 'Übersicht', 'Mein Schiff 2', 'Mein Schiff 3', 'Mein Schiff Flow', 'Sonstiges'];
const BEREICHE = { diskografie: '💿 Diskografie', fleetopia: '⚓ Fleetopia' };

export async function zeigen(body) {
  affiliateStil();
  body.innerHTML = '<p class="meta">Lade …</p>';
  const [p, pr, rel] = await Promise.all([
    supabase.from('affiliate_partner').select('*').order('schluessel'),
    supabase.from('affiliate_produkte').select('*').order('reihenfolge').order('id'),
    supabase.from('releases').select('id,titel,typ,erscheinungsdatum').order('erscheinungsdatum', { ascending: false, nullsFirst: false }),
  ]);
  if (p.error) { body.innerHTML = msgHtml('Die Affiliate-Tabellen fehlen noch – bitte zuerst update-124 im Supabase-Editor ausführen.', 'warn'); return; }
  const partner = p.data || [], produkte = pr.data || [], releases = rel.data || [];
  const relName = id => releases.find(r => r.id === id)?.titel || '–';
  const cfgVon = k => partnerCfg(partner.find(z => z.schluessel === k));
  const refsVon = k => PARTNER[k]?.refs(cfgVon(k)) || [];
  const linkFuer = (x, ref) => affiliateLink(x.partner, x.produkt_url, ref || refsVon(x.partner)[0], cfgVon(x.partner));

  body.innerHTML = `<style>
.af-grid{display:grid;gap:1rem}
.af-karte{border:1px solid var(--border);border-radius:14px;padding:1rem 1.1rem;background:var(--surface)}
.af-karte h3{margin:0 0 .6rem;font-size:1.05rem}
.af-partner{display:flex;flex-wrap:wrap;gap:.8rem;align-items:center;justify-content:space-between}
.af-status{padding:.25rem .7rem;border-radius:999px;font-size:.8rem;font-weight:700}
.af-status.an{background:rgba(120,200,140,.18);color:#a9e7b8;border:1px solid rgba(120,200,140,.5)}
.af-status.aus{background:rgba(243,220,140,.12);color:#f3dc8c;border:1px solid rgba(243,220,140,.45)}
.af-felder{display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:.6rem}
.af-felder label{display:flex;flex-direction:column;gap:.25rem;font-size:.82rem}
.af-ausgabe{margin-top:.6rem;padding:.6rem .7rem;border-radius:10px;background:rgba(0,0,0,.25);font-family:ui-monospace,monospace;font-size:.78rem;word-break:break-all}
.af-ausgabe.fehler{color:#ffb3b3}
.af-tab{width:100%;border-collapse:collapse;font-size:.88rem}.af-tab th,.af-tab td{padding:.45rem .5rem;border-bottom:1px solid var(--border);text-align:left;vertical-align:top}
.af-tab tr.aus td{opacity:.5}
.af-tab td:last-child{width:1%;white-space:nowrap}.af-tab .af-mini{flex-wrap:nowrap}.af-tab .btn-small{padding:.4rem .7rem;font-size:.68rem}
@media(max-width:760px){.af-tab .af-mini{flex-wrap:wrap}.af-tab td:last-child{white-space:normal}}
.af-mini{display:flex;flex-wrap:wrap;gap:.3rem}
.af-vorschau-box{max-width:420px;padding:1rem;border-radius:16px;background:#2a070d;border:1px solid rgba(243,220,140,.3)}
</style>
  <div class="af-grid">
    <div class="af-karte">
      <h3>🛒 Affiliate-Partner</h3>
      <p class="meta" style="margin:0 0 .7rem">Erst wenn ein Partner <b>öffentlich aktiv</b> ist, sehen Mitglieder seine Knöpfe. Vorher siehst nur du sie als Vorschau in der Diskografie.
        Keine Klick-Zählung, keine Cookies auf unserer Seite, keine Sammelpunkte für Käufe.</p>
      ${partner.map(z => `<div class="af-partner" data-partner="${esc(z.schluessel)}">
        <div><strong>${esc(z.name)}</strong> <span class="meta">· Partner-ID ${esc(z.partner_id)}${z.einstellungen?.provision ? ` · ${esc(z.einstellungen.provision)} Provision` : ''}${z.einstellungen?.cookie_tage ? ` · Cookie ${esc(z.einstellungen.cookie_tage)} Tag` : ''}</span></div>
        <span class="af-status ${z.aktiv ? 'an' : 'aus'}">${z.aktiv ? '✓ öffentlich aktiv' : '⏸ aus – nur Vorschau'}</span>
        <button class="btn btn-small ${z.aktiv ? 'btn-ghost' : ''}" type="button" data-schalter="${esc(z.schluessel)}">${z.aktiv ? 'Ausschalten' : 'Öffentlich aktivieren'}</button>
      </div>`).join('') || '<p class="meta">Noch kein Partner angelegt.</p>'}
    </div>

    <div class="af-karte">
      <h3>🔗 Link-Generator</h3>
      <div class="af-felder">
        <label>Partner<select name="g_partner">${partner.map(z => `<option value="${esc(z.schluessel)}">${esc(z.name)}</option>`).join('')}</select></label>
        <label style="grid-column:span 2">Gewöhnlicher Produktlink / Zielseite<input name="g_url" type="url" placeholder="jpc-Produktseite oder Fleetopia-Seite bei meinschiff.com"></label>
        <label><span id="af-g-refname">Seitenbereich (SubID)</span><select name="g_subid"></select></label>
      </div>
      <div class="af-ausgabe" id="af-g-aus">Produktlink einfügen – der Affiliate-Link erscheint hier.</div>
      <div class="af-mini" style="margin-top:.5rem"><button class="btn btn-small" type="button" id="af-g-kopie" disabled>📋 Kopieren</button>
        <a class="btn btn-small btn-ghost" id="af-g-test" href="#" target="_blank" rel="sponsored nofollow noopener" hidden>↗ Testen (öffnet den Partner)</a></div>
      <p class="meta" style="margin:.5rem 0 0">⚠️ Affiliate-Links vorerst nur auf der Fanseite verwenden – nicht auf Instagram, WhatsApp oder X.</p>
    </div>

    <div class="af-karte">
      <h3 id="af-form-titel">➕ Produkt hinterlegen</h3>
      <form id="af-form" class="af-felder">
        <input type="hidden" name="id">
        <label>Partner<select name="partner">${partner.map(z => `<option value="${esc(z.schluessel)}">${esc(z.name)}</option>`).join('')}</select></label>
        <label>Bereich<select name="bereich">${Object.entries(BEREICHE).map(([k, v]) => `<option value="${k}">${v}</option>`).join('')}</select></label>
        <label style="grid-column:span 2">Diskografie-Eintrag (nur Diskografie)<select name="release_id"><option value="">– nicht verknüpft –</option>${releases.map(r => `<option value="${r.id}">${esc(r.titel)} (${esc(r.typ)}${r.erscheinungsdatum ? ', ' + r.erscheinungsdatum.slice(0, 4) : ''})</option>`).join('')}</select></label>
        <label>Format<select name="format">${FORMATE.map(f => `<option>${f}</option>`).join('')}</select></label>
        <label style="grid-column:span 2">Titel (für dich)<input name="titel" required maxlength="120" placeholder="z. B. WIR (Vinyl)"></label>
        <label style="grid-column:1/-1">Gewöhnlicher Produktlink / Zielseite (beim Partner kopiert)<input name="produkt_url" type="url" required placeholder="https://www.jpc.de/jpcng/…/hnum/… oder https://www.meinschiff.com/de/fleetopia"></label>
        <label style="grid-column:1/-1">Notiz (optional)<input name="notiz" maxlength="200" placeholder="z. B. Limitierte Edition mit Bonus-CD – geprüft am …"></label>
        <div class="af-mini" style="grid-column:1/-1"><button class="btn" type="submit">Speichern</button><button class="btn btn-ghost" type="button" id="af-neu" hidden>Abbrechen</button></div>
      </form>
      <div class="af-ausgabe" id="af-f-aus" hidden></div>
      <div class="msg" aria-live="polite"></div>
    </div>

    <div class="af-karte">
      <h3>📦 Hinterlegte Produkte (${produkte.length})</h3>
      <div class="table-wrap"><table class="af-tab"><thead><tr><th>Produkt</th><th>Format</th><th>Diskografie</th><th>Status</th><th></th></tr></thead><tbody>
      ${produkte.map(x => `<tr class="${x.aktiv ? '' : 'aus'}"><td><strong>${esc(x.titel)}</strong><br><span class="meta">${esc(PARTNER[x.partner]?.name || x.partner)} · ${esc(BEREICHE[x.bereich || 'diskografie'] || '')}${linkFuer(x) ? '' : ' · ⚠️ Link ungültig'}${x.notiz ? ' · ' + esc(x.notiz) : ''}</span></td>
        <td>${esc(x.format)}</td><td>${esc(relName(x.release_id))}</td><td>${x.aktiv ? 'aktiv' : 'deaktiviert'}</td>
        <td><div class="af-mini">
          <button class="btn btn-small btn-ghost" type="button" data-kopie="${x.id}">📋 Link</button>
          <button class="btn btn-small btn-ghost" type="button" data-bearbeiten="${x.id}">Bearbeiten</button>
          <button class="btn btn-small btn-ghost" type="button" data-umschalten="${x.id}">${x.aktiv ? 'Deaktivieren' : 'Aktivieren'}</button>
          <button class="btn btn-small btn-ghost" type="button" data-loeschen="${x.id}">Löschen</button></div></td></tr>`).join('') || '<tr><td colspan="5" class="meta">Noch keine Produkte.</td></tr>'}
      </tbody></table></div>
    </div>

    <div class="af-karte">
      <h3>👀 Vorschau der Kaufknöpfe</h3>
      <p class="meta" style="margin:0 0 .6rem">So erscheinen die Knöpfe im Album-Fenster der Diskografie (aktive Produkte des ersten verknüpften Albums):</p>
      <div class="af-vorschau-box">${(() => {
        const r0 = produkte.find(x => x.aktiv && x.release_id)?.release_id;
        const liste = produkte.filter(x => x.aktiv && x.release_id === r0);
        return liste.length ? `<p style="margin:0 0 .3rem;font-weight:700">${esc(relName(r0))}</p>` + knoepfeHtml(liste, partner, 'diskografie') : '<p class="meta">Noch kein aktives, verknüpftes Produkt.</p>';
      })()}</div>
      <p class="meta" style="margin:.6rem 0 0">Pflichthinweis direkt am Knopf: „${esc(HINWEIS)}“</p>
      ${(() => {
        const fl = produkte.filter(x => x.aktiv && x.bereich === 'fleetopia');
        if (!fl.length) return '';
        const ref = refsVon(fl[0].partner)[0];
        return `<p class="meta" style="margin:1.2rem 0 .6rem">⚓ So erscheinen die Fleetopia-Buchungsknöpfe später auf der Themenseite (Klickreferenz „${esc(ref)}“):</p>
          <div class="af-vorschau-box" style="background:#0d1b33">${knoepfeHtml(fl, partner, ref)}</div>`;
      })()}
    </div>
  </div>`;

  const msg = (t, art = 'ok') => { body.querySelector('.msg').innerHTML = msgHtml(t, art); };
  const neuLaden = () => zeigen(body);
  const kopieren = async text => { try { await navigator.clipboard.writeText(text); return true; } catch { prompt('Zum Kopieren:', text); return false; } };

  // Partner an/aus
  body.querySelectorAll('[data-schalter]').forEach(b => b.onclick = async () => {
    const z = partner.find(x => x.schluessel === b.dataset.schalter), an = !z.aktiv;
    if (an && !confirm(`${z.name}-Knöpfe jetzt für alle Mitglieder sichtbar machen?\n\nBitte vorher die Datenschutzerklärung (Abschnitt „Affiliate-Links“) prüfen.`)) return;
    const { error } = await supabase.from('affiliate_partner').update({ aktiv: an, geaendert_am: new Date().toISOString() }).eq('schluessel', z.schluessel);
    if (error) return alert(deFehler(error));
    neuLaden();
  });

  // Generator
  const g = n => body.querySelector(`[name="${n}"]`);
  const gAus = body.querySelector('#af-g-aus'), gKopie = body.querySelector('#af-g-kopie'), gTest = body.querySelector('#af-g-test');
  const refsSetzen = () => {
    const k = g('g_partner').value;
    g('g_subid').innerHTML = refsVon(k).map(r => `<option>${esc(r)}</option>`).join('');
    body.querySelector('#af-g-refname').textContent = PARTNER[k]?.refName === 'Klickreferenz' ? 'Klickreferenz (AWIN)' : 'Seitenbereich (SubID)';
  };
  refsSetzen();
  g('g_partner').addEventListener('change', () => { refsSetzen(); generieren(); });
  const generieren = () => {
    const url = g('g_url').value.trim();
    if (!url) { gAus.textContent = 'Produktlink einfügen – der Affiliate-Link erscheint hier.'; gAus.classList.remove('fehler'); gKopie.disabled = true; gTest.hidden = true; return; }
    const z = partner.find(x => x.schluessel === g('g_partner').value);
    const link = affiliateLink(g('g_partner').value, url, g('g_subid').value, partnerCfg(z));
    gAus.textContent = link || (g('g_partner').value === 'meinschiff' ? '❌ Keine Fleetopia-Seite bei meinschiff.com (erlaubt: /de/fleetopia oder Fleetopia-Reiseseiten).' : '❌ Kein gültiger Produktlink dieses Partners (bei jpc: Link einer Produktseite mit „…/art/…/hnum/…“).');
    gAus.classList.toggle('fehler', !link); gKopie.disabled = !link; gTest.hidden = !link; if (link) gTest.href = link;
  };
  ['g_url', 'g_partner', 'g_subid'].forEach(n => g(n).addEventListener('input', generieren));
  gKopie.onclick = async () => { if (await kopieren(gAus.textContent)) { gKopie.textContent = '✓ Kopiert'; setTimeout(() => { gKopie.textContent = '📋 Kopieren'; }, 1500); } };

  // Formular
  const form = body.querySelector('#af-form'), fAus = body.querySelector('#af-f-aus');
  const pruefen = () => {
    const k = form.partner.value, ref = refsVon(k)[0];
    const link = affiliateLink(k, form.produkt_url.value, ref, cfgVon(k));
    fAus.hidden = !form.produkt_url.value.trim();
    fAus.textContent = link ? `✓ Gültig · Affiliate-Link (${ref}): ${link}` : '❌ Kein gültiger Link dieses Partners.';
    fAus.classList.toggle('fehler', !link);
    return link;
  };
  const bereichPassend = () => { if (form.partner.value === 'meinschiff') { form.bereich.value = 'fleetopia'; form.release_id.value = ''; } form.release_id.disabled = form.bereich.value === 'fleetopia'; };
  form.produkt_url.addEventListener('input', pruefen); form.partner.addEventListener('change', () => { bereichPassend(); pruefen(); }); form.bereich.addEventListener('change', bereichPassend);
  form.onsubmit = async e => {
    e.preventDefault();
    if (!pruefen()) return msg('Bitte einen gültigen Produktlink eintragen.', 'error');
    const fleet = form.bereich.value === 'fleetopia';
    const daten = { partner: form.partner.value, bereich: form.bereich.value, release_id: !fleet && form.release_id.value ? Number(form.release_id.value) : null, format: form.format.value,
      titel: form.titel.value.trim(), produkt_url: PARTNER[form.partner.value].pruefen(form.produkt_url.value, cfgVon(form.partner.value)).url, notiz: form.notiz.value.trim() || null };
    const res = form.id.value ? await supabase.from('affiliate_produkte').update(daten).eq('id', Number(form.id.value))
      : await supabase.from('affiliate_produkte').insert(daten);
    if (res.error) return msg(deFehler(res.error), 'error');
    neuLaden();
  };
  body.querySelector('#af-neu').onclick = () => neuLaden();

  body.querySelector('.af-tab').onclick = async e => {
    const b = e.target.closest('button'); if (!b) return;
    const x = produkte.find(y => String(y.id) === (b.dataset.kopie || b.dataset.bearbeiten || b.dataset.umschalten || b.dataset.loeschen));
    if (!x) return;
    if (b.dataset.kopie) {
      const link = linkFuer(x); if (!link) return alert('Der hinterlegte Produktlink ist ungültig.');
      if (await kopieren(link)) { b.textContent = '✓ Kopiert'; setTimeout(() => { b.textContent = '📋 Link'; }, 1500); }
    }
    if (b.dataset.bearbeiten) {
      form.id.value = x.id; form.partner.value = x.partner; form.bereich.value = x.bereich || 'diskografie'; form.release_id.value = x.release_id ?? ''; form.release_id.disabled = form.bereich.value === 'fleetopia'; form.format.value = FORMATE.includes(x.format) ? x.format : 'Sonstiges';
      form.titel.value = x.titel; form.produkt_url.value = x.produkt_url; form.notiz.value = x.notiz || '';
      body.querySelector('#af-form-titel').textContent = '✏️ Produkt bearbeiten'; body.querySelector('#af-neu').hidden = false; pruefen();
      form.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
    if (b.dataset.umschalten) {
      const { error } = await supabase.from('affiliate_produkte').update({ aktiv: !x.aktiv }).eq('id', x.id);
      if (error) return msg(deFehler(error), 'error'); neuLaden();
    }
    if (b.dataset.loeschen) {
      if (!confirm(`„${x.titel}“ wirklich löschen? (Deaktivieren geht auch.)`)) return;
      const { error } = await supabase.from('affiliate_produkte').delete().eq('id', x.id);
      if (error) return msg(deFehler(error), 'error'); neuLaden();
    }
  };
}
