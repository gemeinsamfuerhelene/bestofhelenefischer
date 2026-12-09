// Gemeinsame Darstellung einer Sammelkarte (Sammelalbum + Freischalt-Pop-up).
// Solange keine eigene Grafik hinterlegt ist, zeichnet die Karte einen
// austauschbaren Platzhalter im Fanwelt-Stil (Bordeaux & Gold).
import { esc, safeUrl } from './app.js';

export const SELTENHEIT = {
  'Gewöhnlich': { klasse: 'sk-gewoehnlich', sterne: 1 },
  'Selten':     { klasse: 'sk-selten',      sterne: 2 },
  'Episch':     { klasse: 'sk-episch',      sterne: 3 },
  'Legendär':   { klasse: 'sk-legendaer',   sterne: 4 },
};

export function karteHtml(k, { gesperrt = false, gross = false } = {}) {
  const s = SELTENHEIT[k.seltenheit] || SELTENHEIT['Gewöhnlich'];
  const bild = k.bild_url ? safeUrl(k.bild_url) : '';
  const motiv = bild
    ? `<img class="sk-bild" src="${esc(bild)}" alt="" loading="lazy">`
    : `<span class="sk-emblem" aria-hidden="true"><span>${esc(k.icon || '✦')}</span></span>`;
  return `<div class="sk ${s.klasse}${gesperrt ? ' sk-gesperrt' : ''}${gross ? ' sk-gross' : ''}${bild ? ' sk-mit-bild' : ''}">
    <div class="sk-rahmen">
      <div class="sk-kopf"><span class="sk-sterne" aria-label="${esc(k.seltenheit)}">${'★'.repeat(s.sterne)}</span><span class="sk-wir">WIR</span></div>
      <div class="sk-motiv">${motiv}${gesperrt ? '<span class="sk-schloss" aria-hidden="true">🔒</span>' : ''}</div>
      <div class="sk-text">
        <strong class="sk-titel">${esc(k.titel)}</strong>
        ${k.untertitel ? `<span class="sk-untertitel">${esc(k.untertitel)}</span>` : ''}
      </div>
      <div class="sk-fuss"><span>${esc(k.seltenheit)}</span><span class="sk-punkte">+${Number(k.punkte) || 0}</span></div>
    </div>
  </div>`;
}
