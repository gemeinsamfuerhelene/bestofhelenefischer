// Countdown-Intro vor der Startseite (Einstellungen in js/config.js → INTRO)
import { INTRO, SITE_NAME, LINKS } from './config.js';

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export function zeigeIntro() {
  if (!INTRO?.aktiv) return;
  const param = new URLSearchParams(location.search).get('intro');   // ?intro=vorschau oder ?intro=freitag zum Testen
  const ziel = new Date(INTRO.countdownBis).getTime();
  const ende = new Date(INTRO.sichtbarBis).getTime();
  let jetzt = () => Date.now();
  if (param === 'freitag') jetzt = () => ziel + 1000;
  if (!param && Date.now() >= ende) return;

  const key = 'intro-gesehen-' + INTRO.countdownBis;
  try { if (!param && sessionStorage.getItem(key)) return; } catch {}

  const el = document.createElement('div');
  el.className = 'intro';
  el.setAttribute('role', 'dialog');
  el.setAttribute('aria-modal', 'true');
  el.setAttribute('aria-label', 'Countdown zum neuen Album');
  el.innerHTML = `
    <div class="intro-inner">
      <figure class="intro-bild">
        <span class="intro-cover"><img src="${esc(INTRO.bild)}" alt="Albumcover „${esc(INTRO.vorher.titel)}“"></span>
        <figcaption>${esc(INTRO.bildnachweis)}</figcaption>
      </figure>
      <div class="intro-text">
        <p class="intro-oben"></p>
        <h1 class="intro-titel"></h1>
        <p class="intro-unten"></p>
        <div class="intro-countdown" aria-hidden="true">
          ${['Tage', 'Stunden', 'Minuten', 'Sekunden'].map(l => `<div><span class="zahl">00</span><span class="label">${l}</span></div>`).join('')}
        </div>
        <p class="intro-sr" aria-live="polite"></p>
        ${LINKS ? `<p class="intro-links-titel"></p>
        <div class="intro-links">
          ${LINKS.streaming.map(l => `<a href="${esc(l.url)}" target="_blank" rel="noopener" data-stat="${esc(l.name)}">${esc(l.name)}</a>`).join('')}
          ${LINKS.shop ? `<a href="${esc(LINKS.shop.url)}" target="_blank" rel="noopener" data-stat="${esc(LINKS.shop.name)}">${esc(LINKS.shop.name)}</a>` : ''}
        </div>` : ''}
        <button class="btn intro-weiter" type="button">Weiter zur ${esc(SITE_NAME)}</button>
      </div>
    </div>`;
  document.body.prepend(el);
  document.documentElement.classList.add('intro-offen');

  const img = el.querySelector('img');
  img.addEventListener('error', () => el.querySelector('.intro-bild').remove());

  const zahlen = el.querySelectorAll('.zahl');
  const setText = t => {
    el.querySelector('.intro-oben').textContent = t.oben;
    el.querySelector('.intro-titel').textContent = t.titel;
    el.querySelector('.intro-unten').textContent = t.unten;
  };
  let zustand = '';
  function tick() {
    const rest = ziel - jetzt();
    if (rest <= 0) {
      if (zustand !== 'nachher') {
        zustand = 'nachher';
        setText(INTRO.nachher);
        el.classList.add('ist-da');
        el.querySelector('.intro-sr').textContent = INTRO.nachher.oben;
        const lt = el.querySelector('.intro-links-titel'); if (lt) lt.textContent = 'Jetzt anhören & bestellen';
      }
      return;
    }
    if (zustand !== 'vorher') {
      zustand = 'vorher'; setText(INTRO.vorher);
      const lt = el.querySelector('.intro-links-titel'); if (lt) lt.textContent = 'Vormerken & vorbestellen';
    }
    const s = Math.floor(rest / 1000);
    const werte = [Math.floor(s / 86400), Math.floor(s / 3600) % 24, Math.floor(s / 60) % 60, s % 60];
    werte.forEach((w, i) => { zahlen[i].textContent = String(w).padStart(2, '0'); });
    el.querySelector('.intro-sr').textContent = `Noch ${werte[0]} Tage, ${werte[1]} Stunden und ${werte[2]} Minuten`;
  }
  tick();
  const timer = setInterval(tick, 1000);

  const schliessen = () => {
    clearInterval(timer);
    try { sessionStorage.setItem(key, '1'); } catch {}
    el.classList.add('weg');
    document.documentElement.classList.remove('intro-offen');
    setTimeout(() => el.remove(), 500);
    document.removeEventListener('keydown', esc_);
  };
  const esc_ = e => { if (e.key === 'Escape') schliessen(); };
  el.querySelector('.intro-weiter').addEventListener('click', schliessen);
  document.addEventListener('keydown', esc_);
  el.querySelector('.intro-weiter').focus();
}
