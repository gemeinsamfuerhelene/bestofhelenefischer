// 🎆 Vorschaltseite „Silvester in der Fanwelt“ – ersetzt ab dem 27.12. die Weihnachts-Vorseite.
// Einmal pro Besuch: bis Mitternacht mit Countdown, am 1. und 2. Januar als „Frohes neues Jahr“.
// Zum Testen: index.html?neujahr=vorschau  (oder …&probe=15 für Mitternacht in 15 Sekunden)
import { SITE_NAME } from './config.js';
import { feuerwerk, tonKnopf } from './feuerwerk.js';

const AB = new Date('2026-12-27T00:00:00+01:00').getTime();
const BIS = new Date('2027-01-02T00:00:00+01:00').getTime();   // Silvester ist am 2.1. vorbei (Mike)

export async function zeigeNeujahrIntro(user) {
  if (document.querySelector('.intro, .prs, .prs-wandel')) return false;   // läuft schon die Neujahrs-Präsentation? Dann nicht dazwischenfunken
  const q = new URLSearchParams(location.search);
  const vorschau = q.get('neujahr') === 'vorschau';
  const probe = Number(q.get('probe'));
  const ZIEL = probe > 0 ? Date.now() + probe * 1000 : new Date('2027-01-01T00:00:00+01:00').getTime();
  if (!vorschau && (Date.now() < AB || Date.now() >= BIS)) return false;
  const phase = Date.now() < ZIEL ? 'countdown' : 'neujahr';
  const key = `neujahr-intro-2027-${phase}`;
  try { if (!vorschau && sessionStorage.getItem(key)) return false; } catch {}

  const ruhig = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const TEASER = ['✨ Unser Jahresrückblick 2026', '💫 Lass deinen Wunsch für 2027 steigen', '🚀 Was 2027 alles kommt', '🎆 Zünde dein eigenes Feuerwerk'];
  const el = document.createElement('div');
  el.className = 'intro nji';
  el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', 'Silvester in der Fanwelt');
  el.innerHTML = `<style>
.nji{background:radial-gradient(ellipse 120% 80% at 50% 0%,#2a0610 0%,#12020a 45%,#050106 100%)!important;text-align:center}
.nji::after{display:none}
.nji canvas{position:absolute;inset:0;width:100%;height:100%;pointer-events:none}
.nji-inner{position:relative;z-index:1;max-width:820px;width:100%}
.nji-oben{margin:0;font-size:.85rem;letter-spacing:.35em;font-weight:800;color:#f3dc8c}
html .nji h1.nji-titel,html[data-theme] .nji h1.nji-titel{margin:.6rem 0 1.4rem!important;font-family:Cardo,Georgia,serif!important;font-weight:400!important;text-transform:none!important;letter-spacing:.01em!important;
  font-size:clamp(2.8rem,9vw,5.4rem)!important;line-height:1.05!important;color:#fff!important}
.nji-titel span{background:linear-gradient(180deg,#fffaf0,#fbe9b8 45%,#e2b85a);-webkit-background-clip:text;background-clip:text;color:transparent;padding:0 .05em .1em}
.nji-z{display:flex;justify-content:center;gap:clamp(.4rem,2vw,1rem)}
.nji-z div{min-width:clamp(4.2rem,17vw,7.6rem);padding:clamp(.6rem,2vw,1rem) .3rem;border-radius:18px;border:1px solid rgba(243,220,140,.5);background:rgba(20,2,8,.55);backdrop-filter:blur(4px)}
.nji-z b{display:block;font-family:Cardo,Georgia,serif;font-weight:400;font-size:clamp(2.1rem,7.5vw,4.2rem);line-height:1;color:#f3dc8c;text-shadow:0 0 22px rgba(243,220,140,.45);font-variant-numeric:tabular-nums}
.nji-z small{display:block;margin-top:.35rem;font-size:clamp(.6rem,2vw,.78rem);letter-spacing:.2em;text-transform:uppercase;opacity:.8}
.nji-teaser{min-height:1.6em;margin:1.6rem 0 0;font-family:Cardo,Georgia,serif;font-style:italic;font-size:clamp(1.15rem,3.4vw,1.5rem);color:#ffe7a8;transition:opacity .5s}
.nji-text{margin:.6rem auto 0;max-width:34em;color:#f6dede;line-height:1.5}
.nji-knoepfe{display:flex;flex-wrap:wrap;justify-content:center;gap:.7rem;margin-top:1.6rem}
.nji .nji-weiter{background:transparent!important;color:#fff!important;border:1px solid rgba(255,255,255,.55)!important}
.nji-jahr{font-size:clamp(5rem,24vw,11rem)!important;margin:.2rem 0 .3rem!important}
.nji-jahr span{animation:nji-glanz 2.4s ease-in-out infinite}
@keyframes nji-glanz{50%{filter:drop-shadow(0 0 30px rgba(243,220,140,.7))}}
</style>
  <canvas aria-hidden="true"></canvas>
  <div class="nji-inner">
    <p class="nji-oben">✦ SILVESTER IN DER FANWELT ✦</p>
    <div class="nji-uhr"></div>
    <p class="nji-teaser" aria-hidden="true"></p>
    <div class="nji-knoepfe">
      <a class="btn nji-los" href="neujahr.html">🎆 Zum Silvester-Countdown</a>
      <button class="btn nji-weiter" type="button">Weiter zur ${SITE_NAME}</button>
    </div>
  </div>`;
  document.body.prepend(el);
  document.documentElement.classList.add('intro-offen');
  const fw = feuerwerk(el.querySelector('canvas'), { rate: ruhig ? .35 : .9, ruhig });
  el.append(tonKnopf());

  const uhr = el.querySelector('.nji-uhr');
  let gefeiert = false;
  const neujahr = () => {
    gefeiert = true;
    uhr.innerHTML = `<h1 class="nji-titel nji-jahr"><span>2027</span></h1>
      <p class="nji-text">Frohes neues Jahr, liebe Fanwelt! 🥂 Danke für ein unvergessliches erstes Jahr – auf alles, was 2027 kommt!</p>`;
    el.querySelector('.nji-los').textContent = '🎆 Zum Neujahrs-Feuerwerk';
    fw.finale(30);
  };
  const tick = () => {
    let r = ZIEL - Date.now();
    if (r <= 0) { if (!gefeiert) neujahr(); return; }
    if (!uhr.querySelector('.nji-z')) uhr.innerHTML = `<h1 class="nji-titel">Noch bis <span>2027</span></h1>
      <div class="nji-z" role="timer">${['Tage', 'Stunden', 'Minuten', 'Sekunden'].map(t => `<div><b>–</b><small>${t}</small></div>`).join('')}</div>`;
    const b = uhr.querySelectorAll('.nji-z b');
    [864e5, 36e5, 6e4, 1e3].forEach((e, i) => { const v = Math.floor(r / e); r -= v * e; b[i].textContent = String(v).padStart(i ? 2 : 1, '0'); });
  };
  tick();
  const timer = setInterval(tick, 250);
  // wechselnde Zeile darunter
  const teaser = el.querySelector('.nji-teaser'); let ti = 0;
  const wechsel = () => { teaser.style.opacity = 0; setTimeout(() => { teaser.textContent = TEASER[ti++ % TEASER.length]; teaser.style.opacity = 1; }, 450); };
  wechsel(); const teaserTimer = setInterval(wechsel, 3800);
  el.addEventListener('pointerdown', e => { if (!e.target.closest('a, button')) fw.abschiessen(e.clientX, e.clientY); });

  const merken = () => { try { sessionStorage.setItem(key, '1'); } catch {} };
  const aufraeumen = () => { clearInterval(timer); clearInterval(teaserTimer); document.removeEventListener('keydown', taste); document.documentElement.classList.remove('intro-offen'); };
  const schliessen = () => { merken(); aufraeumen(); el.classList.add('weg'); setTimeout(() => el.remove(), 500); };
  const taste = e => { if (e.key === 'Escape') schliessen(); };
  el.querySelector('.nji-los').addEventListener('click', merken);
  el.querySelector('.nji-weiter').addEventListener('click', schliessen);
  document.addEventListener('keydown', taste);
  el.querySelector('.nji-los').focus({ preventScroll: true });
  return true;
}
