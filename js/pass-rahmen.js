// 🖼️ Fanpass-Rahmen aus dem Fanwelt-Pass (Codes wie in pass_belohnungen, update-146)
// farben: Verlauf des Rahmens · glanz: Lichtfarbe · stern: kleine Verzierung in den Ecken
export const RAHMEN = {
  'eiskristall':      { name: 'Eiskristall',      farben: ['#ffffff', '#cfe4ff', '#8fb8ea'], glanz: '#e8f3ff', stern: '❄' },
  'polarlicht':       { name: 'Polarlicht',       farben: ['#9fd0ff', '#b48cff', '#ff9ccf'], glanz: '#d9c4ff', stern: '✦' },
  'mitternachtsblau': { name: 'Mitternachtsblau', farben: ['#8fb4ee', '#3a64b8', '#16306b'], glanz: '#9cc3f0', stern: '★' },
  'silberfrost':      { name: 'Silberfrost',      farben: ['#ffffff', '#c9d3df', '#8e9bb0'], glanz: '#f4f7fb', stern: '✧' },
  'goldener-winter':  { name: 'Goldener Winter',  farben: ['#fff3c4', '#f3dc8c', '#b8892c'], glanz: '#fff3c4', stern: '✦' },
};

/** Rahmen auf eine Karte (Canvas) zeichnen – x, y, w, h, Eckenradius */
export function rahmenZeichnen(ctx, code, x, y, w, h, r = 56, dicke = 22) {
  const R = RAHMEN[code]; if (!R) return;
  ctx.save();
  const g = ctx.createLinearGradient(x, y, x + w, y + h);
  R.farben.forEach((f, i) => g.addColorStop(i / (R.farben.length - 1), f));
  ctx.lineWidth = dicke; ctx.strokeStyle = g;
  ctx.shadowColor = R.glanz; ctx.shadowBlur = 24;
  ctx.beginPath(); ctx.roundRect(x + dicke / 2, y + dicke / 2, w - dicke, h - dicke, r - dicke / 2); ctx.stroke();
  ctx.shadowBlur = 0; ctx.lineWidth = 2; ctx.strokeStyle = 'rgba(255,255,255,.75)';
  ctx.beginPath(); ctx.roundRect(x + dicke + 8, y + dicke + 8, w - 2 * dicke - 16, h - 2 * dicke - 16, Math.max(8, r - dicke - 8)); ctx.stroke();
  ctx.fillStyle = R.farben[0]; ctx.font = '400 46px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  for (const [px, py] of [[x + 52, y + 52], [x + w - 52, y + 52], [x + 52, y + h - 52], [x + w - 52, y + h - 52]]) ctx.fillText(R.stern, px, py);
  ctx.restore();
}

/** Kleine Vorschau als CSS-Hintergrund */
export const rahmenCss = code => { const R = RAHMEN[code]; return R ? `linear-gradient(135deg, ${R.farben.join(', ')})` : 'none'; };

// ❄️ Titel aus dem Fanwelt-Pass (Codes wie in pass_belohnungen)
export const TITEL = {
  'schneeflocke': 'Schneeflocke', 'frostfunke': 'Frostfunke', 'wintermelodie': 'Wintermelodie', 'sternenglanz': 'Sternenglanz',
  'winterherz': 'Winterherz', 'polarstern': 'Polarstern', 'winterzauber-legende': 'Winterzauber-Legende',
};
export const titelName = code => TITEL[code] || '';
/** Attribute für ein Profilbild mit Rahmen: class + style */
export const rahmenAttr = code => RAHMEN[code] ? ` data-rahmen="${code}" style="--r:${rahmenCss(code)};--g:${RAHMEN[code].glanz}"` : '';
/** Kleines Titel-Abzeichen neben dem Namen */
export const titelHtml = code => TITEL[code] ? `<span class="pass-titel" title="Titel aus dem Fanwelt-Pass">❄ ${TITEL[code]}</span>` : '';
