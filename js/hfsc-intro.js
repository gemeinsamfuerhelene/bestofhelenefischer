// 🎤 Vorschaltseite „Helene Fischer Song Contest 2027 – es geht los!“
// Ab dem 2. Januar bis zum Start der ersten Runde (Mo 4.1., 0:00) einmal pro Besuch auf der Startseite.
// Danach übernimmt die Erinnerung „Deine Stimme fehlt noch!“ (hfsc-erinnerung.js).
// Zum Testen: index.html?hfsc-intro
import { supabase, configured, esc, safeUrl } from './app.js';
import { musikStart, musikStopp } from './show-musik.js';
import { SITE_NAME } from './config.js';

const AB = new Date('2027-01-02T00:00:00+01:00').getTime();

export async function zeigeHfscIntro(user) {
  if (document.querySelector('.intro, .prs, .prs-wandel')) return false;
  const vorschau = new URLSearchParams(location.search).has('hfsc-intro');
  if (!vorschau && Date.now() < AB) return false;
  let cover = null;
  let runde = { nr: 1, titel: 'Von hier bis unendlich', album: 'Von hier bis unendlich', jahr: 2006, farbe: '#486B9C', start_am: '2027-01-04T00:00:00+01:00', show_am: '2027-01-10T20:00:00+01:00' };
  if (configured) {
    const { data } = await supabase.from('hfsc_runden').select('nr,titel,album,jahr,farbe,start_am,show_am,art').eq('art', 'vorrunde').gt('nr', 0).order('nr');
    const erste = (data || []).filter(r => r.art === 'vorrunde' && r.nr > 0).sort((a, b) => a.nr - b.nr)[0];
    if (erste) runde = erste;
    if (runde.album) {   // Albumcover aus der Diskografie – mit Quellenangabe
      const { data: rel } = await supabase.from('releases').select('titel,label,cover_url').ilike('titel', runde.album);
      const c = (rel || []).find(x => safeUrl(x.cover_url) && String(x.titel).trim().toLowerCase() === runde.album.trim().toLowerCase());
      if (c) cover = { url: safeUrl(c.cover_url), label: c.label };
    }
  }
  const START = new Date(runde.start_am).getTime();
  if (!vorschau && Date.now() >= START) return false;
  const key = 'hfsc-intro-2027';
  try { if (!vorschau && sessionStorage.getItem(key)) return false; } catch {}

  const show = new Date(runde.show_am).toLocaleString('de-DE', { weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Berlin' });
  const el = document.createElement('div');
  el.className = 'intro hfi';
  el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', 'Helene Fischer Song Contest 2027');
  el.innerHTML = `<style>
.hfi{background:radial-gradient(ellipse 110% 80% at 50% 0%,#24407a 0%,#0e1d44 45%,#050b1f 100%)!important;text-align:center}
.hfi::after{display:none}
.hfi-inner{position:relative;z-index:1;max-width:820px;width:100%}
.hfi-herz{display:block;margin:0 auto;width:clamp(70px,14vw,110px);height:auto;filter:drop-shadow(0 0 24px rgba(243,220,140,.55));animation:hfi-puls 2.6s ease-in-out infinite}
@keyframes hfi-puls{50%{transform:scale(1.06)}}
.hfi-oben{margin:.8rem 0 0;font-size:.85rem;letter-spacing:.35em;font-weight:800;color:#f3dc8c}
html .hfi h1.hfi-titel,html[data-theme] .hfi h1.hfi-titel{margin:.5rem 0 1.2rem!important;font-family:Cardo,Georgia,serif!important;font-weight:400!important;text-transform:none!important;letter-spacing:.01em!important;
  font-size:clamp(2.6rem,8.5vw,5rem)!important;line-height:1.05!important;color:#fff!important}
.hfi-titel span{background:linear-gradient(180deg,#fffaf0,#fbe9b8 45%,#e2b85a);-webkit-background-clip:text;background-clip:text;color:transparent}
.hfi-klein{margin:0 0 .7rem;font-size:.8rem;letter-spacing:.24em;text-transform:uppercase;opacity:.85}
.hfi-z{display:flex;justify-content:center;gap:clamp(.4rem,2vw,1rem)}
.hfi-z div{min-width:clamp(4.2rem,17vw,7.6rem);padding:clamp(.6rem,2vw,1rem) .3rem;border-radius:18px;border:1px solid rgba(243,220,140,.5);background:rgba(5,11,31,.55)}
.hfi-z b{display:block;font-family:Cardo,Georgia,serif;font-weight:400;font-size:clamp(2.1rem,7.5vw,4.2rem);line-height:1;color:#f3dc8c;font-variant-numeric:tabular-nums}
.hfi-z small{display:block;margin-top:.35rem;font-size:clamp(.6rem,2vw,.78rem);letter-spacing:.2em;text-transform:uppercase;opacity:.8}
.hfi-runde{display:inline-block;max-width:100%;text-align:center;margin:1.5rem 0 0;padding:.55rem 1.1rem;border-radius:999px;border:1px solid rgba(255,255,255,.25);background:rgba(255,255,255,.06)}
.hfi-runde i{display:inline-block;vertical-align:-1px;width:12px;height:12px;margin-right:.5rem;border-radius:50%;box-shadow:0 0 12px currentColor}
.hfi-album{display:flex;flex-direction:column;align-items:center;gap:.9rem;margin-top:1.6rem}
.hfi-album figure{margin:0}
.hfi-album img{display:block;width:clamp(190px,46vw,260px);aspect-ratio:1;object-fit:cover;border-radius:14px;box-shadow:0 12px 30px rgba(0,0,0,.55),0 0 30px rgba(72,107,156,.6)}
.hfi-album figcaption{margin-top:.45rem;font-size:.72rem;opacity:.7}
.hfi-album .hfi-runde{margin:0;font-size:1.05rem}
.hfi-rechts{display:flex;flex-direction:column;align-items:center}
.hfi-rechts .hfi-text{margin-top:.9rem}
@media (min-width:760px){.hfi-album{flex-direction:row;justify-content:center;gap:2rem;text-align:left}
 .hfi-album img{width:230px}.hfi-album figcaption{text-align:center}
 .hfi-rechts{align-items:flex-start;max-width:30em}.hfi-rechts .hfi-text{margin:1rem 0 0;text-align:left}}
.intro.hfi{overflow-y:auto}
.hfi-ton{position:absolute;top:1rem;right:1rem;z-index:2;display:flex;align-items:center;gap:.4rem;padding:.5rem .9rem;border-radius:999px;border:1px solid rgba(255,255,255,.4);background:rgba(5,11,31,.6);color:#fff;font:600 .8rem Inter,sans-serif;cursor:pointer}
.hfi-ton[aria-pressed="true"]{background:#f3dc8c;color:#1d1505;border-color:#f3dc8c}
.hfi-text{margin:.9rem auto 0;max-width:34em;color:#e6edff;line-height:1.55}
.hfi-knoepfe{display:flex;flex-wrap:wrap;justify-content:center;gap:.7rem;margin-top:1.5rem}
.hfi .hfi-weiter{background:transparent!important;color:#fff!important;border:1px solid rgba(255,255,255,.55)!important}
@media (min-width:760px) and (max-height:860px){.hfi-herz{width:80px}.hfi-oben{margin-top:.4rem}html .hfi h1.hfi-titel,html[data-theme] .hfi h1.hfi-titel{margin:.2rem 0 .7rem!important;font-size:3.4rem!important}.hfi-z div{min-width:6.2rem;padding:.55rem .3rem}.hfi-z b{font-size:3rem}.hfi-album{margin-top:1.1rem}.hfi-knoepfe{margin-top:1.1rem}}
@media (prefers-reduced-motion:reduce){.hfi-herz{animation:none}}
</style>
  <button class="hfi-ton" type="button" aria-pressed="false" title="Song-Contest-Musik ein- oder ausschalten">🔈 Musik an</button>
  <div class="hfi-inner">
    <img class="hfi-herz" src="img/hfsc-herz.svg" alt="" aria-hidden="true">
    <p class="hfi-oben">✦ HELENE FISCHER SONG CONTEST 2027 ✦</p>
    <h1 class="hfi-titel">Bald geht's <span>los!</span></h1>
    <p class="hfi-klein">Die erste Runde startet in</p>
    <div class="hfi-z" role="timer">${['Tage', 'Stunden', 'Minuten', 'Sekunden'].map(t => `<div><b>–</b><small>${t}</small></div>`).join('')}</div>
    <div class="hfi-album">
      ${cover ? `<figure><img src="${esc(cover.url)}" alt="Albumcover „${esc(runde.album)}“"><figcaption>Cover: © ${esc(cover.label || 'jeweiliger Rechteinhaber')}</figcaption></figure>` : ''}
      <div class="hfi-rechts"><p class="hfi-runde"><i style="background:${runde.farbe || '#486B9C'};color:${runde.farbe || '#486B9C'}"></i>Runde ${runde.nr}: <strong>${esc(runde.titel)}</strong>${runde.jahr ? ` (${runde.jahr})` : ''}</p>
    <p class="hfi-text">Zehn Alben, über 180 Songs – und ihr kürt den Lieblingssong der Fans! Vergib jede Woche deine 12, 10, 8 … 1 Punkt. ${show.replace(/^./, c => c.toUpperCase())} Uhr: die erste Live-Ergebnis-Show. Das große Finale steigt am 20. März.</p></div>
    </div>
    <div class="hfi-knoepfe">
      <a class="btn hfi-los" href="song-contest.html">🎤 Zum Song Contest</a>
      <button class="btn hfi-weiter" type="button">Weiter zur ${SITE_NAME}</button>
    </div>
  </div>`;
  document.body.prepend(el);
  document.documentElement.classList.add('intro-offen');
  const felder = el.querySelectorAll('.hfi-z b');
  const tick = () => {
    let r = Math.max(0, START - Date.now());
    [864e5, 36e5, 6e4, 1e3].forEach((e, i) => { const v = Math.floor(r / e); r -= v * e; felder[i].textContent = String(v).padStart(i ? 2 : 1, '0'); });
  };
  tick(); const timer = setInterval(tick, 250);
  const merken = () => { try { sessionStorage.setItem(key, '1'); } catch {} };
  // 🎵 eigene Song-Contest-Musik (im Browser erzeugt, keine fremde Musik) – nur auf Wunsch
  const tonKnopf = el.querySelector('.hfi-ton');
  const musik = an => { tonKnopf.setAttribute('aria-pressed', String(an)); tonKnopf.textContent = an ? '🔊 Musik aus' : '🔈 Musik an';
    an ? musikStart() : musikStopp(); };
  tonKnopf.addEventListener('click', () => musik(tonKnopf.getAttribute('aria-pressed') !== 'true'));
  const aufraeumen = () => { clearInterval(timer); musikStopp(); document.removeEventListener('keydown', taste); document.documentElement.classList.remove('intro-offen'); };
  const schliessen = () => { merken(); aufraeumen(); el.classList.add('weg'); setTimeout(() => el.remove(), 500); };
  const taste = e => { if (e.key === 'Escape') schliessen(); };
  el.querySelector('.hfi-los').addEventListener('click', merken);
  el.querySelector('.hfi-weiter').addEventListener('click', schliessen);
  document.addEventListener('keydown', taste);
  el.querySelector('.hfi-los').focus({ preventScroll: true });
  return true;
}
