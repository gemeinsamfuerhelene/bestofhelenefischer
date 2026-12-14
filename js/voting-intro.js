// Vorschaltseite fürs Fan-Voting – im gleichen Stil wie der „WIR“-Countdown.
// Erscheint auf der Startseite einmal pro Besuch:
//  - vor dem Start (höchstens 14 Tage vorher): Countdown bis zum Start
//  - während des Votings: Countdown bis zum Ende + „Jetzt abstimmen“
//  - nach dem Ende (3 Tage lang): „Das Ergebnis ist da!“
// Zum Testen: index.html?voting=vorschau
import { supabase, esc } from './app.js';
import { INTRO, SITE_NAME } from './config.js';

const TAG = 864e5;

export async function zeigeVotingIntro(user, { ohneErgebnis = false } = {}) {
  if (document.querySelector('.intro')) return false;                 // Album-Countdown hat Vorrang
  const vorschau = new URLSearchParams(location.search).get('voting') === 'vorschau';
  const { data } = await supabase.from('votings').select('*');
  if (!data?.length) return false;
  const jetzt = Date.now();
  const t = v => [new Date(v.start_am).getTime(), new Date(v.ende_am).getTime()];
  const v = data.find(x => t(x)[0] <= jetzt && jetzt < t(x)[1])
    || data.filter(x => t(x)[0] > jetzt && t(x)[0] - jetzt < 14 * TAG).sort((a, b) => t(a)[0] - t(b)[0])[0]
    || (ohneErgebnis ? null : data.filter(x => x.ergebnis_frei && t(x)[1] <= jetzt && jetzt - t(x)[1] < 3 * TAG).sort((a, b) => t(b)[1] - t(a)[1])[0]);
  if (!v) return false;
  const [start, ende] = t(v);
  const phase = jetzt < start ? 'vor' : jetzt < ende ? 'laeuft' : 'vorbei';

  const key = `voting-intro-${v.id}-${phase}`;
  try { if (!vorschau && sessionStorage.getItem(key)) return phase !== 'vorbei'; } catch {}   // laufendes Voting schon gesehen: trotzdem keine andere Vorseite

  const datum = ms => new Date(ms).toLocaleString('de-DE', { weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Berlin' }) + ' Uhr';
  const text = {
    vor:    { oben: 'Fan-Voting · Bald geht’s los', titel: 'Deine Top 3', unten: `Ab ${datum(start)} wählst du deine drei Lieblingssongs aus „${v.album}“.`, knopf: 'Mehr erfahren' },
    laeuft: { oben: 'Fan-Voting läuft', titel: 'Deine Top 3', unten: `Welche Songs aus „${v.album}“ berühren dich am meisten? Abstimmen bis ${datum(ende)}.`, knopf: user ? 'Jetzt abstimmen' : 'Zum Voting' },
    vorbei: user
      ? { oben: 'Das Ergebnis ist da!', titel: 'Top 20 der Fans', unten: `So habt ihr abgestimmt: die Lieblingssongs der Fans aus „${v.album}“ – als große Ergebnis-Show!`, knopf: '🎬 Zur Ergebnis-Show' }
      : { oben: 'Das Ergebnis ist da!', titel: 'Top 20 der Fans', unten: `Die Lieblingssongs der Fans aus „${v.album}“ stehen fest. Die Top 10 und die Ergebnis-Show gibt's exklusiv für Mitglieder – kostenlos registrieren!`, knopf: 'Ergebnis ansehen' },
  }[phase];
  const ziel = phase === 'vor' ? start : ende;

  const el = document.createElement('div');
  el.className = 'intro vt-intro-seite' + (phase === 'vorbei' ? ' ist-da' : '');
  el.setAttribute('role', 'dialog');
  el.setAttribute('aria-modal', 'true');
  el.setAttribute('aria-label', 'Fan-Voting');
  el.innerHTML = `
    <div class="intro-inner">
      ${INTRO?.bild ? `<figure class="intro-bild">
        <span class="intro-cover"><img src="${esc(INTRO.bild)}" alt="Albumcover „${esc(v.album)}“"></span>
        ${INTRO.bildnachweis ? `<figcaption>${esc(INTRO.bildnachweis)}</figcaption>` : ''}
      </figure>` : ''}
      <div class="intro-text">
        <p class="intro-oben">${esc(text.oben)}</p>
        <h1 class="intro-titel">${esc(text.titel)}</h1>
        <p class="intro-unten">${esc(text.unten)}</p>
        ${phase !== 'vorbei' ? `<p class="intro-links-titel">${phase === 'vor' ? 'Das Voting startet in' : 'Das Voting endet in'}</p>
        <div class="intro-countdown" aria-hidden="true">
          ${['Tage', 'Stunden', 'Minuten', 'Sekunden'].map(l => `<div><span class="zahl">00</span><span class="label">${l}</span></div>`).join('')}
        </div>
        <p class="intro-sr" aria-live="polite"></p>` : ''}
        ${phase === 'laeuft' ? `<ul class="vt-intro-regeln"><li><b>3</b> Punkte für Platz 1</li><li><b>2</b> für Platz 2</li><li><b>1</b> für Platz 3</li></ul>` : ''}
        <div class="vt-intro-knoepfe">
          <a class="btn intro-weiter vt-intro-los" href="voting.html">${esc(text.knopf)}</a>
          <button class="btn btn-ghost vt-intro-spaeter" type="button">Weiter zur ${esc(SITE_NAME)}</button>
        </div>
        ${phase === 'laeuft' && !user ? '<p class="vt-intro-hinweis">Abstimmen können alle registrierten Mitglieder – die Anmeldung ist kostenlos.</p>' : ''}
      </div>
    </div>`;
  document.body.prepend(el);
  document.documentElement.classList.add('intro-offen');
  el.querySelector('img')?.addEventListener('error', () => el.querySelector('.intro-bild')?.remove());

  const zahlen = el.querySelectorAll('.zahl');
  let timer, tick;
  if (zahlen.length) {
    tick = () => {
      const rest = Math.max(0, ziel - Date.now());
      const s = Math.floor(rest / 1000);
      const w = [Math.floor(s / 86400), Math.floor(s / 3600) % 24, Math.floor(s / 60) % 60, s % 60];
      w.forEach((x, i) => { zahlen[i].textContent = String(x).padStart(2, '0'); });
      el.querySelector('.intro-sr').textContent = `Noch ${w[0]} Tage, ${w[1]} Stunden und ${w[2]} Minuten`;
      if (rest === 0) {
        clearInterval(timer);
        if (phase === 'vor') {                       // Punkt 0 Uhr: direkt auf „Voting läuft“ umschalten
          document.removeEventListener('keydown', taste);
          setTimeout(() => { el.remove(); document.documentElement.classList.remove('intro-offen'); zeigeVotingIntro(user); }, 1200);
        }
      }
    };
  }

  const merken = () => { try { sessionStorage.setItem(key, '1'); } catch {} };
  const schliessen = () => {
    clearInterval(timer);
    merken();
    el.classList.add('weg');
    document.documentElement.classList.remove('intro-offen');
    setTimeout(() => el.remove(), 500);
    document.removeEventListener('keydown', taste);
  };
  const taste = e => { if (e.key === 'Escape') schliessen(); };
  el.querySelector('.vt-intro-los').addEventListener('click', merken);
  el.querySelector('.vt-intro-spaeter').addEventListener('click', schliessen);
  document.addEventListener('keydown', taste);
  el.querySelector('.vt-intro-los').focus();
  if (zahlen.length) { tick(); timer = setInterval(tick, 1000); }
  return true;
}
