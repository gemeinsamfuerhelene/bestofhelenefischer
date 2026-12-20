// 🎟️ Paderborn 2027 – Vorverkaufs-Kachel mit Countdown auf der Startseite (bis 6.1.2027).
import { getUser } from './app.js';

const T13 = 'https://www.reservix.de/tickets-helene-fischer-das-konzert-live-mit-band-in-paderborn-maspernplatz-am-13-8-2027/e2657628';
const T15 = 'https://www.reservix.de/tickets-helene-fischer-das-konzert-live-mit-band-in-paderborn-maspernplatz-am-15-8-2027/e2657732';
const KREIS = new Date('2026-12-20T09:00:00+01:00').getTime();
const BUND = new Date('2026-12-20T18:00:00+01:00').getTime();
const ENDE = new Date('2027-01-07T00:00:00+01:00').getTime();

const ziel = document.createElement('section');
ziel.id = 'pb-banner'; ziel.className = 'pb';
ziel.setAttribute('aria-labelledby', 'pb-titel');
if (Date.now() < ENDE) start();

async function start() {
  const user = await getUser().catch(() => null);
  const knoepfe = `<a class="btn pb-btn" href="${T13}" target="_blank" rel="noopener">🎟️ Fr 13.08. · 20:30</a><a class="btn pb-btn" href="${T15}" target="_blank" rel="noopener">🎟️ So 15.08. · 18:00</a>`;
  const zeichnen = () => {
    const j = Date.now();
    let oben, titel, info, ziel_t = null, cd = '';
    if (j < KREIS) { oben = '🎟️ VORVERKAUF AM 20. DEZEMBER'; titel = 'Helene Fischer in Paderborn'; info = 'Ab 9 Uhr für alle mit Rechnungsadresse im Kreis Paderborn, ab 18 Uhr bundesweit.'; ziel_t = KREIS; cd = 'Kreis Paderborn in'; }
    else if (j < BUND) { oben = '🎟️ VORVERKAUF LÄUFT · KREIS PADERBORN'; titel = 'Bundesweit geht’s um 18 Uhr los!'; info = 'Seit 9 Uhr können alle mit Rechnungsadresse im Kreis Paderborn Tickets kaufen. Für alle anderen startet der Vorverkauf heute um 18 Uhr.'; ziel_t = BUND; cd = 'Bundesweit in'; }
    else { oben = '🎟️ JETZT TICKETS SICHERN'; titel = 'Helene Fischer in Paderborn'; info = 'Zwei Stadtkonzerte zum 1250. Jubiläum – der Vorverkauf läuft bundesweit!'; }
    return { oben, titel, info, ziel_t, cd };
  };
  let st = zeichnen();
  ziel.innerHTML = `<style>
.pb{position:relative;margin:1.6rem 0;padding:1.4rem 1.8rem;border-radius:24px;border:1px solid rgba(243,220,140,.45);color:#fff;overflow:hidden;
background:radial-gradient(120% 140% at 85% 30%,#8a1020 0%,#4a0710 60%,#22030a 100%)}
.pb-oben{margin:0;font-size:.78rem;font-weight:800;letter-spacing:.22em;color:#f3dc8c}
.pb h2#pb-titel{margin:.3rem 0 .3rem;font-family:Cardo,Georgia,serif!important;font-weight:700!important;text-transform:none!important;letter-spacing:.01em!important;font-size:clamp(1.5rem,3.4vw,2.2rem)!important;line-height:1.2!important;color:#fff!important}
.pb p.pb-info{margin:0 0 .9rem;color:#f6dede}
.pb-termine{display:flex;gap:.6rem;flex-wrap:wrap;margin-bottom:1rem}
.pb-termine span{background:linear-gradient(180deg,#fffaf0,#f6e6bd);color:#4a0710;border-radius:12px;padding:.45rem .8rem;font-weight:700;font-size:.92rem}
.pb-cd{display:flex;align-items:center;gap:.5rem;flex-wrap:wrap;margin-bottom:1rem}
.pb-cd small{font-size:.72rem;letter-spacing:.2em;color:#f3dc8c;font-weight:700;margin-right:.3rem;text-transform:uppercase}
.pb-cd div{min-width:3.4rem;text-align:center;padding:.35rem .3rem;border:1px solid rgba(243,220,140,.45);border-radius:10px;background:rgba(0,0,0,.2)}
.pb-cd b{display:block;font-family:Cardo,Georgia,serif;font-weight:400;font-size:1.5rem;line-height:1}
.pb-cd span{font-size:.65rem;opacity:.75}
.pb-knoepfe{display:flex;gap:.7rem;flex-wrap:wrap}
.pb .pb-btn{background:#f3dc8c!important;color:#4a0710!important;border-color:#f3dc8c!important;font-weight:800}
.pb-hinweis{margin:.8rem 0 0;font-size:.72rem;opacity:.7}
@media (max-width:640px){.pb{text-align:center;padding:1.4rem 1.1rem}.pb-termine,.pb-cd,.pb-knoepfe{justify-content:center}.pb-cd small{width:100%;margin:0}.pb-cd div{min-width:3.1rem}.pb-knoepfe .btn{flex:1 1 100%}}
</style>
  <p class="pb-oben"></p>
  <h2 id="pb-titel"></h2>
  <p class="pb-info"></p>
  <div class="pb-termine"><span>Fr 13.08.2027 · 20:30</span><span>So 15.08.2027 · 18:00</span><span>📍 Maspernplatz</span></div>
  <div class="pb-cd" role="timer" aria-label="Countdown"><small></small>${['Tage', 'Std.', 'Min.', 'Sek.'].map(e => `<div><b>–</b><span>${e}</span></div>`).join('')}</div>
  <div class="pb-knoepfe">${knoepfe}<a class="btn btn-ghost" href="konzerte.html">Alle Live-Termine</a></div>
  <p class="pb-hinweis">Tickets bei Reservix · Für das Sonntagskonzert gibt es vergünstigte Tickets für Kinder und Jugendliche · Angaben ohne Gewähr</p>`;
  const $ = s => ziel.querySelector(s);
  const felder = ziel.querySelectorAll('.pb-cd b');
  const tick = () => {
    const neu = zeichnen();
    if (neu.titel !== st.titel || !$('.pb-oben').textContent) { st = neu; $('.pb-oben').textContent = st.oben; $('#pb-titel').textContent = st.titel; $('.pb-info').textContent = st.info; $('.pb-cd small').textContent = st.cd; }
    $('.pb-cd').hidden = !st.ziel_t;
    if (!st.ziel_t) return;
    let r = Math.max(0, st.ziel_t - Date.now());
    [864e5, 36e5, 6e4, 1e3].forEach((e, i) => { const v = Math.floor(r / e); r -= v * e; felder[i].textContent = String(v).padStart(i ? 2 : 1, '0'); });
  };
  tick(); setInterval(tick, 1000);
  const platzieren = () => {
    const hero = document.querySelector(user ? '#mitglieder > .hero' : '#gast > .hero');
    if (hero) hero.after(ziel); else document.querySelector('main')?.prepend(ziel);
  };
  platzieren(); setTimeout(platzieren, 1200); setTimeout(platzieren, 3200);
}
