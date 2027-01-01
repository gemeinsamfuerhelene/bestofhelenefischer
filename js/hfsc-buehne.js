// 🎤 Startseite: große Song-Contest-Bühne direkt unter der Begrüßung (Gäste & Mitglieder)
// Runde 1 „Von hier bis unendlich“: vom 2.1. bis 11.1.2027 0:00 – mit eigenem Trailer (selbst gehostet, keine fremden Inhalte).
// Zum Testen: index.html?hfsc-buehne
import { esc } from './app.js';

// Alle neun Album-Runden (gleich wie in hfsc_runden): Start montags 0:00, Voting bis Sonntag 18 Uhr, Show 20 Uhr
const RUNDEN = [
  [1, 'Von hier bis unendlich', 2006, '#486B9C', 3, '2027-01-04'], [2, 'So nah wie Du', 2007, '#F4E4BD', 3, '2027-01-11'],
  [3, 'Zaubermond', 2008, '#A8AA49', 4, '2027-01-18'], [4, 'So wie ich bin', 2009, '#E99AAE', 3, '2027-01-25'],
  [5, 'Für einen Tag', 2011, '#079FAA', 4, '2027-02-01'], [6, 'The English Ones', 2010, '#F3B52F', 4, '2027-02-08'],
  [7, 'Farbenspiel', 2013, '#BD278E', 5, '2027-02-15'], [8, 'Helene Fischer', 2017, '#C9CED2', 5, '2027-02-22'],
  [9, 'Rausch', 2021, '#6554C5', 6, '2027-03-01']].map(([nr, titel, jahr, farbe, q, tag]) => {
  const START = new Date(tag + 'T00:00:00+01:00').getTime(), T = 864e5;
  return { nr, titel, jahr, farbe, q, START, ENDE: START + 6 * T + 18 * 36e5, SHOW: START + 6 * T + 20 * 36e5, BIS: START + 7 * T,
    AB: nr === 1 ? new Date('2027-01-02T00:00:00+01:00').getTime() : START };
});
let START, ENDE, SHOW;
const datum = ms => new Date(ms).toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'Europe/Berlin' });

function phase(j) {
  if (j < START) return { k: 'Die Abstimmung startet in', ziel: START };
  if (j < ENDE) return { k: 'Die Abstimmung läuft noch', ziel: ENDE };
  if (j < SHOW) return { k: 'Die Live-Ergebnis-Show beginnt in', ziel: SHOW };
  return { k: 'Die Ergebnis-Show läuft – jetzt reinschauen!', ziel: null };
}

export function hfscBuehneZeigen(user) {
  const such = new URLSearchParams(location.search), test = such.has('hfsc-buehne');
  const jetzt = Date.now();
  const R = test && such.get('hfsc-buehne') ? RUNDEN.find(x => x.nr === +such.get('hfsc-buehne'))
    : RUNDEN.find(x => jetzt >= x.AB && jetzt < x.BIS) || (test ? RUNDEN[0] : null);
  if (!R) return;
  ({ START, ENDE, SHOW } = R);
  const hero = document.querySelector(user ? '#mitglieder > .hero' : '#gast > .hero');
  if (!hero || document.getElementById('hfsc-buehne')) return;

  const el = document.createElement('section');
  el.id = 'hfsc-buehne'; el.className = 'hsb'; el.setAttribute('aria-label', 'Helene Fischer Song Contest 2027');
  const knopf = user
    ? `<a class="btn hsb-los" href="song-contest.html">🎤 Zum Song Contest</a>`
    : `<a class="btn hsb-los" href="login.html#registrieren">Kostenlos Mitglied werden & mitstimmen</a><a class="btn btn-ghost" href="song-contest.html">Mehr zum Song Contest</a>`;
  el.innerHTML = `<style>
.hsb{position:relative;margin:.4rem 0 1.6rem;padding:clamp(1.1rem,3vw,2rem);border-radius:24px;overflow:hidden;color:#fff;
 background:radial-gradient(ellipse 90% 80% at 30% 20%,#2c4c86 0%,#12244f 48%,#060d24 100%);border:1px solid rgba(243,220,140,.35);box-shadow:0 20px 50px rgba(3,8,25,.5)}
.hsb::before{content:"";position:absolute;inset:0;pointer-events:none;background-image:radial-gradient(1.5px 1.5px at 12% 18%,#fff8,transparent),radial-gradient(1.2px 1.2px at 78% 12%,#fff9,transparent),radial-gradient(1.5px 1.5px at 62% 82%,#fff6,transparent),radial-gradient(1px 1px at 30% 70%,#fff8,transparent),radial-gradient(1.3px 1.3px at 90% 60%,#fff7,transparent)}
.hsb-raster{position:relative;display:grid;grid-template-columns:1.25fr 1fr;gap:clamp(1rem,3vw,2.2rem);align-items:center}
.hsb-video{position:relative;border-radius:16px;overflow:hidden;box-shadow:0 14px 36px rgba(0,0,0,.55),0 0 0 1px rgba(243,220,140,.3);background:#050b1f}
.hsb-video video{display:block;width:100%;aspect-ratio:16/9;background:#050b1f}
.hsb-oben{margin:0;font-size:.74rem;font-weight:800;letter-spacing:.3em;color:#f3dc8c;text-transform:uppercase}
.hsb h2{margin:.35rem 0 .2rem!important;font-family:Cardo,Georgia,serif!important;font-weight:400!important;font-size:clamp(1.9rem,4.4vw,2.9rem)!important;line-height:1.08!important;color:#fff!important;text-transform:none!important;letter-spacing:.005em!important}
.hsb h2 span{background:linear-gradient(180deg,#fffaf0,#fbe9b8 45%,#e2b85a);-webkit-background-clip:text;background-clip:text;color:transparent}
.hsb-runde{display:inline-block;margin:.7rem 0 0;padding:.4rem .9rem;border-radius:999px;border:1px solid rgba(255,255,255,.25);background:rgba(255,255,255,.07);font-size:.92rem}
.hsb-runde i{display:inline-block;vertical-align:-1px;margin-right:.5rem;width:11px;height:11px;border-radius:50%;background:#486B9C;box-shadow:0 0 10px #6f95cf}
.hsb-text{margin:.8rem 0 0;color:#e3ebff;line-height:1.55;font-size:1rem;max-width:none}
.hsb-zeit{margin-top:1rem;padding:.7rem .9rem;border-radius:14px;background:rgba(5,11,31,.5);border:1px solid rgba(243,220,140,.3)}
.hsb-zeit small{display:block;font-size:.7rem;letter-spacing:.2em;text-transform:uppercase;color:#f3dc8c;font-weight:700}
.hsb-zeit b{display:block;margin-top:.2rem;font-family:Cardo,Georgia,serif;font-weight:400;font-size:1.6rem;color:#fff;font-variant-numeric:tabular-nums}
.hsb-knoepfe{display:flex;flex-wrap:wrap;gap:.6rem;margin-top:1.1rem}
.hsb .hsb-los{background:linear-gradient(180deg,#fbe9b8,#d9a441)!important;color:#2a1a04!important;border-color:#f3dc8c!important}
.hsb-fuss{position:relative;margin:.9rem 0 0;font-size:.72rem;opacity:.6}
@media (max-width:820px){.hsb-raster{grid-template-columns:1fr}}
@media (max-width:480px){.hsb-oben{letter-spacing:.1em;font-size:.66rem}.hsb h2{font-size:1.8rem!important}.hsb-knoepfe .btn{flex:1 1 100%;text-align:center}}
</style>
<div class="hsb-raster">
  <div class="hsb-video"><video controls playsinline preload="none" poster="img/hfsc-runde${R.nr}-trailer.jpg" aria-label="Trailer: Qualifikationsrunde ${R.nr} – ${esc(R.titel)}">
    <source src="video/hfsc-runde${R.nr}-trailer.mp4" type="video/mp4"></video></div>
  <div>
    <p class="hsb-oben">✦ Das große Fan-Event 2027 ✦</p>
    <h2>Helene Fischer <span>Song Contest</span></h2>
    <p class="hsb-runde"><i aria-hidden="true" style="background:${R.farbe};box-shadow:0 0 10px ${R.farbe}"></i>Qualifikationsrunde ${R.nr}: <strong>${esc(R.titel)}</strong> (${R.jahr})</p>
    <p class="hsb-text">Zehn Alben, über 180 Songs – und ihr entscheidet, welcher Song der Lieblingssong aller Fans wird. ${R.nr === 1 ? 'Los geht\'s mit dem Debütalbum' : `Diese Woche ist das Album „${esc(R.titel)}“ dran`}: Wähle deine Top 10 und vergib deine 12, 10, 8 … 1 Punkt. Die besten ${R.q} Songs kommen weiter – das verraten wir am ${datum(SHOW)} um 20 Uhr in der Live-Ergebnis-Show. Das große Finale steigt am 20. März.</p>
    <div class="hsb-zeit" role="timer"><small></small><b></b></div>
    <div class="hsb-knoepfe">${knopf}</div>
  </div>
</div>
<p class="hsb-fuss">Inoffizielle Fan-Aktion der ${esc('Helene Fischer Fanwelt')} · keine Aktion von Helene Fischer oder ihrem Management · Musik im Trailer: eigene Komposition</p>`;
  hero.after(el);
  const ak = document.getElementById('aktuell');
  if (ak) el.after(ak);   // „Gerade aktuell“ folgt unter der Bühne

  const k = el.querySelector('.hsb-zeit small'), b = el.querySelector('.hsb-zeit b');
  const zwei = n => String(n).padStart(2, '0');
  const tick = () => {
    const p = phase(Date.now());
    k.textContent = p.k;
    if (!p.ziel) { b.textContent = '🎉'; return; }
    const r = Math.max(0, p.ziel - Date.now()), s = Math.floor(r / 1000);
    const t = Math.floor(s / 86400), h = Math.floor(s % 86400 / 3600), m = Math.floor(s % 3600 / 60);
    b.textContent = `${t ? `${t} ${t === 1 ? 'Tag' : 'Tage'} · ` : ''}${zwei(h)}:${zwei(m)}:${zwei(s % 60)}`;
  };
  tick(); setInterval(tick, 1000);
}
