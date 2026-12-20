// 💬 WhatsApp-Kanal auf der Startseite – schmale, gut sichtbare Leiste für Gäste und Mitglieder.
import { getUser } from './app.js';

const KANAL = 'https://whatsapp.com/channel/0029Vb9lHWdBA1evwLpd3T1k';
const leiste = document.createElement('a');
leiste.className = 'wa-leiste';
leiste.href = KANAL; leiste.target = '_blank'; leiste.rel = 'noopener';
leiste.innerHTML = `<style>
.wa-leiste{display:flex;align-items:center;gap:1rem;margin:1.2rem 0;padding:.9rem 1.2rem;border-radius:18px;text-decoration:none;color:#fff!important;
  background:linear-gradient(90deg,rgba(37,211,102,.16),rgba(37,211,102,.05));border:1px solid rgba(37,211,102,.45);transition:background .2s}
.wa-leiste:hover,.wa-leiste:focus-visible{background:linear-gradient(90deg,rgba(37,211,102,.26),rgba(37,211,102,.08))}
.wa-icon{flex:0 0 52px;height:52px;border-radius:50%;background:#25d366;display:grid;place-items:center;box-shadow:0 0 18px rgba(37,211,102,.45)}
.wa-text{flex:1;min-width:0;line-height:1.35}.wa-text strong{display:block;font-size:1.05rem}.wa-text span{font-size:.88rem;opacity:.85}
.wa-knopf{flex:0 0 auto;background:#25d366;color:#08341a;font-weight:800;border-radius:999px;padding:.55rem 1.1rem;font-size:.9rem;white-space:nowrap}
@media (max-width:560px){.wa-leiste{flex-wrap:wrap;gap:.7rem}.wa-icon{flex-basis:44px;height:44px}.wa-text{flex-basis:calc(100% - 60px)}.wa-knopf{flex-basis:100%;text-align:center}}
</style>
  <span class="wa-icon" aria-hidden="true"><svg width="28" height="28" viewBox="0 0 24 24"><path fill="#fff" d="M12 2.5c-5.2 0-9.5 4-9.5 9 0 1.7.5 3.3 1.4 4.7L3 21l5-1.3c1.2.6 2.6.9 4 .9 5.2 0 9.5-4 9.5-9s-4.3-9.1-9.5-9.1Z"/><path fill="#25d366" d="M8.6 7.6c.2-.4.4-.4.7-.4h.5c.2 0 .4 0 .6.4l.8 1.9c.1.2 0 .4-.1.6l-.5.6c-.1.1-.2.3 0 .5.6 1 1.4 1.8 2.5 2.4.2.1.4.1.5-.1l.7-.8c.2-.2.3-.2.6-.1l1.8.9c.3.1.4.3.4.5 0 .6-.3 1.4-1 1.7-.6.3-1.4.4-2.3.1-1-.3-2.6-1-3.9-2.4-1.3-1.3-2-2.8-2.2-3.6-.2-.9 0-1.7.4-2.2Z"/></svg></span>
  <span class="wa-text"><strong>Folge der Fanwelt auf WhatsApp</strong><span>Alle Helene-News direkt aufs Handy – kostenlos, ohne Anmeldung, deine Nummer sieht niemand.</span></span>
  <span class="wa-knopf">Kanal folgen</span>`;

const user = await getUser().catch(() => null);
const platzieren = () => {
  const nach = [...document.querySelectorAll('.hb, #pb-banner, #show-banner')].filter(e => e.isConnected && e.childElementCount).pop()
    || document.querySelector(user ? '#mitglieder > .hero' : '#gast > .hero');
  if (nach) nach.after(leiste); else document.querySelector('main')?.prepend(leiste);
};
platzieren(); setTimeout(platzieren, 1800); setTimeout(platzieren, 3800);
