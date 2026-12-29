// 🎨 Avatar: Buchstabe oder Symbol auf einer Farbe – dazu der Rahmen aus dem Fanwelt-Pass (update-149)
// Eigene Zeichnungen (keine Fotos, keine fremden Bilder).
import { esc } from './app.js';
import { RAHMEN, rahmenCss } from './pass-rahmen.js';

const S = (d, extra = '') => `<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false" ${extra}>${d}</svg>`;
export const SYMBOLE = {
  herz: ['Herz', S('<path fill="currentColor" d="M12 21s-7.5-4.6-9.6-9.1C.9 8.6 3 5 6.6 5c2.1 0 3.6 1.2 4.4 2.6h2C13.8 6.2 15.3 5 17.4 5 21 5 23.1 8.6 21.6 11.9 19.5 16.4 12 21 12 21z"/>')],
  stern: ['Stern', S('<path fill="currentColor" d="M12 2.5l2.9 6.2 6.8.7-5.1 4.6 1.5 6.7L12 17.3l-6.1 3.4 1.5-6.7L2.3 9.4l6.8-.7z"/>')],
  note: ['Musiknote', S('<path fill="currentColor" d="M9 18.5a3 3 0 1 1-2-2.83V5l12-2.5v12.3a3 3 0 1 1-2-2.83V6.2l-8 1.7z"/>')],
  schnee: ['Schneeflocke', S('<g stroke="currentColor" stroke-width="1.8" stroke-linecap="round" fill="none"><path d="M12 2v20M3.3 7l17.4 10M3.3 17l17.4-10"/><path d="M9.5 3.8L12 6l2.5-2.2M9.5 20.2L12 18l2.5 2.2M4 10.3l3.2.8-.9 3.1M20 13.7l-3.2-.8.9-3.1M4.6 13.9l3.1-.9-.8-3.2M19.4 10.1l-3.1.9.8 3.2"/></g>')],
  krone: ['Krone', S('<path fill="currentColor" d="M3 8l4.5 3.5L12 4l4.5 7.5L21 8l-1.8 10H4.8zM5 19.5h14V21H5z"/>')],
  mikro: ['Mikrofon', S('<path fill="currentColor" d="M12 2a3.5 3.5 0 0 1 3.5 3.5v6a3.5 3.5 0 0 1-7 0v-6A3.5 3.5 0 0 1 12 2zm-6 9.5h1.8a4.2 4.2 0 0 0 8.4 0H18a6 6 0 0 1-5.1 5.9V20h3v2H8v-2h3v-2.6A6 6 0 0 1 6 11.5z"/>')],
  funkel: ['Funkeln', S('<path fill="currentColor" d="M12 1.5c.6 5.2 2.3 6.9 7.5 7.5-5.2.6-6.9 2.3-7.5 7.5-.6-5.2-2.3-6.9-7.5-7.5 5.2-.6 6.9-2.3 7.5-7.5zM19 14.5c.3 2.3 1 3 3.3 3.3-2.3.3-3 1-3.3 3.3-.3-2.3-1-3-3.3-3.3 2.3-.3 3-1 3.3-3.3z"/>')],
  mond: ['Mond', S('<path fill="currentColor" d="M14.5 2.5A9.5 9.5 0 1 0 21.5 15 7.5 7.5 0 0 1 14.5 2.5z"/>')],
  blume: ['Blume', S('<g fill="currentColor"><circle cx="12" cy="6.5" r="3.6"/><circle cx="17.2" cy="10.3" r="3.6"/><circle cx="15.2" cy="16.4" r="3.6"/><circle cx="8.8" cy="16.4" r="3.6"/><circle cx="6.8" cy="10.3" r="3.6"/></g><circle cx="12" cy="11.8" r="2.6" fill="rgba(255,255,255,.75)"/>')],
  schmetterling: ['Schmetterling', S('<path fill="currentColor" d="M11.2 8.5C9.5 4.8 6.6 3 3.9 3.4 1.5 3.8 1.4 7.4 3.2 9.9c1 1.4 2.6 2.1 4.2 2.2-2 .6-3.3 2.2-3.2 4 .2 2.6 3.2 3.7 5.4 1.4.9-1 1.4-2.3 1.6-3.6zM12.8 8.5c1.7-3.7 4.6-5.5 7.3-5.1 2.4.4 2.5 4 .7 6.5-1 1.4-2.6 2.1-4.2 2.2 2 .6 3.3 2.2 3.2 4-.2 2.6-3.2 3.7-5.4 1.4-.9-1-1.4-2.3-1.6-3.6zM11.3 7.5h1.4l.3 12h-2z"/>')],
  feder: ['Feder', S('<path fill="currentColor" d="M20.5 3.5c-6.8.4-11.6 4.3-13.4 10.9l-.9 3.3-2.7 2.7 1.1 1.1 2.7-2.7 3.3-.9c6.6-1.8 10.5-6.6 10.9-13.4zM9.3 15.8l1.6-1.6 2.6-.2-1.9 1.8z"/>')],
  diamant: ['Diamant', S('<path fill="currentColor" d="M6.5 3.5h11l4 5.3L12 21 2.5 8.8zm1 1.6L5 8.2h4.4zm9 0L14.6 8.2H19zM12 5.2l-1.5 3h3zM5.3 9.8l5.6 7.2-1.8-7.2zm8.6 0L13.1 17l5.6-7.2zm-3.1 0L12 15.6l1.2-5.8z"/>')],
};
export const FARBEN = {
  rot: ['Rot', '#c8141f', '#ffffff'], bordeaux: ['Bordeaux', '#6e0a14', '#f3dc8c'], rose: ['Rosé', '#f2b8c6', '#6e0a14'],
  gold: ['Gold', '#e2b85a', '#2a1a00'], blau: ['Blau', '#2c4f9a', '#ffffff'], eisblau: ['Eisblau', '#cfe4ff', '#1f3a72'],
  lila: ['Lila', '#6b4fa8', '#ffffff'], nacht: ['Nachtblau', '#141a33', '#f3dc8c'], weiss: ['Weiß', '#ffffff', '#a3101a'],
  regenbogen: ['Regenbogen', 'linear-gradient(180deg,#e40303 0%,#ff8c00 20%,#ffed00 40%,#008026 60%,#24408e 80%,#732982 100%)', '#ffffff'],
};

// Farben fürs Symbol bzw. den Buchstaben (leer = passend zum Hintergrund)
export const SYMBOLFARBEN = {
  weiss: ['Weiß', '#ffffff'], gold: ['Gold', '#f3dc8c'], rot: ['Rot', '#d8202b'], rose: ['Rosé', '#f6b9c8'], blau: ['Blau', '#3f6fd1'],
  eisblau: ['Eisblau', '#cfe4ff'], lila: ['Lila', '#8a6cd1'], nacht: ['Nachtblau', '#141a33'], bordeaux: ['Bordeaux', '#6e0a14'], schwarz: ['Schwarz', '#111111'],
};

/** Inhalt des Avatars: Symbol oder Anfangsbuchstabe */
export function avatarInnen(name, symbol) {
  return SYMBOLE[symbol] ? `<span class="av-sym">${SYMBOLE[symbol][1]}</span>` : esc(String(name || '?').trim().slice(0, 1).toUpperCase() || '?');
}
/** Attribute für Farben + Pass-Rahmen (ein einziges style-Attribut) – p = { avatar_farbe, avatar_symbolfarbe, pass_rahmen } */
export function avatarAttr(p) {
  p = p || {};
  const st = [];
  const f = FARBEN[p.avatar_farbe];
  if (f) st.push(`background:${f[1]}`, `color:${f[2]}`, `border-color:${f[1].startsWith('#') ? f[1] : 'transparent'}`);
  const sf = SYMBOLFARBEN[p.avatar_symbolfarbe];
  if (sf) st.push(`color:${sf[1]}`);
  if (p.avatar_farbe === 'regenbogen' && (!sf || ['weiss', 'gold', 'eisblau', 'rose'].includes(p.avatar_symbolfarbe))) st.push('text-shadow:0 1px 3px rgba(0,0,0,.6)', 'filter:none');
  const r = RAHMEN[p.pass_rahmen];
  if (r) st.push(`--r:${rahmenCss(p.pass_rahmen)}`, `--g:${r.glanz}`);
  return (r ? ` data-rahmen="${p.pass_rahmen}"` : '') + (st.length ? ` style="${st.join(';')}"` : '');
}
