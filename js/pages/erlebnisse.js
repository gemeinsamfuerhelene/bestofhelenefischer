import { supabase, initLayout, configured, getUser, esc, fmtDate, stars, nl2p, fanbildUrls, uploadImage, msgHtml, deFehler, heuteISO } from '../app.js';

await initLayout({ requireLogin: true });

const MAX_FOTOS = 6;
const $ = id => document.getElementById(id);
const formWrap = $('form-wrap');
const liste = $('liste');
let alle = [], urls = {};
let herzen = {};                       // bericht_id → { anzahl, meins }
const ich = (await getUser())?.id;

// ---------- Darstellung ----------
function konzertInfo(b) {
  const d = b.konzert_datum || b.konzerte?.datum;
  const stadt = b.konzert_stadt || b.konzerte?.stadt;
  const teile = [stadt, b.konzert_location || b.konzerte?.location].filter(Boolean).map(esc).join(', ');
  if (!d && !teile) return '';
  return `<p class="konzert-info-zeile"><span class="art-badge live">KONZERT</span>
    ${teile ? `<strong>${teile}</strong>` : ''}${d ? ` · ${fmtDate(d)}` : ''}${b.konzert_anlass ? ` · ${esc(b.konzert_anlass)}` : ''}</p>`;
}

// ---------- Herzen ❤️ ----------
function herzKnopf(b) {
  const h = herzen[b.id] || { anzahl: 0, meins: false };
  const zahl = h.anzahl ? `<span class="herz-zahl">${h.anzahl}</span>` : '';
  if (b.user_id === ich) {   // eigenes Erlebnis: nur anzeigen
    return `<p class="herz-leiste"><span class="herz-knopf herz-eigen" title="Herzen für dein Erlebnis">❤️ ${h.anzahl ? `${h.anzahl} ${h.anzahl === 1 ? 'Herz' : 'Herzen'} für dein Erlebnis` : 'Noch keine Herzen'}</span></p>`;
  }
  return `<p class="herz-leiste"><button type="button" class="herz-knopf${h.meins ? ' ist-meins' : ''}" data-herz="${b.id}" aria-pressed="${h.meins}"
      aria-label="${h.meins ? 'Herz zurücknehmen' : 'Herz schenken'}${h.anzahl ? ` – ${h.anzahl} ${h.anzahl === 1 ? 'Herz' : 'Herzen'}` : ''}">
      <span class="herz-symbol" aria-hidden="true">${h.meins ? '❤️' : '🤍'}</span>${zahl}</button>
    ${h.meins ? '' : '<span class="meta herz-tipp">Hat dich berührt? Schenk ein Herz.</span>'}</p>`;
}

async function herzenLaden(ids) {
  herzen = {};
  if (!ids.length) return;
  const { data } = await supabase.from('bericht_herzen').select('bericht_id,user_id').in('bericht_id', ids);
  for (const r of data || []) {
    const h = herzen[r.bericht_id] ??= { anzahl: 0, meins: false };
    h.anzahl++; if (r.user_id === ich) h.meins = true;
  }
}

liste.addEventListener('click', async e => {
  const k = e.target.closest('[data-herz]');
  if (!k || k.disabled) return;
  const id = Number(k.dataset.herz), h = herzen[id] ??= { anzahl: 0, meins: false };
  k.disabled = true;
  const vorher = { ...h };
  h.meins = !h.meins; h.anzahl += h.meins ? 1 : -1;                 // sofort anzeigen …
  const neu = (() => { const t = document.createElement('div'); t.innerHTML = herzKnopf(alle.find(b => b.id === id)); return t.firstElementChild; })();
  k.closest('.herz-leiste').replaceWith(neu);
  if (h.meins) neu.querySelector('.herz-knopf')?.classList.add('herz-puls');
  const { error } = h.meins
    ? await supabase.from('bericht_herzen').insert({ bericht_id: id })
    : await supabase.from('bericht_herzen').delete().eq('bericht_id', id).eq('user_id', ich);
  if (error && !/duplicate/i.test(error.message || '')) {          // … und bei Fehler zurückdrehen
    Object.assign(h, vorher);
    neu.replaceWith((() => { const t = document.createElement('div'); t.innerHTML = herzKnopf(alle.find(b => b.id === id)); return t.firstElementChild; })());
  }
});

function berichtCard(b) {
  const bilder = b.berichte_bilder || [];
  return `<article class="card bericht" id="bericht-${b.id}">
    <header><h3>${esc(b.titel)}</h3><span class="stars" aria-label="${b.bewertung} von 5 Sternen">${stars(b.bewertung)}</span></header>
    ${konzertInfo(b)}
    <p class="meta">von ${esc(b.profiles?.username || 'Fan')} · geteilt am ${fmtDate(b.created_at)}</p>
    ${nl2p(b.text)}
    ${bilder.length ? `<div class="galerie">${bilder.map(i => {
      const u = esc(urls[i.pfad] || '');
      return u ? `<a href="${u}" target="_blank" rel="noopener"><img src="${u}" alt="Fanfoto" loading="lazy"></a>` : '';
    }).join('')}</div>` : ''}
    ${herzKnopf(b)}
  </article>`;
}

function anzeigen() {
  const q = $('suche').value.trim().toLowerCase();
  const jahr = $('jahr').value;
  const rows = alle.filter(b => {
    const d = b.konzert_datum || b.konzerte?.datum || '';
    const ort = `${b.konzert_stadt || b.konzerte?.stadt || ''} ${b.konzert_location || b.konzerte?.location || ''} ${b.konzert_anlass || ''}`.toLowerCase();
    return (!jahr || d.startsWith(jahr)) && (!q || ort.includes(q));
  });
  liste.innerHTML = rows.length ? rows.map(berichtCard).join('')
    : `<p class="meta">${alle.length ? 'Keine Erlebnisse für diese Suche gefunden.' : 'Noch keine Erlebnisse – sei die/der Erste!'}</p>`;
  if (/^#bericht-\d+$/.test(location.hash)) document.querySelector(location.hash)?.scrollIntoView({ block: 'start' });
}

async function laden() {
  if (!configured) return;
  liste.innerHTML = '<p class="meta">Lade Erlebnisse …</p>';
  const { data, error } = await supabase.from('konzert_berichte')
    .select('id,user_id,titel,text,bewertung,created_at,konzert_datum,konzert_stadt,konzert_location,konzert_anlass,profiles(username),konzerte(datum,stadt,location),berichte_bilder(pfad)')
    .eq('freigegeben', true).order('created_at', { ascending: false }).limit(200);
  if (error) { liste.innerHTML = msgHtml(deFehler(error), 'error'); return; }
  alle = data;
  await herzenLaden(data.map(b => b.id)).catch(() => {});
  urls = await fanbildUrls(data.flatMap(b => (b.berichte_bilder || []).map(i => i.pfad)));
  const jahre = [...new Set(data.map(b => (b.konzert_datum || b.konzerte?.datum || '').slice(0, 4)).filter(Boolean))].sort().reverse();
  const sel = $('jahr'), alt = sel.value;
  sel.innerHTML = '<option value="">Alle Jahre</option>' + jahre.map(j => `<option>${j}</option>`).join('');
  sel.value = jahre.includes(alt) ? alt : '';
  anzeigen();
}
$('suche').addEventListener('input', anzeigen);
$('jahr').addEventListener('input', anzeigen);

// ---------- Formular ----------
const user = await getUser();
if (!user) {
  formWrap.innerHTML = `<div class="card cta"><p style="margin:0"><a href="login.html?next=erlebnisse.html">Melde dich an</a>, um dein Erlebnis zu teilen.</p></div>`;
} else {
  formWrap.innerHTML = `<form class="card form" id="bericht-form">
    <h2>Dein Konzerterlebnis teilen</h2>
    <fieldset class="konzert-felder">
      <legend>Dein Konzert</legend>
      <div class="field"><label for="b_datum">Datum des Konzerts *</label>
        <input id="b_datum" name="konzert_datum" type="date" required max="${heuteISO()}"></div>
      <div class="field"><label for="b_stadt">Stadt *</label>
        <input id="b_stadt" name="konzert_stadt" required maxlength="80" placeholder="z. B. Hamburg" autocomplete="address-level2"></div>
      <div class="field"><label for="b_location">Location <small>(freiwillig)</small></label>
        <input id="b_location" name="konzert_location" maxlength="120" placeholder="z. B. Volksparkstadion"></div>
      <div class="field"><label for="b_anlass">Tour / Anlass <small>(freiwillig)</small></label>
        <input id="b_anlass" name="konzert_anlass" maxlength="120" placeholder="z. B. 360° Stadion Tour, Festival, TV-Aufzeichnung"></div>
    </fieldset>
    <div class="field"><label for="b_titel">Überschrift *</label>
      <input id="b_titel" name="titel" required minlength="3" maxlength="120" placeholder="z. B. Gänsehaut pur in Hamburg!"></div>
    <div class="field"><label>Deine Bewertung *</label>
      <div class="rating">${[5, 4, 3, 2, 1].map(n => `<input type="radio" name="bewertung" id="r${n}" value="${n}" required><label for="r${n}" title="${n} Sterne">★</label>`).join('')}</div></div>
    <div class="field"><label for="b_text">Dein Erlebnis &amp; Feedback *</label>
      <textarea id="b_text" name="text" rows="7" required minlength="10" maxlength="5000" placeholder="Wie war die Stimmung? Was war dein Highlight? Wie waren Sound, Show und Organisation?"></textarea></div>
    <div class="field"><span class="feld-titel">Fotos <small>(freiwillig, max. ${MAX_FOTOS}, je max. 5 MB, JPG/PNG/WebP)</small></span>
      <div class="upload">
        <input id="b_bilder" name="bilder" type="file" accept="image/jpeg,image/png,image/webp" multiple class="upload-input">
        <label for="b_bilder" class="btn upload-btn">
          <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/></svg>
          Fotos auswählen</label>
        <span class="upload-info" aria-live="polite">Noch keine Fotos ausgewählt</span>
      </div>
      <div class="upload-vorschau"></div></div>
    <label class="check"><input type="checkbox" required> <span>Ich habe die Fotos selbst gemacht und bin einverstanden, dass sie hier veröffentlicht werden. Andere erkennbare Personen haben zugestimmt.</span></label>
    <div class="actions"><button class="btn" type="submit">Veröffentlichen</button></div>
    <div class="msg" aria-live="polite"></div>
  </form>`;

  const form = $('bericht-form');
  const f = form.elements;

  // Foto-Auswahl: Anzahl anzeigen + kleine Vorschau
  const info = form.querySelector('.upload-info'), vorschau = form.querySelector('.upload-vorschau');
  let vorschauUrls = [];
  function fotosAnzeigen() {
    vorschauUrls.forEach(URL.revokeObjectURL);
    const files = [...f['bilder'].files];
    vorschauUrls = files.map(file => URL.createObjectURL(file));
    info.textContent = !files.length ? 'Noch keine Fotos ausgewählt'
      : files.length > MAX_FOTOS ? `${files.length} Fotos ausgewählt – bitte höchstens ${MAX_FOTOS}`
      : `${files.length} ${files.length === 1 ? 'Foto' : 'Fotos'} ausgewählt`;
    info.classList.toggle('zu-viele', files.length > MAX_FOTOS);
    vorschau.innerHTML = vorschauUrls.map((u, i) => `<img src="${u}" alt="Ausgewähltes Foto ${i + 1}">`).join('');
  }
  f['bilder'].addEventListener('change', fotosAnzeigen);
  form.addEventListener('reset', () => setTimeout(fotosAnzeigen));
  form.addEventListener('submit', async e => {
    e.preventDefault();
    const msg = form.querySelector('.msg');
    const btn = form.querySelector('button[type=submit]');
    if (!form.reportValidity()) return;
    const files = [...f['bilder'].files];
    if (files.length > MAX_FOTOS) { msg.innerHTML = msgHtml(`Bitte maximal ${MAX_FOTOS} Fotos auswählen.`, 'error'); return; }
    if (f['konzert_datum'].value > heuteISO()) { msg.innerHTML = msgHtml('Das Konzertdatum darf nicht in der Zukunft liegen.', 'error'); return; }

    btn.disabled = true;
    msg.innerHTML = '<p class="meta">Wird gespeichert …</p>';
    try {
      const v = n => f[n].value.trim() || null;
      const { data: bericht, error } = await supabase.from('konzert_berichte').insert({
        konzert_datum: v('konzert_datum'), konzert_stadt: v('konzert_stadt'),
        konzert_location: v('konzert_location'), konzert_anlass: v('konzert_anlass'),
        titel: v('titel'), text: v('text'), bewertung: Number(f['bewertung'].value),
      }).select('id').single();
      if (error) throw error;

      for (const [i, file] of files.entries()) {
        msg.innerHTML = `<p class="meta">Lade Foto ${i + 1} von ${files.length} hoch …</p>`;
        const pfad = await uploadImage('fanbilder', file, `${user.id}/${bericht.id}`);
        const { error: e2 } = await supabase.from('berichte_bilder').insert({ bericht_id: bericht.id, pfad });
        if (e2) throw e2;
      }
      form.reset();
      msg.innerHTML = msgHtml('Danke! Dein Erlebnis ist jetzt online. 💖', 'ok');
      window.dispatchEvent(new Event('fanwelt:aktion'));
      laden();
    } catch (err) {
      msg.innerHTML = msgHtml(err.message?.startsWith('"') ? err.message : deFehler(err), 'error');
    } finally {
      btn.disabled = false;
    }
  });
}

laden();
