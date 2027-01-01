// ✨ „Gerade aktuell“ – die großen Aktions-Kacheln der Startseite als kompakte, wischbare Leiste.
// Die Kachel-Skripte (Paderborn, ZDF-Show, Song Contest …) hängen sich mit einhaengen() hier ein.
let box = null;
let beruehrt = false;   // hat der Besucher schon selbst geblättert?
const folien = new Map();   // Element → { rang, titel, folie }

function heroJetzt() {
  const buehne = document.getElementById('hfsc-buehne');   // 🎤 Song-Contest-Bühne steht ganz oben, „Gerade aktuell“ darunter
  if (buehne) return buehne;
  return document.querySelector('#mitglieder:not([hidden]) > .hero') || document.querySelector('#gast:not([hidden]) > .hero')
    || document.querySelector('#mitglieder > .hero') || document.querySelector('#gast > .hero');
}

function bauen() {
  box = document.createElement('section');
  box.id = 'aktuell'; box.className = 'ak'; box.setAttribute('aria-roledescription', 'Karussell'); box.setAttribute('aria-label', 'Gerade aktuell');
  box.innerHTML = `<style>
.ak{margin:1.4rem 0 1.2rem}
.ak-kopf{display:flex;align-items:center;justify-content:space-between;gap:1rem;margin-bottom:.6rem}
.ak-kopf h2{margin:0;font-size:.82rem!important;letter-spacing:.24em!important;text-transform:uppercase;color:#f3dc8c!important;font-weight:800}
.ak-nav{display:flex;gap:.4rem}
.ak-nav button{width:38px;height:38px;border-radius:50%;border:1px solid var(--border);background:rgba(255,255,255,.05);color:var(--text);font-size:1.2rem;line-height:1;cursor:pointer}
.ak-nav button:disabled{opacity:.3;cursor:default}
.ak-spur{display:grid;grid-auto-flow:column;grid-auto-columns:100%;align-items:start;transition:height .3s ease;gap:1rem;overflow-x:auto;scroll-snap-type:x mandatory;scroll-behavior:smooth;scrollbar-width:none;overscroll-behavior-x:contain}
.ak-spur::-webkit-scrollbar{display:none}
.ak-folie{scroll-snap-align:start;min-width:0;display:flex}
.ak-folie[hidden]{display:none}
.ak-folie>*{margin:0!important;flex:1;min-width:0}
.ak-punkte{display:flex;justify-content:center;flex-wrap:wrap;gap:.45rem;margin-top:.8rem}
.ak-punkte button{border:1px solid rgba(243,220,140,.35);background:transparent;color:var(--text);border-radius:999px;padding:.3rem .8rem;font:inherit;font-size:.78rem;cursor:pointer;opacity:.75}
.ak-punkte button[aria-current="true"]{background:#f3dc8c;color:#4a0710;border-color:#f3dc8c;opacity:1;font-weight:700}
@media (prefers-reduced-motion:reduce){.ak-spur{scroll-behavior:auto}}
</style>
  <div class="ak-kopf"><h2>✦ Gerade aktuell</h2><div class="ak-nav"><button type="button" data-ak="-1" aria-label="Vorherige Aktion">‹</button><button type="button" data-ak="1" aria-label="Nächste Aktion">›</button></div></div>
  <div class="ak-spur" tabindex="0"></div>
  <div class="ak-punkte" role="group" aria-label="Aktion auswählen"></div>`;
  const spur = box.querySelector('.ak-spur');
  ['pointerdown', 'keydown', 'wheel', 'touchstart'].forEach(ev => box.addEventListener(ev, () => { beruehrt = true; }, { passive: true }));
  box.addEventListener('click', e => {
    const s = e.target.closest('[data-ak]'); if (s) return zeige(aktiv() + Number(s.dataset.ak));
    const p = e.target.closest('[data-folie]'); if (p) zeige(Number(p.dataset.folie));
  });
  let t; spur.addEventListener('scroll', () => { clearTimeout(t); t = setTimeout(markieren, 80); }, { passive: true });
  addEventListener('resize', markieren);
}

const sichtbar = () => [...box.querySelectorAll('.ak-folie')].filter(f => !f.hidden);
const aktiv = () => { const spur = box.querySelector('.ak-spur'); return Math.round(spur.scrollLeft / Math.max(1, spur.clientWidth)); };
function zeige(i) {
  const f = sichtbar(); if (!f.length) return;
  i = Math.max(0, Math.min(f.length - 1, i));
  const spur = box.querySelector('.ak-spur'); spur.scrollTo({ left: i * (spur.clientWidth + parseFloat(getComputedStyle(spur).columnGap || 0)), behavior: 'smooth' });
}
function markieren() {
  if (!box) return;
  const f = sichtbar(), i = Math.min(aktiv(), f.length - 1);
  box.querySelectorAll('.ak-punkte button').forEach((b, n) => b.setAttribute('aria-current', String(n === i)));
  const spur = box.querySelector('.ak-spur');
  if (f[i]) spur.style.height = f[i].offsetHeight + 'px';
  box.querySelector('[data-ak="-1"]').disabled = i <= 0;
  box.querySelector('[data-ak="1"]').disabled = i >= f.length - 1;
}

export function aufraeumen() {
  if (!box) return;
  // leere Kacheln (z. B. abgelaufene Aktionen) ausblenden
  for (const [el, d] of folien) d.folie.hidden = !el.childElementCount;
  const f = sichtbar();
  box.hidden = !f.length;
  box.querySelector('.ak-nav').hidden = f.length < 2;
  const punkte = box.querySelector('.ak-punkte');
  punkte.hidden = f.length < 2;
  punkte.innerHTML = f.map((x, i) => `<button type="button" data-folie="${i}">${x.dataset.titel}</button>`).join('');
  markieren();
}

/** Eine Aktions-Kachel einhängen. rang: kleiner = weiter vorne (nach dem nächsten Countdown). */
export function einhaengen(el, rang, titel) {
  if (!box) bauen();
  const hero = heroJetzt();
  // Elemente mit data-ganz-oben (z. B. YouTube-Kachel) bleiben direkt unter dem Hero, die Leiste kommt danach
  let anker = hero;
  while (anker?.nextElementSibling?.matches?.('[data-ganz-oben]')) anker = anker.nextElementSibling;
  if (anker && box.previousElementSibling !== anker) anker.after(box);
  else if (!box.isConnected) document.querySelector('main')?.prepend(box);
  let d = folien.get(el);
  if (!d) {
    const folie = document.createElement('div');
    folie.className = 'ak-folie'; folie.dataset.titel = titel; folie.setAttribute('role', 'group'); folie.setAttribute('aria-roledescription', 'Folie');
    folie.setAttribute('aria-label', titel);
    d = { rang, titel, folie }; folien.set(el, d);
    new MutationObserver(aufraeumen).observe(el, { childList: true });
  }
  if (el.parentElement !== d.folie) d.folie.append(el);
  const spur = box.querySelector('.ak-spur');
  [...folien.values()].sort((a, b) => a.rang - b.rang).forEach(x => spur.append(x.folie));
  if (!beruehrt) { spur.style.scrollBehavior = 'auto'; spur.scrollLeft = 0; spur.style.scrollBehavior = ''; }
  aufraeumen();
  return box;
}
