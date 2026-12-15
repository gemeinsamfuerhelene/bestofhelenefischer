// 📺 „Die Helene Fischer-Show“ (ZDF, 25.12.2026, 20:15 Uhr) – Countdown-Kachel auf der Startseite.
// Pressematerial: honorarfrei nur für diese Sendung, Quelle ZDF/Sandra Ludewig bzw. ZDF.
import { getUser } from './app.js';

const START = new Date('2026-12-25T20:15:00+01:00').getTime();
const ENDE = new Date('2026-12-25T23:30:00+01:00').getTime();
const ziel = document.getElementById('show-banner');
const vorschau = new URLSearchParams(location.search).get('show');   // ?show=heute / ?show=live zum Testen
const jetzt = () => vorschau === 'live' ? START + 60e3 : vorschau === 'heute' ? START - 3 * 36e5 : Date.now();

if (ziel && jetzt() < ENDE) start();

async function start() {
  const user = await getUser().catch(() => null);
  // Erst die Begrüßung, dann die Show: Kachel unter den Willkommens-Bereich verschieben
  const hero = document.querySelector(user ? '#mitglieder > .hero' : '#gast > .hero');
  if (hero) hero.after(ziel);
  const live = jetzt() >= START;
  const tag = d => new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Berlin' }).format(d);
  const heute = tag(new Date(jetzt())) === tag(new Date(START));
  const titel = live ? 'Läuft jetzt im ZDF! 📺' : heute ? 'Heute Abend um 20:15 Uhr! ✨' : 'Am 1. Weihnachtstag im ZDF';
  const text = live
    ? 'Die Helene Fischer-Show läuft – im ZDF und im ZDF-Stream. Schaut mit uns gemeinsam und schreibt eure Lieblingsmomente in den Fan-Chat!'
    : 'Freitag, 25. Dezember, 20:15 Uhr – ein großer Weihnachtsabend mit Gästen, Duetten und ganz viel Gänsehaut. Auch im ZDF-Stream.';
  const chat = user ? 'chat.html' : 'login.html#registrieren';

  ziel.innerHTML = `<section class="zs" aria-labelledby="zs-titel">
    <figure class="zs-bild">
      <img src="img/news-zdf-show.jpg" alt="Helene Fischer auf der Bühne der Helene Fischer-Show, umgeben von Tänzerinnen und riesigen Blüten" loading="lazy">
      <button type="button" class="zs-play" aria-label="Trailer abspielen"><span aria-hidden="true">▶</span> Trailer</button>
    </figure>
    <div class="zs-text">
      <p class="zs-oben">📺 Die Helene Fischer-Show</p>
      <h2 id="zs-titel">${titel}</h2>
      <p>${text}</p>
      ${live ? '' : `<div class="zs-cd" role="timer" aria-label="Countdown bis zur Show">${['Tage', 'Std.', 'Min.', 'Sek.'].map(e => `<div><span>–</span><small>${e}</small></div>`).join('')}</div>`}
      <div class="zs-knoepfe">
        <button type="button" class="btn zs-trailer">🎬 Trailer ansehen</button>
        <a class="btn btn-ghost" href="${chat}">${live ? '💬 Mitschauen im Fan-Chat' : '💬 Zum Fan-Chat'}</a>
      </div>
      <p class="news-quelle">Foto: ZDF/Sandra Ludewig · Trailer: ZDF</p>
    </div>
  </section>`;

  if (!live) {
    const felder = ziel.querySelectorAll('.zs-cd span');
    const tick = () => {
      let r = Math.max(0, START - jetzt());
      if (r === 0 && !ziel.dataset.neu) { ziel.dataset.neu = '1'; setTimeout(() => location.reload(), 1500); }
      [864e5, 36e5, 6e4, 1e3].forEach((e, i) => { const v = Math.floor(r / e); r -= v * e; felder[i].textContent = String(v).padStart(i ? 2 : 1, '0'); });
    };
    tick(); setInterval(tick, 1000);
  }

  const trailer = () => {
    const d = document.createElement('div');
    d.className = 'zs-modal'; d.setAttribute('role', 'dialog'); d.setAttribute('aria-modal', 'true'); d.setAttribute('aria-label', 'Trailer zur Helene Fischer-Show');
    d.innerHTML = `<div class="zs-modal-box"><button type="button" class="zs-zu" aria-label="Schließen">×</button>
      <video src="video/helene-fischer-show-trailer.mp4" poster="img/zdf-show-trailer-poster.jpg" controls autoplay playsinline></video>
      <p class="news-quelle">Trailer: ZDF · Die Helene Fischer-Show, 25.12., 20:15 Uhr im ZDF</p></div>`;
    document.body.append(d);
    const zu = () => { d.remove(); document.removeEventListener('keydown', taste); };
    const taste = e => { if (e.key === 'Escape') zu(); };
    d.addEventListener('click', e => { if (e.target === d || e.target.closest('.zs-zu')) zu(); });
    document.addEventListener('keydown', taste);
    d.querySelector('.zs-zu').focus();
  };
  ziel.querySelector('.zs-trailer').addEventListener('click', trailer);
  ziel.querySelector('.zs-play').addEventListener('click', trailer);
}
