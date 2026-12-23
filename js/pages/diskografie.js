import { supabase, initLayout, configured, esc, fmtDate, safeUrl, nl2p, msgHtml, zaehle } from '../app.js';
import { knoepfeHtml, affiliateStil } from '../affiliate.js';

const { profile } = await initLayout({ requireLogin: true });

// 🛒 Affiliate (jpc …): Mitglieder sehen nur freigeschaltete Produkte, Admins vorab eine Vorschau
let affPartner = [], affProdukte = [];
async function affiliateLaden() {
  try {
    const [p, pr] = await Promise.all([
      supabase.from('affiliate_partner').select('schluessel,name,aktiv,partner_id,knopf_text,einstellungen'),
      supabase.from('affiliate_produkte').select('id,partner,release_id,titel,format,produkt_url,aktiv,reihenfolge').order('reihenfolge').order('id'),
    ]);
    if (!p.error) affPartner = p.data || [];
    if (!pr.error) affProdukte = (pr.data || []).filter(x => x.aktiv && affPartner.some(z => z.schluessel === x.partner));
    if (affProdukte.length) affiliateStil();
  } catch { /* ohne Affiliate-Tabellen einfach weiter */ }
}
const affiliateLaedt = affiliateLaden();
function affiliateFuer(r) {
  const liste = affProdukte.filter(x => x.release_id === r.id);
  if (!liste.length) return '';
  const oeffentlich = liste.filter(x => affPartner.find(z => z.schluessel === x.partner)?.aktiv);
  if (oeffentlich.length === liste.length) return knoepfeHtml(liste, affPartner, 'diskografie');
  // Admin-Vorschau für noch nicht freigeschaltete Partner
  return knoepfeHtml(oeffentlich, affPartner, 'diskografie') + (profile?.is_admin ? knoepfeHtml(liste.filter(x => !oeffentlich.includes(x)), affPartner, 'diskografie', { vorschau: true }) : '');
}

const KATEGORIEN = [
  ['Standard-Album', 'Standard-Alben'],
  ['Live-Album', 'Live-Alben'],
  ['Kompilation', 'Kompilationen'],
  ['Besondere Ausgabe', 'Besondere Ausgaben'],
  ['Single/Maxi-CD', 'Singleauskopplungen'],
  // ['DVD & Blu-ray', 'DVD & Blu-ray'],   // erstmal ausgeblendet – zum Wieder-Einblenden die zwei // davor entfernen
];
const LAND = { DE: 'Deutschland', AT: 'Österreich', CH: 'Schweiz' };
const RANG = { Diamant: 3, Platin: 2, Gold: 1 };
const gruppen = document.getElementById('gruppen');
const dialog = document.getElementById('album-dialog');
let alben = [];

// ---------- Hilfen ----------
const jahr = d => d ? d.slice(0, 4) : '';
const zeilen = t => (t || '').split('\n').map(z => z.trim()).filter(Boolean);
function hoechste(liste = []) {
  return [...liste].sort((a, b) => (RANG[b.stufe] - RANG[a.stufe]) || (b.anzahl - a.anzahl))[0];
}
const awardText = a => `${a.anzahl > 1 ? a.anzahl + '× ' : ''}${a.stufe}`;

function coverHtml(r, gross = false) {
  const url = safeUrl(r.cover_url);
  return `<span class="cover-bild${gross ? ' gross' : ''}">
    ${url ? `<img src="${esc(url)}" alt="Cover: ${esc(r.titel)}" loading="lazy">`
          : `<span class="cover-platzhalter"><span class="cp-name">Helene Fischer</span><span class="cp-titel">${esc(r.titel)}</span></span>`}
  </span>`;
}

// ---------- Übersicht ----------
function karte(r, i) {
  const top = hoechste(r.auszeichnungen);
  return `<button class="cover-karte" type="button" data-id="${r.id}" style="--i:${i}">
    ${coverHtml(r)}
    <span class="cover-titel">${esc(r.titel)}</span>
    <span class="cover-jahr">${jahr(r.erscheinungsdatum)}${top ? ` <span class="award ${top.stufe.toLowerCase()}">${awardText(top)}</span>` : ''}</span>
  </button>`;
}

function render() {
  gruppen.innerHTML = KATEGORIEN.map(([typ, name], gi) => {
    const liste = alben.filter(r => r.typ === typ);
    if (!liste.length) return '';                       // leere Kategorien erstmal ausblenden – erscheinen, sobald etwas eingetragen ist
    const offen = gi === 0;
    return `<section class="disko-gruppe${offen ? ' offen' : ''}" data-typ="${esc(typ)}">
      <h2 class="disko-h2"><button class="disko-kopf" type="button" aria-expanded="${offen}" aria-controls="gruppe-${gi}">
        <span>${name}</span><span class="disko-anzahl">${liste.length}</span>
        <svg class="disko-pfeil" aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M6 9l6 6 6-6"/></svg>
      </button></h2>
      <div class="disko-inhalt" id="gruppe-${gi}"><div class="disko-innen">
        ${liste.length ? `<div class="cover-raster">${liste.map(karte).join('')}</div>`
          : '<p class="meta">Hier ist noch nichts eingetragen.</p>'}
      </div></div>
    </section>`;
  }).join('');
}

gruppen.addEventListener('click', e => {
  const kopf = e.target.closest('.disko-kopf');
  if (kopf) {
    const g = kopf.closest('.disko-gruppe');
    const offen = !g.classList.contains('offen');
    g.classList.toggle('offen', offen);
    kopf.setAttribute('aria-expanded', offen);
    // Cover beim Aufklappen erneut hereingleiten lassen
    if (offen) g.querySelectorAll('.cover-karte').forEach(k => { k.style.animation = 'none'; k.offsetWidth; k.style.animation = ''; });
    return;
  }
  const k = e.target.closest('.cover-karte');
  if (k) oeffne(Number(k.dataset.id));
});

// ---------- Detailansicht ----------
function oeffne(id) {
  const r = alben.find(a => a.id === id);
  if (!r) return;
  const titel = zeilen(r.trackliste);
  const mitwirkende = zeilen(r.mitwirkende);
  const aw = [...(r.auszeichnungen || [])].sort((a, b) => (RANG[b.stufe] - RANG[a.stufe]) || (b.anzahl - a.anzahl));
  const top = aw[0];
  const leer = t => `<p class="meta">${t}</p>`;

  dialog.querySelector('.dlg-inhalt').innerHTML = `
    <div class="dlg-cover">${coverHtml(r, true)}
      ${safeUrl(r.kauf_url) || safeUrl(r.stream_url) ? `<div class="dlg-kaufen">
        ${safeUrl(r.kauf_url) ? `<a class="btn" href="${esc(safeUrl(r.kauf_url))}" target="_blank" rel="noopener" data-stat="Album kaufen">
          <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M5 8h14l-1 12H6z"/><path d="M9 8V6a3 3 0 0 1 6 0v2"/></svg>
          CD / Vinyl kaufen</a>` : ''}
        ${safeUrl(r.stream_url) ? `<a class="btn btn-ghost" href="${esc(safeUrl(r.stream_url))}" target="_blank" rel="noopener" data-stat="Album streamen">
          <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="currentColor"><path d="M8 5v14l11-7z"/></svg>
          Jetzt streamen</a>` : ''}
      </div>` : ''}
      ${affiliateFuer(r)}
    </div>
    <div class="dlg-text">
      <p class="eyebrow">${esc(r.typ)}</p>
      <h2 id="dlg-titel">${esc(r.titel)}</h2>

      <dl class="dlg-fakten">
        <div><dt>Release</dt><dd>${r.erscheinungsdatum ? fmtDate(r.erscheinungsdatum) : '–'}${r.label ? ` · ${esc(r.label)}` : ''}</dd></div>
        <div><dt>Höchste Auszeichnung</dt><dd>${top
          ? `<span class="award ${top.stufe.toLowerCase()}">${awardText(top)}</span> ${esc(LAND[top.land] || top.land)}`
          : '–'}</dd></div>
      </dl>
      ${aw.length > 1 ? `<p class="dlg-alle-awards">${aw.map(a => `<span class="award ${a.stufe.toLowerCase()}">${esc(a.land)}: ${awardText(a)}</span>`).join('')}</p>` : ''}

      ${r.beschreibung ? `<div class="dlg-block">${nl2p(r.beschreibung)}</div>` : ''}

      <h3>Titelliste${titel.length ? ` <span class="meta">(${titel.length} Titel)</span>` : ''}</h3>
      ${titel.length ? `<ol class="titelliste${titel.length > 12 ? ' zweispaltig' : ''}">${titel.map(t => `<li>${esc(t)}</li>`).join('')}</ol>` : leer('Die Titelliste folgt.')}

      <h3>Mitwirkende</h3>
      ${mitwirkende.length ? `<ul class="mitwirkende">${mitwirkende.map(m => {
        const [name, ...rolle] = m.split(/\s+[–-]\s+/);
        return `<li><strong>${esc(name)}</strong>${rolle.length ? ` <span class="meta">${esc(rolle.join(' – '))}</span>` : ''}</li>`;
      }).join('')}</ul>` : leer('Noch keine Angaben.')}

      <h3>© Credits</h3>
      ${r.credits ? `<div class="credits">${nl2p(r.credits)}</div>` : leer('Noch keine Angaben.')}
    </div>`;
  dialog.showModal();
  zaehle('album', r.titel);
  history.replaceState(null, '', '#album-' + id);
}
const schliessen = () => { dialog.close(); };
dialog.querySelector('.dlg-zu').addEventListener('click', schliessen);
dialog.addEventListener('click', e => { if (e.target === dialog) schliessen(); });   // Klick neben das Fenster
dialog.addEventListener('close', () => history.replaceState(null, '', location.pathname));

// ---------- Laden ----------
if (configured) {
  const { data, error } = await supabase.from('releases').select('*, auszeichnungen(land,stufe,anzahl)')
    .order('erscheinungsdatum', { ascending: false, nullsFirst: false });
  if (error) gruppen.innerHTML = msgHtml(error.message, 'error');
  else {
    alben = data;
    render();
    const m = location.hash.match(/^#album-(\d+)$/);
    if (m) {
      const r = alben.find(a => a.id === Number(m[1]));
      if (r) {
        const g = [...gruppen.querySelectorAll('.disko-gruppe')].find(x => x.dataset.typ === r.typ);
        g?.classList.add('offen'); g?.querySelector('.disko-kopf').setAttribute('aria-expanded', 'true');
        await affiliateLaedt;
        oeffne(r.id);
      }
    }
  }
}
