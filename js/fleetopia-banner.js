// ⚓ Startseite: Kachel „Fleetopia 2027“ in „Gerade aktuell“ – nur wenn die Themenwelt freigeschaltet ist.
// Eigene Gestaltung (Navy/Gold), keine Künstler- oder Markenfotos.
import { supabase, configured } from './app.js';
import { einhaengen } from './aktuell.js';

const ziel = document.getElementById('fleetopia-banner');
if (ziel && configured) start();

async function start() {
  const { data: e } = await supabase.from('fleetopia_einstellungen').select('aktiv,event_am').eq('id', 1).maybeSingle();
  if (!e?.aktiv) return;                      // aus = keine Kachel (auch nicht für Admins, damit die Startseite echt aussieht)
  const ziel_ms = new Date(e.event_am || '2027-09-21T20:00:00+02:00').getTime();
  if (Date.now() > ziel_ms + 864e5) return;
  ziel.innerHTML = `<style>
.flb{position:relative;overflow:hidden;border-radius:22px;padding:1.6rem 1.6rem 1.4rem;color:#fff;border:1px solid rgba(226,184,90,.55);
  background:radial-gradient(120% 90% at 85% 0%,#1f3a66 0%,#0f2142 50%,#060f22 100%)}
.flb::before{content:'';position:absolute;inset:auto -10% -40% -10%;height:70%;background:repeating-radial-gradient(ellipse at 50% 100%,rgba(226,184,90,.10) 0 2px,transparent 2px 22px);pointer-events:none}
.flb-oben{margin:0;font-size:.78rem;letter-spacing:.26em;text-transform:uppercase;color:#f3dc8c;font-weight:800}
.flb .flb-titel{margin:.35rem 0 .5rem;font-family:var(--font-script);font-size:clamp(2.6rem,7vw,3.6rem);line-height:1.05;font-weight:400;text-transform:none;letter-spacing:0;color:#fff;text-shadow:0 0 24px rgba(243,220,140,.35)}
.flb p{margin:.2rem 0;max-width:40rem}
.flb-cd{display:flex;gap:.6rem;margin:1rem 0}
.flb-cd div{min-width:64px;text-align:center;padding:.5rem .4rem;border-radius:12px;border:1px solid rgba(226,184,90,.45);background:rgba(255,255,255,.06)}
.flb-cd span{display:block;font-family:Cardo,Georgia,serif;font-size:1.7rem;line-height:1}
.flb-cd .flb-sek span{color:#f2b8c4}
.flb-cd .flb-sek.tick span{animation:flbTick .35s ease}
@keyframes flbTick{0%{transform:scale(1.18)}100%{transform:none}}
.flb-cd small{font-size:.62rem;letter-spacing:.16em;text-transform:uppercase;opacity:.75}
.flb-schiff{position:absolute;right:1.2rem;top:1rem;font-size:3rem;opacity:.9;animation:flbWelle 4s ease-in-out infinite}
@keyframes flbWelle{0%,100%{transform:translateY(0) rotate(-3deg)}50%{transform:translateY(-6px) rotate(3deg)}}
@media (prefers-reduced-motion:reduce){.flb-schiff{animation:none}}
</style>
  <section class="flb" aria-labelledby="flb-titel">
    <span class="flb-schiff" aria-hidden="true">🛳️</span>
    <p class="flb-oben">⚓ Neu in der Fanwelt</p>
    <div class="flb-titel" id="flb-titel" role="heading" aria-level="2">Fleetopia 2027</div>
    <p>Drei Schiffe, ein großes Finale: Am <strong>21. September 2027</strong> steht Helene in <strong>Málaga</strong> auf der Bühne. Entdecke Routen, Karte, Trailer und alle Infos in unserer neuen Themenwelt.</p>
    <div class="flb-cd" role="timer" aria-label="Countdown bis zum Fleetopia-Finale">${['Tage', 'Std.', 'Min.', 'Sek.'].map((x, i) => `<div${i === 3 ? ' class="flb-sek"' : ''}><span>–</span><small>${x}</small></div>`).join('')}</div>
    <a class="btn" href="fleetopia.html">⚓ Zur Fleetopia-Themenwelt</a>
  </section>`;
  const felder = ziel.querySelectorAll('.flb-cd span');
  const sek = ziel.querySelector('.flb-sek'), ruhig = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const tick = () => {
    let r = Math.max(0, ziel_ms - Date.now());
    [864e5, 36e5, 6e4, 1e3].forEach((t, i) => { const v = Math.floor(r / t); r -= v * t; felder[i].textContent = i ? String(v).padStart(2, '0') : v; });
    if (!ruhig) { sek.classList.remove('tick'); void sek.offsetWidth; sek.classList.add('tick'); }
  };
  tick(); setInterval(tick, 1000);
  einhaengen(ziel, 2.2, '⚓ Fleetopia');
}
