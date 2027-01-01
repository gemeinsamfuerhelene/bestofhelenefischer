// 💬 WhatsApp-Kanal auf der Startseite – schmale, gut sichtbare Leiste für Gäste und Mitglieder.
import { getUser } from './app.js';

const KANAL = 'https://whatsapp.com/channel/0029Vb9lHWdBA1evwLpd3T1k';
const leiste = document.createElement('a');
leiste.className = 'wa-leiste';
leiste.href = KANAL; leiste.target = '_blank'; leiste.rel = 'noopener';
leiste.innerHTML = `<style>
.wa-leiste{display:flex;align-items:center;gap:1rem;margin:1.2rem 0;padding:.9rem 1.2rem;border-radius:18px;text-decoration:none;color:#fff!important;
  background:linear-gradient(90deg,rgba(243,220,140,.14),rgba(72,107,156,.12));border:1px solid rgba(243,220,140,.4);transition:background .2s}
.wa-leiste:hover,.wa-leiste:focus-visible{background:linear-gradient(90deg,rgba(243,220,140,.22),rgba(72,107,156,.18))}
.wa-icon{flex:0 0 52px;height:52px;border-radius:50%;background:linear-gradient(180deg,#fbe9b8,#d9a441);display:grid;place-items:center;box-shadow:0 0 18px rgba(243,220,140,.35)}
.wa-text{flex:1;min-width:0;line-height:1.35}.wa-text strong{display:block;font-size:1.05rem}.wa-text span{font-size:.88rem;opacity:.85}
.wa-knopf{flex:0 0 auto;background:linear-gradient(180deg,#fbe9b8,#d9a441);color:#2a1a04;font-weight:800;border-radius:999px;padding:.55rem 1.1rem;font-size:.9rem;white-space:nowrap}
@media (max-width:560px){.wa-leiste{flex-wrap:wrap;gap:.7rem}.wa-icon{flex-basis:44px;height:44px}.wa-text{flex-basis:calc(100% - 60px)}.wa-knopf{flex-basis:100%;text-align:center}}
</style>
  <span class="wa-icon" aria-hidden="true"><svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="#2a1a04" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><rect x="6.5" y="2.5" width="11" height="19" rx="2.5"/><path d="M10.5 18.5h3"/><path d="M12 7.2l.9 1.9 2 .3-1.5 1.4.4 2-1.8-1-1.8 1 .4-2-1.5-1.4 2-.3z" fill="#2a1a04" stroke="none"/></svg></span>
  <span class="wa-text"><strong>Folge der Fanwelt auf WhatsApp</strong><span>Alle Helene-News direkt aufs Handy – kostenlos, ohne Anmeldung, deine Nummer sieht niemand.</span></span>
  <span class="wa-knopf">Kanal folgen</span>`;

const user = await getUser().catch(() => null);
const platzieren = () => {
  const ak = document.getElementById('aktuell');
  const nach = (ak && !ak.hidden && ak.isConnected ? ak : null) || document.querySelector(user ? '#mitglieder > .hero' : '#gast > .hero');
  if (nach) nach.after(leiste); else document.querySelector('main')?.prepend(leiste);
};
platzieren(); setTimeout(platzieren, 1800); setTimeout(platzieren, 3800);
