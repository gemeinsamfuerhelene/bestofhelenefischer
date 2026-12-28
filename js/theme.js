// =====================================================================
//  ALBUM-MOTTO der Seite – hier umstellen:
//    'wir'     = rotes Design zum Album „Wir“
//    'klassik' = ursprüngliches Lila/Pink-Design
//  Neue Mottos legst du in css/themes.css an.
// =====================================================================
document.documentElement.dataset.theme = 'wir';

// =====================================================================
//  SAISON-DESIGN (wechselt automatisch nach Datum, deutsche Zeit)
//    ❄️ Winterglanz: 1. Januar – 28. Februar 2027 (css/winterglanz.css)
//  Zum Testen nur in DEINEM Browser:
//    …?saison=winterglanz → Winterdesign  ·  …?saison=aus → ohne  ·  …?saison=auto → wieder nach Datum
// =====================================================================
const SAISONS = [['winterglanz', '2027-01-01', '2027-02-28']];
try {
  const tag = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Berlin' }).format(new Date());
  let saison = (SAISONS.find(([, von, bis]) => tag >= von && tag <= bis) || [])[0] || '';
  const p = new URLSearchParams(location.search).get('saison');
  if (p === 'auto') localStorage.removeItem('fanwelt-saison');
  else if (p) localStorage.setItem('fanwelt-saison', p);
  const test = localStorage.getItem('fanwelt-saison');
  if (test) saison = test === 'aus' ? '' : test;
  if (saison) document.documentElement.dataset.saison = saison;
} catch {}

// =====================================================================
//  LAYOUT:  'kacheln' = Inhalte in Kästen  ·  'flach' = ohne Kästen
//  Das gilt für alle Besucher.
//
//  Zum Testen nur in DEINEM Browser (Besucher merken nichts):
//    …/index.html?layout=flach    → Version ohne Kacheln
//    …/index.html?layout=kacheln  → Version mit Kacheln
//    …/index.html?layout=standard → wieder die Einstellung von unten
// =====================================================================
const LAYOUT_STANDARD = 'kacheln';

let layout = LAYOUT_STANDARD;
try {
  const p = new URLSearchParams(location.search).get('layout');
  if (p === 'flach' || p === 'kacheln') localStorage.setItem('fanwelt-layout', p);
  if (p === 'standard') localStorage.removeItem('fanwelt-layout');
  layout = localStorage.getItem('fanwelt-layout') || LAYOUT_STANDARD;
} catch {}
document.documentElement.dataset.layout = layout;
