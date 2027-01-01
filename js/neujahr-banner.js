// 🎆 Startseite: Kachel „Silvester-Countdown“ in „Gerade aktuell“ – vom 27.12. bis 2.1.
import { getUser } from './app.js';
import { einhaengen } from './aktuell.js';

const AB = new Date('2026-12-27T00:00:00+01:00').getTime();
const BIS = new Date('2027-01-02T00:00:00+01:00').getTime();   // Silvester ist am 2.1. vorbei (Mike)
const ZIEL = new Date('2027-01-01T00:00:00+01:00').getTime();
const ziel = document.createElement('section');
ziel.className = 'nj-kachel';

const user = await getUser().catch(() => null);
if ((Date.now() >= AB && Date.now() < BIS) || new URLSearchParams(location.search).has('neujahr')) {
  ziel.innerHTML = `<style>
.nj-kachel{position:relative;overflow:hidden;border-radius:24px;padding:1.6rem 1.6rem 1.4rem;text-align:center;color:#fff;border:1px solid rgba(243,220,140,.45);
  background:radial-gradient(ellipse 80% 120% at 50% 0%,#3a0812 0%,#14020a 60%,#070106 100%)}
.nj-kachel:before{content:"";position:absolute;inset:0;pointer-events:none;opacity:.7;
  background:radial-gradient(circle at 15% 30%,rgba(243,220,140,.35) 0 2px,transparent 3px),radial-gradient(circle at 80% 20%,rgba(232,52,54,.35) 0 2px,transparent 3px),
  radial-gradient(circle at 70% 70%,rgba(101,84,197,.4) 0 2px,transparent 3px),radial-gradient(circle at 30% 80%,rgba(7,159,170,.35) 0 2px,transparent 3px);background-size:180px 140px}
.nj-k-o{margin:0;font-size:.78rem;letter-spacing:.3em;font-weight:800;color:#f3dc8c}
.nj-kachel h2.nj-k-t{margin:.4rem 0 .8rem!important;font-family:Cardo,Georgia,serif!important;font-weight:400!important;text-transform:none!important;letter-spacing:.01em!important;font-size:clamp(1.8rem,5vw,2.6rem)!important;color:#fff!important}
.nj-k-t span{color:#f3dc8c}
.nj-k-z{display:flex;justify-content:center;gap:.5rem;margin-bottom:1rem}
.nj-k-z div{min-width:3.8rem;padding:.45rem .3rem;border:1px solid rgba(243,220,140,.45);border-radius:12px;background:rgba(0,0,0,.25)}
.nj-k-z b{display:block;font-family:Cardo,Georgia,serif;font-weight:400;font-size:1.8rem;line-height:1;color:#f3dc8c}.nj-k-z small{font-size:.64rem;opacity:.75}
.nj-k-text{margin:0 0 1rem;color:#f6dede}
.nj-kachel.nj-neu{background:radial-gradient(ellipse 80% 120% at 50% 0%,#2a5bb0 0%,#12306f 55%,#071a44 100%);border-color:rgba(220,235,255,.55)}
.nj-neu .nj-k-text{color:#e6f0ff;max-width:46ch;margin-left:auto;margin-right:auto}
.nj-k-knoepfe{display:flex;flex-wrap:wrap;justify-content:center;gap:.6rem}
</style>
  <p class="nj-k-o">🎆 SILVESTER IN DER FANWELT</p>
  <h2 class="nj-k-t">Noch bis <span>2027</span></h2>
  <div class="nj-k-z" role="timer">${['Tage', 'Std.', 'Min.', 'Sek.'].map(t => `<div><b>–</b><small>${t}</small></div>`).join('')}</div>
  <p class="nj-k-text">Feuerwerk zum Selberzünden, unser Jahresrückblick${user ? ' und deine Wünsche für 2027' : ''} – und um Mitternacht das große Finale!</p>
  <a class="btn" href="neujahr.html">🎆 Zum Countdown</a>`;
  const felder = ziel.querySelectorAll('.nj-k-z b');
  const tick = () => {
    let r = ZIEL - Date.now();
    if (r <= 0) {
      if (ziel.dataset.neujahr) return;
      ziel.dataset.neujahr = '1';
      ziel.classList.add('nj-neu');
      ziel.querySelector('.nj-k-o').textContent = '❄️ WILLKOMMEN IN 2027';
      ziel.querySelector('.nj-k-t').innerHTML = 'Frohes neues Jahr <span>2027</span>! 🥂';
      ziel.querySelector('.nj-k-z').hidden = true;
      ziel.querySelector('.nj-k-text').innerHTML = 'Danke für ein unvergessliches erstes Jahr! 💛 Die Fanwelt hat sich verwandelt: neues <strong>Winterdesign</strong>, der <strong>Fanwelt-Pass Winterzauber</strong> und jeden Tag ein neues Wort bei <strong>WIR RÄTSELN</strong>.';
      ziel.querySelector('.btn').outerHTML = user
        ? '<div class="nj-k-knoepfe"><a class="btn" href="pass.html">⭐ Zum Fanwelt-Pass</a><a class="btn btn-ghost" href="raetseln.html">🔤 Tageswort spielen</a><a class="btn btn-ghost" href="neujahr.html">🎆 Feuerwerk</a></div>'
        : '<div class="nj-k-knoepfe"><a class="btn" href="login.html#registrieren">✨ Kostenlos Mitglied werden</a><a class="btn btn-ghost" href="neujahr.html">🎆 Feuerwerk</a></div>';
      return;
    }
    [864e5, 36e5, 6e4, 1e3].forEach((e, i) => { const v = Math.floor(r / e); r -= v * e; felder[i].textContent = String(v).padStart(i ? 2 : 1, '0'); });
  };
  tick(); setInterval(tick, 1000);
  einhaengen(ziel, Date.now() >= ZIEL ? -2 : 0, Date.now() >= ZIEL ? '🎆 Neujahr' : '🎆 Silvester');   // ab Neujahr ganz vorne
}
