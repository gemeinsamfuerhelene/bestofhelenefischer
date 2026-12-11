// Der geheime Baum: ein Umriss, der sich mit einem Lichtpunkt pro gestalteter Kugel füllt.
// Verrät nichts – keine Farben, Muster oder Botschaften. Nur: so viele Fans sind schon dabei.

const UMRISS = [[100, 18], [148, 92], [128, 92], [168, 150], [144, 150], [186, 214], [14, 214], [56, 150], [32, 150], [72, 92], [52, 92]];
const PFAD = 'M' + UMRISS.map(p => p.join(' ')).join(' L') + ' Z';
const FARBEN = ['#fff4d6', '#ffd77a', '#ffffff', '#ffb3b3', '#ffe9a8'];
const MAX = 1500;

function drin(x, y) {               // Punkt im Umriss? (Strahlverfahren)
  let ja = false;
  for (let i = 0, j = UMRISS.length - 1; i < UMRISS.length; j = i++) {
    const [xi, yi] = UMRISS[i], [xj, yj] = UMRISS[j];
    if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) ja = !ja;
  }
  return ja;
}
// Immer dieselben, gleichmäßig verteilten Plätze (R2-Folge) – Punkt 1 bleibt Punkt 1
const PLAETZE = (() => {
  const g = 1.32471795724474602596, a1 = 1 / g, a2 = 1 / (g * g), out = [];
  for (let n = 0; out.length < MAX && n < MAX * 6; n++) {
    const x = 18 + ((.5 + a1 * n) % 1) * 164, y = 24 + ((.5 + a2 * n) % 1) * 186;
    // etwas Abstand zum Rand, damit die Punkte im Baum liegen
    if (drin(x, y) && drin(x - 3, y) && drin(x + 3, y) && drin(x, y - 3) && drin(x, y + 3)) out.push([x, y]);
  }
  return out;
})();

function punktHtml(i, r, neu = false) {
  const [x, y] = PLAETZE[i % PLAETZE.length];
  return `<circle class="ws-punkt${neu ? ' ws-neu' : ''}" cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${r}" fill="${FARBEN[i % FARBEN.length]}" style="--v:${(i % 7) * .4}s"/>`;
}
const radius = n => n > 600 ? 1.3 : n > 250 ? 1.7 : n > 100 ? 2.2 : 2.8;

/** Das SVG des Baums mit n Lichtpunkten. */
export function silhouetteHtml(n, { klasse = '' } = {}) {
  const r = radius(n), anzahl = Math.min(n, MAX);
  return `<svg viewBox="0 0 200 240" class="ws-baum ${klasse}" role="img" aria-label="Der geheime Weihnachtsbaum: ${n} ${n === 1 ? 'Lichtpunkt' : 'Lichtpunkte'} – einer für jede gestaltete Kugel">
    <defs><filter id="ws-glow" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="1.4" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter></defs>
    <path class="ws-umriss" d="${PFAD}"/>
    <rect class="ws-umriss" x="88" y="214" width="24" height="20" rx="3"/>
    <g class="ws-punkte" filter="url(#ws-glow)" data-n="${anzahl}" data-r="${r}">${Array.from({ length: anzahl }, (_, i) => punktHtml(i, r)).join('')}</g>
    <path class="ws-stern" d="m100 2 4.7 9.6 10.6 1.5-7.7 7.5 1.8 10.5-9.4-5-9.4 5 1.8-10.5-7.7-7.5 10.6-1.5z"/>
  </svg>`;
}

/** Neue Lichtpunkte dazu (mit kleinem Aufleuchten), ohne alles neu zu zeichnen. */
export function silhouetteAktualisieren(svg, n) {
  const g = svg?.querySelector('.ws-punkte'); if (!g) return;
  const alt = Number(g.dataset.n), neu = Math.min(n, MAX);
  if (neu === alt) return;
  if (neu < alt || radius(n) !== Number(g.dataset.r)) { svg.outerHTML = silhouetteHtml(n, { klasse: svg.getAttribute('class').replace('ws-baum', '').trim() }); return; }
  g.insertAdjacentHTML('beforeend', Array.from({ length: neu - alt }, (_, k) => punktHtml(alt + k, Number(g.dataset.r), true)).join(''));
  g.dataset.n = neu;
  svg.setAttribute('aria-label', `Der geheime Weihnachtsbaum: ${n} Lichtpunkte – einer für jede gestaltete Kugel`);
}
