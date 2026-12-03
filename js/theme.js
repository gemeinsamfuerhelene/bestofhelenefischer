// =====================================================================
//  ALBUM-MOTTO der Seite – hier umstellen:
//    'wir'     = rotes Design zum Album „Wir“
//    'klassik' = ursprüngliches Lila/Pink-Design
//  Neue Mottos legst du in css/themes.css an.
// =====================================================================
document.documentElement.dataset.theme = 'wir';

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
