// 🎤 Helene Fischer Song Contest 2027 – Kachel mit Logo und Countdown auf der Startseite (für alle).
import { supabase, getUser, configured } from './app.js';

const ziel = document.createElement('section');
ziel.className = 'hb';
ziel.setAttribute('aria-labelledby', 'hb-titel');
start();

async function start() {
  const user = await getUser().catch(() => null);
  let titel = 'Coming soon · Start am 4. Januar', text = 'Zehn Alben, über 180 Songs – und ihr kürt den Lieblingssong der Fans. Mit 12, 10, 8 … 1 Punkt, Jurys aus jedem Bundesland und großem Finale an Ostern.';
  let zielzeit = new Date('2027-01-04T00:00:00+01:00').getTime(), cdText = 'Start in', knopf = '🎤 Zum Song Contest';
  if (configured) {
    const { data } = await supabase.from('hfsc_runden').select('nr,titel,art,start_am,ende_am,show_am').gt('nr', 0).order('nr');
    const jetzt = Date.now(), t = d => new Date(d).getTime();
    const lauf = (data || []).find(r => t(r.start_am) <= jetzt && jetzt < t(r.ende_am));
    const show = (data || []).find(r => t(r.ende_am) <= jetzt && jetzt < t(r.show_am || r.ende_am) + 3 * 36e5);
    const ende = data?.length && jetzt > t(data.at(-1).show_am) + 7 * 864e5;
    if (ende) return;                                   // eine Woche nach dem Finale verschwindet die Kachel
    if (show) { titel = `Heute 20 Uhr: Ergebnis-Show · ${show.titel}`; text = 'Wer zieht weiter? Die Punkte werden verkündet – schaut mit uns gemeinsam!'; zielzeit = t(show.show_am); cdText = 'Show in'; knopf = '📺 Zur Show'; }
    else if (lauf) { titel = `Woche ${lauf.nr}: ${lauf.titel}`; text = lauf.art === 'vorrunde' ? 'Jetzt abstimmen! Vergib deine 12, 10, 8 … 1 Punkt – die besten Songs ziehen weiter.' : 'Jetzt abstimmen!'; zielzeit = t(lauf.ende_am); cdText = 'Voting endet in'; knopf = user ? '🗳️ Jetzt abstimmen' : '🎤 Zum Song Contest'; }
    else if (jetzt >= zielzeit) { const n = (data || []).find(r => t(r.start_am) > jetzt); if (n) { titel = `Nächste Runde: ${n.titel}`; zielzeit = t(n.start_am); cdText = 'Start in'; } }
  }
  ziel.innerHTML = `<style>
.hb{display:flex;align-items:center;gap:2rem;margin:1.6rem 0;padding:1.4rem 1.8rem;border-radius:24px;border:1px solid rgba(243,220,140,.4);
background:radial-gradient(120% 140% at 15% 40%,#7a0d18 0%,#4a0710 55%,#22030a 100%);color:#fff;overflow:hidden}
.hb-logo{flex:0 0 auto;width:min(230px,34vw);height:auto;filter:drop-shadow(0 0 26px rgba(255,217,138,.35))}
.hb-text{flex:1;min-width:0}
.hb-oben{margin:0;font-size:.78rem;font-weight:700;letter-spacing:.28em;color:#f3dc8c}
.hb h2#hb-titel{margin:.3rem 0 .2rem;font-family:Cardo,Georgia,serif!important;font-weight:400!important;text-transform:none!important;letter-spacing:.01em!important;font-size:clamp(1.5rem,3.4vw,2.2rem)!important;line-height:1.2!important;color:#fff!important}
.hb-slogan{margin:0 0 .6rem;font-family:Cardo,Georgia,serif;font-style:italic;color:#ffe7a8}
.hb p.hb-info{margin:0 0 .9rem;color:#f6dede}
.hb-cd{display:flex;align-items:center;gap:.5rem;flex-wrap:wrap;margin-bottom:1rem}
.hb-cd small{font-size:.72rem;letter-spacing:.2em;color:#f3dc8c;font-weight:700;margin-right:.3rem;text-transform:uppercase}
.hb-cd div{min-width:3.4rem;text-align:center;padding:.35rem .3rem;border:1px solid rgba(243,220,140,.45);border-radius:10px;background:rgba(0,0,0,.2)}
.hb-cd b{display:block;font-family:Cardo,Georgia,serif;font-weight:400;font-size:1.5rem;line-height:1}
.hb-cd span{font-size:.65rem;opacity:.75}
.hb-knoepfe{display:flex;gap:.7rem;flex-wrap:wrap}
.hb-modal{position:fixed;inset:0;z-index:200;background:rgba(0,0,0,.85);display:grid;place-items:center;padding:1rem}
.hb-modal video{max-height:80vh;max-width:min(94vw,960px);width:100%;border-radius:14px;display:block}
.hb-quelle{max-width:min(94vw,960px);margin:.5rem auto 0;font-size:.72rem;line-height:1.4;color:#f6dede;text-align:center}.hb-quelle a{color:#f3dc8c}
.hb-zu{position:absolute;top:1rem;right:1rem;width:48px;height:48px;border-radius:50%;border:0;font-size:1.6rem;cursor:pointer}
@media (max-width:640px){.hb{flex-direction:column;text-align:center;gap:1rem;padding:1.4rem 1.1rem}.hb-logo{width:60%}.hb-cd,.hb-knoepfe{justify-content:center}.hb-cd small{width:100%;margin:0}.hb-cd div{min-width:3.1rem}}
</style>
  <img class="hb-logo" src="img/hfsc-herz.svg" alt="Logo des Helene Fischer Song Contest 2027: ein Herz aus zehn bunten Federn">
  <div class="hb-text">
    <p class="hb-oben">HELENE FISCHER SONG CONTEST 2027</p>
    <h2 id="hb-titel">${titel}</h2>
    <p class="hb-slogan">Zehn Federn. Ein Herz. Gemeinsam WIR.</p>
    <p class="hb-info">${text}</p>
    <div class="hb-cd" role="timer" aria-label="Countdown"><small>${cdText}</small>${['Tage', 'Std.', 'Min.', 'Sek.'].map(e => `<div><b>–</b><span>${e}</span></div>`).join('')}</div>
    <div class="hb-knoepfe"><a class="btn" href="song-contest.html">${knopf}</a><button type="button" class="btn btn-ghost hb-trailer">🎬 Trailer ansehen</button></div>
  </div>`;
  const felder = ziel.querySelectorAll('.hb-cd b');
  const tick = () => { let r = Math.max(0, zielzeit - Date.now()); [864e5, 36e5, 6e4, 1e3].forEach((e, i) => { const v = Math.floor(r / e); r -= v * e; felder[i].textContent = String(v).padStart(i ? 2 : 1, '0'); }); };
  tick(); setInterval(tick, 1000);
  ziel.querySelector('.hb-trailer').onclick = () => {
    const d = document.createElement('div');
    d.className = 'hb-modal'; d.setAttribute('role', 'dialog'); d.setAttribute('aria-modal', 'true'); d.setAttribute('aria-label', 'Trailer zum Helene Fischer Song Contest');
    d.innerHTML = '<button type="button" class="hb-zu" aria-label="Schließen">×</button><div><video src="video/hfsc-2027-trailer.mp4" controls autoplay playsinline></video><p class="hb-quelle">Musik: M.-A. Charpentier, Te Deum H.146, Prélude – Collegium Instrumentale Carmeli, Ltg. Michael Stenov (<a href="https://creativecommons.org/licenses/by-sa/4.0/deed.de" target="_blank" rel="noopener">CC BY-SA 4.0</a>, via IMSLP) · Trailer: Helene Fischer Fanwelt (CC BY-SA 4.0)</p></div>';
    const zu = () => d.remove();
    d.onclick = e => { if (e.target === d || e.target.closest('.hb-zu')) zu(); };
    document.addEventListener('keydown', function esc(e) { if (e.key === 'Escape') { zu(); document.removeEventListener('keydown', esc); } });
    ziel.append(d);
  };
  const platzieren = () => {
    const hero = document.querySelector(user ? '#mitglieder > .hero' : '#gast > .hero');
    const sb = document.getElementById('show-banner');
    // Reihenfolge nach Countdown: Paderborn (20.12.) → ZDF-Show (25.12.) → Song Contest (4.1.)
    const pb = document.getElementById('pb-banner');
    let vor = hero;
    if (pb && pb.isConnected && pb.parentElement === hero?.parentElement) vor = pb;
    if (sb && sb.childElementCount && sb.parentElement === hero?.parentElement) { vor.after(sb); vor = sb; }
    if (vor) vor.after(ziel); else document.querySelector('main')?.prepend(ziel);
  };
  platzieren(); setTimeout(platzieren, 1500); setTimeout(platzieren, 3500);
}
