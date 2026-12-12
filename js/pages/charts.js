import { supabase, initLayout, configured, esc, fmtDate, msgHtml, safeUrl } from '../app.js';

await initLayout({ requireLogin: true });

const $ = id => document.getElementById(id);
let daten = [], typ = 'Album', covers = { id: {}, titel: {} };

// Chartbewegung: genau das, was im Adminbereich eingetragen wurde – nichts wird berechnet
const BEWEGUNG = {
  'Aufgestiegen':   { kl: 'auf',    farbe: '#22A068', svg: '<path d="M8 3.5 13 11H3z"/>' },
  'Abgestiegen':    { kl: 'ab',     farbe: '#DC3545', svg: '<path d="M8 12.5 3 5h10z"/>' },
  'Unverändert':    { kl: 'gleich', farbe: '#9CA3AF', svg: '<rect x="3.5" y="6.5" width="9" height="3" rx="1"/>' },
  'Neueinstieg':    { kl: 'neu',    farbe: '#D4AF37', svg: '<path d="m8 2.5 1.7 3.6 3.9.5-2.9 2.7.8 3.9L8 11.3l-3.5 1.9.8-3.9-2.9-2.7 3.9-.5z"/>' },
  'Wiedereinstieg': { kl: 'wieder', farbe: '#3B82F6', svg: '<path d="M12.6 6.2A5 5 0 1 0 13 9" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/><path d="M13.6 2.8v4.1H9.5z"/>' },
};
// Länder mit offizieller Quelle (Name der Charts + Link)
const QUELLEN = {
  'DE': ["Offizielle Deutsche Charts · ermittelt von GfK Entertainment", "https://www.offiziellecharts.de"],
  'AT': ["Ö3 Austria Top 40", "https://oe3.orf.at/charts"],
  'CH': ["Schweizer Hitparade", "https://hitparade.ch"],
  'NL': ["Dutch Charts (Album Top 100)", "https://dutchcharts.nl"],
  'BE-VL': ["Ultratop Flandern", "https://www.ultratop.be/nl"],
  'BE-WA': ["Ultratop Wallonie", "https://www.ultratop.be/fr"],
  'LU': ["Luxemburger Charts", "https://www.ifpi.lu"],
  'DK': ["Hitlisten", "https://hitlisten.nu"],
  'SE': ["Sverigetopplistan", "https://www.sverigetopplistan.se"],
  'NO': ["VG-lista", "https://www.topplista.no"],
  'PL': ["OLiS", "https://olis.pl"],
  'CZ': ["IFPI ČR", "https://www.ifpicr.cz"],
  'HU': ["MAHASZ", "https://slagerlistak.hu"],
  'IT': ["FIMI", "https://www.fimi.it"],
  'FR': ["SNEP", "https://snepmusique.com"],
  'UK': ["Official Charts", "https://www.officialcharts.com"],
};
const LANDNAMEN = {'DE': "Deutschland", 'AT': "Österreich", 'CH': "Schweiz", 'NL': "Niederlande", 'BE-VL': "Belgien (Flandern)", 'BE-WA': "Belgien (Wallonie)", 'LU': "Luxemburg", 'DK': "Dänemark", 'SE': "Schweden", 'NO': "Norwegen", 'PL': "Polen", 'CZ': "Tschechien", 'HU': "Ungarn", 'IT': "Italien", 'FR': "Frankreich", 'UK': "Großbritannien", 'EU': "Europa / weitere"};
// Kleine Flaggen – selbst gezeichnet, damit sie überall gleich aussehen (auch unter Windows)
const quer = (...f) => f.map((c, i) => `<rect y="${i * 12 / f.length}" width="18" height="${12 / f.length + .05}" fill="${c}"/>`).join('');
const hoch = (...f) => f.map((c, i) => `<rect x="${i * 18 / f.length}" width="${18 / f.length + .05}" height="12" fill="${c}"/>`).join('');
const nord = (g, k, k2) => `<rect width="18" height="12" fill="${g}"/><rect x="5" width="3" height="12" fill="${k}"/><rect y="4.5" width="18" height="3" fill="${k}"/>${k2 ? `<rect x="5.75" width="1.5" height="12" fill="${k2}"/><rect y="5.25" width="18" height="1.5" fill="${k2}"/>` : ''}`;
const FLAGGEN = {
  DE: quer('#000', '#dd0000', '#ffce00'), AT: quer('#c8102e', '#fff', '#c8102e'), NL: quer('#ae1c28', '#fff', '#21468b'),
  LU: quer('#ed2939', '#fff', '#00a1de'), HU: quer('#cd2a3e', '#fff', '#436f4d'), PL: quer('#fff', '#dc143c'),
  BE: hoch('#000', '#fdda24', '#ef3340'), IT: hoch('#009246', '#fff', '#ce2b37'), FR: hoch('#0055a4', '#fff', '#ef4135'),
  CH: '<rect width="18" height="12" fill="#d52b1e"/><rect x="7.8" y="2.6" width="2.4" height="6.8" fill="#fff"/><rect x="5.6" y="4.8" width="6.8" height="2.4" fill="#fff"/>',
  DK: nord('#c8102e', '#fff'), SE: nord('#006aa7', '#fecc02'), NO: nord('#ba0c2f', '#fff', '#00205b'),
  CZ: '<rect width="18" height="6" fill="#fff"/><rect y="6" width="18" height="6" fill="#d7141a"/><path d="M0 0 9 6 0 12z" fill="#11457e"/>',
  UK: '<rect width="18" height="12" fill="#012169"/><path d="M0 0 18 12M18 0 0 12" stroke="#fff" stroke-width="2.4"/><path d="M0 0 18 12M18 0 0 12" stroke="#c8102e" stroke-width=".9"/><path d="M9 0v12M0 6h18" stroke="#fff" stroke-width="4"/><path d="M9 0v12M0 6h18" stroke="#c8102e" stroke-width="2.2"/>',
  EU: '<rect width="18" height="12" fill="#003399"/>' + Array.from({ length: 12 }, (_, i) => `<circle cx="${(9 + Math.cos(i / 12 * 6.283) * 3.6).toFixed(2)}" cy="${(6 + Math.sin(i / 12 * 6.283) * 3.6).toFixed(2)}" r=".55" fill="#ffcc00"/>`).join(''),
};
const flagge = land => { const f = FLAGGEN[land] || FLAGGEN[land.split('-')[0]]; return f ? `<svg class="cw-flagge" viewBox="0 0 18 12" aria-hidden="true">${f}</svg>` : ''; };

const datumKurz = d => fmtDate(d, { day: '2-digit', month: '2-digit', year: 'numeric' });
const schluessel = r => `${r.titel.trim().toLowerCase()}|${r.typ}|${r.land}`;

// Kleines Cover aus der Diskografie (über die Verknüpfung oder den gleichen Titel)
function coverHtml(r) {
  const url = r.cover_url || covers.id[r.release_id] || covers.titel[r.titel.trim().toLowerCase()];
  const sicher = url && safeUrl(url);
  return sicher
    ? `<img class="cw-cover" src="${esc(sicher)}" alt="" loading="lazy" decoding="async" width="44" height="44">`
    : `<span class="cw-cover cw-cover-leer" aria-hidden="true">${esc(r.titel.trim().charAt(0).toUpperCase())}</span>`;
}

function symbol(b, klein) {
  const m = BEWEGUNG[b];
  if (!m) return `<span class="cw-bew cw-leer" aria-hidden="true"></span>`;
  return `<span class="cw-bew cw-b-${m.kl}${klein ? ' cw-klein' : ''}" style="--bf:${m.farbe}" title="${esc(b)}" role="img" aria-label="${esc(b)}"><svg viewBox="0 0 16 16" aria-hidden="true">${m.svg}</svg></span>`;
}

// ---------- Historischer Verlauf: kleine Linie + alle eingetragenen Wochen ----------
function verlaufHtml(r) {
  const liste = daten.filter(x => schluessel(x) === schluessel(r)).sort((a, b) => a.datum.localeCompare(b.datum));
  const W = 560, H = 150, pl = 34, pr = 14, pt = 14, pb = 26;
  const max = Math.max(10, ...liste.map(x => x.position));
  // x nach echtem Datum: nachgetragene Wochen landen an der richtigen Stelle, Lücken bleiben sichtbar
  const t = liste.map(x => new Date(x.datum + 'T12:00:00').getTime());
  const spanne = (t.at(-1) - t[0]) || 1;
  const xs = i => liste.length === 1 ? (pl + W - pr) / 2 : pl + (t[i] - t[0]) * (W - pl - pr) / spanne;
  // Datumsbeschriftung nur, wo Platz ist (erstes und letztes immer)
  const zeigeDatum = liste.map(() => false);
  if (liste.length) { zeigeDatum[0] = true; zeigeDatum[liste.length - 1] = true; }
  for (let i = 1, letzte = xs(0); i < liste.length - 1; i++)
    if (xs(i) - letzte >= (letzte === xs(0) ? 88 : 62) && xs(liste.length - 1) - xs(i) >= 88) { zeigeDatum[i] = true; letzte = xs(i); }
  const ys = p => pt + (p - 1) * (H - pt - pb) / (max - 1);
  const ticks = [1, Math.round(max / 2), max].filter((v, i, a) => a.indexOf(v) === i);
  const svg = liste.length < 2 ? '' : `<svg class="cw-linie" viewBox="0 0 ${W} ${H}" role="img" aria-label="Chartverlauf von ${esc(r.titel)}">
      ${ticks.map(t => `<line x1="${pl}" x2="${W - pr}" y1="${ys(t)}" y2="${ys(t)}" class="cw-gitter"/><text x="${pl - 8}" y="${ys(t) + 4}" text-anchor="end" class="cw-achse">${t}</text>`).join('')}
      <polyline points="${liste.map((x, i) => `${xs(i)},${ys(x.position)}`).join(' ')}" class="cw-pfad"/>
      ${liste.map((x, i) => `<circle cx="${xs(i)}" cy="${ys(x.position)}" r="4.5" class="cw-punkt${x.position === 1 ? ' cw-eins' : ''}"><title>${datumKurz(x.datum)}: Platz ${x.position}</title></circle>`).join('')}
      ${liste.map((x, i) => zeigeDatum[i]
        ? `<text x="${xs(i)}" y="${H - 6}" text-anchor="${i === 0 ? 'start' : i === liste.length - 1 ? 'end' : 'middle'}" class="cw-achse">${fmtDate(x.datum, { day: '2-digit', month: '2-digit', year: '2-digit' })}</text>` : '').join('')}
    </svg>`;
  return `<div class="cw-verlauf">
      ${svg}
      <ol class="cw-wochen">${liste.map(x => `<li>${symbol(x.bewegung, true)}<span class="cw-wd">${datumKurz(x.datum)}</span><strong>Platz ${x.position}</strong></li>`).join('')}</ol>
      ${liste.length < 2 ? '<p class="meta cw-hinweis-klein">Der Verlauf wächst mit jeder weiteren Chartwoche.</p>' : ''}
    </div>`;
}

// ---------- Alle Chart-Erfolge: jeder Titel, der je platziert war ----------
let ansicht = 'woche';
function erfolgeHtml(land) {
  const imLand = daten.filter(r => r.typ === typ && r.land === land);
  if (!imLand.length) return `<p class="meta">Für ${typ === 'Album' ? 'Alben' : 'Singles'} in diesem Land ist noch nichts eingetragen.</p>`;
  const neuesteWoche = imLand.reduce((m, r) => r.datum > m ? r.datum : m, '');
  const titel = new Map();
  for (const r of imLand) { const k = schluessel(r); if (!titel.has(k)) titel.set(k, []); titel.get(k).push(r); }
  const liste = [...titel.values()].map(e => {
    e.sort((a, b) => a.datum.localeCompare(b.datum));
    const letzte = e.at(-1);
    return { r: letzte, peak: Math.min(...e.map(x => x.peak ?? x.position), ...e.map(x => x.position)),
      wochen: Math.max(e.length, ...e.map(x => x.wochen || 0)), von: e[0].datum, bis: letzte.datum, aktuell: letzte.datum === neuesteWoche };
  }).sort((a, b) => a.peak - b.peak || b.wochen - a.wochen || b.bis.localeCompare(a.bis));
  const [qName, qUrl] = QUELLEN[land] || [imLand[0]?.chart || 'Offizielle Charts', ''];
  const nr1 = liste.filter(x => x.peak === 1).length;
  return `<div class="cw-karte">
      <div class="cw-kopf"><span>${flagge(land)} ${esc(LANDNAMEN[land] || land)} · ${esc(imLand[0].chart || qName)} · ${typ === 'Album' ? 'Album-Charts' : 'Single-Charts'}</span>
        <span>${liste.length} ${liste.length === 1 ? 'Titel' : 'Titel'}${nr1 ? ` · ${nr1}× Nummer 1` : ''}</span></div>
      <div class="table-wrap cw-wrap"><table class="cw-tabelle cw-erfolge">
        <thead><tr><th>Peak</th><th>Titel</th><th class="cw-n" title="Wochen in den Charts">Wo.</th><th class="cw-n">Zeitraum</th><th><span class="sr-only">Verlauf</span></th></tr></thead>
        <tbody>${liste.map(x => `<tr class="cw-zeile">
          <td><span class="cw-platz${x.peak === 1 ? ' cw-p1' : ''}">${x.peak}</span></td>
          <td class="wrap"><div class="cw-titel">${coverHtml(x.r)}<div class="cw-titel-text"><strong>${esc(x.r.titel)}</strong>
            <span class="cw-status ${x.aktuell ? 'cw-status-an' : ''}">${x.aktuell ? `aktuell auf Platz ${x.r.position}` : 'nicht mehr platziert'}</span>
            <span class="cw-mobil-zahlen">${x.wochen} ${x.wochen === 1 ? 'Woche' : 'Wochen'} · ${zeitraum(x)}</span></div></div></td>
          <td class="cw-zahl cw-n">${x.wochen}</td>
          <td class="cw-n cw-zeitraum">${zeitraum(x)}</td>
          <td><button type="button" class="cw-auf" data-id="${x.r.id}" aria-expanded="false" title="Chartverlauf">Verlauf <span aria-hidden="true">▾</span></button></td>
        </tr>`).join('')}</tbody></table></div>
      <p class="cw-quelle">Sortiert nach Höchstplatzierung. Erfasst sind alle Chartwochen seit dem Album „WIR“.<br>
        Alle früheren Platzierungen findet ihr bei ${qUrl ? `<a href="${qUrl}" target="_blank" rel="noopener">${esc(qName)} ↗</a>` : esc(qName)}.</p>
    </div>`;
}
const zeitraum = x => x.von === x.bis ? datumKurz(x.von) : `${datumKurz(x.von)} – ${datumKurz(x.bis)}`;

function anzeigen() {
  const land = $('land').value;
  document.querySelectorAll('[data-ansicht]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.ansicht === ansicht)));
  $('woche').hidden = ansicht !== 'woche';
  if (ansicht === 'erfolge') { $('tabelle').innerHTML = erfolgeHtml(land); return; }
  const imLand = daten.filter(r => r.typ === typ && r.land === land);
  const wochen = [...new Set(imLand.map(r => r.datum))].sort().reverse();
  const altWoche = $('woche').value;
  $('woche').innerHTML = wochen.map((w, i) => `<option value="${w}">${i === 0 ? 'Aktuell · ' : ''}${datumKurz(w)}</option>`).join('');
  if (wochen.includes(altWoche)) $('woche').value = altWoche;
  const woche = $('woche').value;
  const rows = imLand.filter(r => r.datum === woche).sort((a, b) => a.position - b.position);
  const [qName, qUrl] = QUELLEN[land] || [rows[0]?.chart || 'Offizielle Charts', ''];

  $('tabelle').innerHTML = rows.length ? `
    <div class="cw-karte">
      <div class="cw-kopf"><span>${flagge(land)} ${esc(LANDNAMEN[land] || land)} · ${esc(rows[0].chart || qName)} · ${typ === 'Album' ? 'Album-Charts' : 'Single-Charts'}</span><span>Chartwoche vom ${datumKurz(woche)}</span></div>
      <div class="table-wrap cw-wrap"><table class="cw-tabelle">
        <thead><tr><th class="cw-sp-bew"><span class="sr-only">Bewegung</span></th><th>Platz</th><th>Titel</th>
          <th class="cw-n" title="Vorwoche">VW</th><th class="cw-n" title="Höchstplatzierung">Peak</th><th class="cw-n" title="Wochen in den Charts">Wo.</th><th><span class="sr-only">Verlauf</span></th></tr></thead>
        <tbody>${rows.map(r => `<tr class="cw-zeile">
          <td class="cw-sp-bew">${symbol(r.bewegung)}</td>
          <td><span class="cw-platz${r.position === 1 ? ' cw-p1' : ''}">${r.position}</span></td>
          <td class="wrap"><div class="cw-titel">${coverHtml(r)}<div class="cw-titel-text"><strong>${esc(r.titel)}</strong><span class="cw-mobil-zahlen">VW ${r.vorwoche ?? '–'} · Peak ${r.peak ?? '–'} · ${r.wochen ?? '–'} ${r.wochen === 1 ? 'Woche' : 'Wochen'}</span>${r.hinweis ? `<span class="meta cw-hinweis">${esc(r.hinweis)}</span>` : ''}${r.quelle_url && safeUrl(r.quelle_url) ? ` <a class="cw-link" href="${esc(safeUrl(r.quelle_url))}" target="_blank" rel="noopener" aria-label="${esc(r.titel)} bei den offiziellen Charts">↗</a>` : ''}</div></div></td>
          <td class="cw-zahl cw-n">${r.vorwoche ?? '–'}</td><td class="cw-zahl cw-n">${r.peak ?? '–'}</td><td class="cw-zahl cw-n">${r.wochen ?? '–'}</td>
          <td><button type="button" class="cw-auf" data-id="${r.id}" aria-expanded="false" title="Chartverlauf">Verlauf <span aria-hidden="true">▾</span></button></td>
        </tr>`).join('')}</tbody></table></div>
      <ul class="cw-legende" aria-label="Legende">${Object.keys(BEWEGUNG).map(b => `<li>${symbol(b, true)} ${b}</li>`).join('')}</ul>
      <button type="button" class="cw-zu-erfolgen" data-ansicht-wechsel="erfolge">🏆 Alle Chart-Erfolge ansehen – auch Titel, die nicht mehr platziert sind →</button>
      <p class="cw-quelle">Quelle: ${qUrl ? `<a href="${qUrl}" target="_blank" rel="noopener">${esc(qName)} ↗</a>` : esc(qName)}</p>
    </div>`
    : `<p class="meta">Für ${typ === 'Album' ? 'Alben' : 'Singles'} in diesem Land ist noch keine Chartwoche eingetragen.</p>`;
}

$('tabelle').addEventListener('click', e => {
  const w = e.target.closest('[data-ansicht-wechsel]');
  if (w) { ansicht = w.dataset.ansichtWechsel; anzeigen(); document.querySelector('.cw-steuer').scrollIntoView({ behavior: 'smooth', block: 'start' }); return; }
  const k = e.target.closest('.cw-auf');
  if (!k) return;
  const zeile = k.closest('tr'), offen = zeile.nextElementSibling?.classList.contains('cw-detail');
  if (offen) { zeile.nextElementSibling.remove(); k.setAttribute('aria-expanded', 'false'); zeile.classList.remove('cw-offen'); return; }
  const r = daten.find(x => x.id === Number(k.dataset.id));
  zeile.insertAdjacentHTML('afterend', `<tr class="cw-detail"><td colspan="${zeile.children.length}">${verlaufHtml(r)}</td></tr>`);
  k.setAttribute('aria-expanded', 'true'); zeile.classList.add('cw-offen');
});

if (configured) {
  const { data, error } = await supabase.from('chartplatzierungen').select('*').order('datum', { ascending: false });
  if (error) $('tabelle').innerHTML = msgHtml(error.message, 'error');
  daten = (data || []).filter(r => !r.entwurf);   // Entwürfe sieht nur das Team im Adminbereich
  const { data: rel } = await supabase.from('releases').select('id,titel,cover_url');
  for (const x of (rel || []).filter(x => x.cover_url)) { covers.id[x.id] = x.cover_url; covers.titel[x.titel.trim().toLowerCase()] ??= x.cover_url; }
  const reihe = Object.keys(LANDNAMEN);
  const laender = [...new Set(daten.map(r => r.land))].sort((a, b) => ((reihe.indexOf(a) + 1 || 99) - (reihe.indexOf(b) + 1 || 99)) || a.localeCompare(b));
  const alleLaender = laender.length ? laender : ['DE'];
  $('land').value = alleLaender[0];
  $('laender').innerHTML = alleLaender.map((l, i) => `<button type="button" class="cw-land" data-land="${esc(l)}" aria-pressed="${i === 0}">${flagge(l)}<span>${esc(LANDNAMEN[l] || l)}</span></button>`).join('');
  $('laender').addEventListener('click', e => {
    const b = e.target.closest('[data-land]'); if (!b) return;
    $('land').value = b.dataset.land;
    $('laender').querySelectorAll('[data-land]').forEach(x => x.setAttribute('aria-pressed', String(x === b)));
    anzeigen();
  });
  if (!daten.some(r => r.typ === 'Album') && daten.some(r => r.typ === 'Single')) typ = 'Single';
  document.querySelectorAll('[data-typ]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.typ === typ)));
  document.querySelector('.cw-typen').addEventListener('click', e => {
    const b = e.target.closest('[data-typ]'); if (!b) return;
    typ = b.dataset.typ;
    document.querySelectorAll('[data-typ]').forEach(x => x.setAttribute('aria-pressed', String(x === b)));
    anzeigen();
  });
  $('woche').addEventListener('input', anzeigen);
  document.querySelector('.cw-ansicht').addEventListener('click', e => {
    const b = e.target.closest('[data-ansicht]'); if (!b) return;
    ansicht = b.dataset.ansicht; anzeigen();
  });
  if (new URLSearchParams(location.search).get('ansicht') === 'erfolge') ansicht = 'erfolge';
  anzeigen();
}
