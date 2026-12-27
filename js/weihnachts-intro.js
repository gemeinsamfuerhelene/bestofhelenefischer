// Vorschaltseite zur Fanwelt-Weihnacht – im Stil des Weihnachts-Fanpasses:
// Champagner-Gold mit Lichterglanz, goldene Großbuchstaben, ein roter Schwung –
// und in der Mitte das Fenster zum Baum, an dem für jede Kugel ein Licht brennt.
// Erscheint einmal pro Besuch und Phase auf der Startseite:
//  - Kugeln gestalten (bis 23.12.): Countdown zur Enthüllung + Live-Zähler
//  - Heiligabend vor 18 Uhr: „Heute Abend gehen die Lichter an“
//  - ab der Enthüllung bis Silvester: „Der Baum ist enthüllt!“
// Zum Testen: index.html?weihnachten=vorschau
import { supabase, esc } from './app.js';
import { SITE_NAME } from './config.js';
import { silhouetteHtml, silhouetteAktualisieren } from './weihnachts-silhouette.js';

export async function zeigeWeihnachtsIntro(user, { phase: wunschPhase = null } = {}) {
  if (document.querySelector('.intro')) return false;
  const vorschau = new URLSearchParams(location.search).get('weihnachten') === 'vorschau';
  const { data: st } = await supabase.rpc('weihnachts_status', {});
  if (!st) return false;
  const versatz = new Date(st.jetzt).getTime() - Date.now(), jetzt = () => Date.now() + versatz;
  const t = k => new Date(st[k]).getTime();
  let phase = jetzt() < t('start') ? 'vorher' : jetzt() < t('einsendeschluss') ? 'gestalten' : jetzt() < t('enthuellung') ? 'warten' : jetzt() < t('archiv_ab') ? 'baum' : 'archiv';
  if ((phase === 'vorher' || phase === 'archiv') && !vorschau) return false;
  // Ab 27.12. 0:00 gehört die Vorseite dem Silvester-Countdown – der Baum-Intro kommt dann nie mehr als Ersatz
  if (!vorschau && jetzt() >= new Date('2026-12-27T00:00:00+01:00').getTime()) return false;
  // Vorschau: …&phase=warten / baum zeigt eine bestimmte Phase (z. B. wie es ab Heiligabend aussieht)
  if (vorschau && ['gestalten', 'warten', 'baum'].includes(wunschPhase)) phase = wunschPhase;

  const key = `weihnachts-intro-${st.jahr}-${phase}`;
  try { if (!vorschau && sessionStorage.getItem(key)) return false; } catch {}

  let meine = false;
  if (user) {
    const { data } = await supabase.from('weihnachtskugeln').select('id').eq('jahr', st.jahr).eq('user_id', user.id).maybeSingle();
    meine = !!data;
  }
  if (document.querySelector('.intro')) return false;        // inzwischen hat sich etwas anderes geöffnet

  let n = Number(st.anzahl || 0);
  const zahl = x => Number(x).toLocaleString('de-DE');
  const kugelText = x => phase === 'baum' ? `${zahl(x)} ${x === 1 ? 'Kugel leuchtet' : 'Kugeln leuchten'} am Baum`
    : `${zahl(x)} ${x === 1 ? 'Kugel hängt' : 'Kugeln hängen'} schon am Baum`;
  const uhr = new Intl.DateTimeFormat('de-DE', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Berlin' }).format(new Date(st.enthuellung)).replace(/:00$/, '');
  const schluss = new Intl.DateTimeFormat('de-DE', { day: 'numeric', month: 'long', timeZone: 'Europe/Berlin' }).format(new Date(t('einsendeschluss') - 1));

  const inhalt = {
    gestalten: {
      zeile: 'Schmück ihn mit uns',
      text: meine
        ? `Deine Kugel hängt schon am Baum – danke! 🤍 Am Heiligabend um ${uhr} Uhr gehen die Lichter an, dann siehst du alle Kugeln und Weihnachtsbotschaften der Fanwelt.`
        : `Gestalte deine eigene Weihnachtskugel mit Noten, Herzen, Schneeflocken & Co. und schreib deine Weihnachtsbotschaft. Am Heiligabend hängen alle Kugeln gemeinsam an unserem Baum.`,
      knopf: !user ? ['Kostenlos Mitglied werden & mitmachen', 'login.html#registrieren'] : meine ? ['🎄 Zum Weihnachtszimmer', 'weihnachten.html'] : ['🎄 Jetzt Kugel gestalten', 'weihnachten.html'],
      cd: 'Enthüllung in', ziel: t('enthuellung'),
      hinweis: !user ? 'Die Fanwelt-Weihnacht ist exklusiv für Mitglieder – die Anmeldung ist kostenlos.' : meine ? '' : `Kugeln gestalten bis zum ${schluss}.`,
    },
    warten: {
      zeile: 'Heute Abend ist es so weit',
      text: `Die Kugeln hängen, der Baum ist geschmückt – um ${uhr} Uhr gehen die Lichter an und wir enthüllen unseren gemeinsamen Weihnachtsbaum. ✨`,
      knopf: ['🎄 Zum Weihnachtszimmer', 'weihnachten.html'], cd: 'Die Lichter gehen an in', ziel: t('enthuellung'),
      hinweis: !user ? 'Den Baum sehen alle Mitglieder der Fanwelt – die Anmeldung ist kostenlos.' : '',
    },
    baum: {
      zeile: 'Er ist enthüllt',
      text: `${zahl(n)} Kugeln, ${zahl(n)} Weihnachtsbotschaften – unser gemeinsamer Baum leuchtet! Entdecke alle Kugeln, finde deine eigene und schau dich im Weihnachtszimmer um – auf Wunsch mit Helenes Weihnachtsalbum im Ohr. 🎶`,
      knopf: user ? ['✨ Zum Weihnachtsbaum', 'weihnachten.html'] : ['Kostenlos Mitglied werden', 'login.html#registrieren'], cd: '', ziel: 0,
      hinweis: !user ? 'Den Baum sehen alle Mitglieder der Fanwelt – die Anmeldung ist kostenlos.' : '',
    },
  }[phase === 'vorher' || phase === 'archiv' ? 'gestalten' : phase];

  const el = document.createElement('div');
  el.className = 'intro wi-intro' + (phase === 'baum' ? ' wi-enthuellt' : '');
  el.setAttribute('role', 'dialog');
  el.setAttribute('aria-modal', 'true');
  el.setAttribute('aria-label', `Fanwelt-Weihnacht ${st.jahr}`);
  el.innerHTML = `
    <div class="wi-glanz" aria-hidden="true">${Array.from({ length: 26 }, (_, i) => `<span style="--x:${(i * 37) % 100}%;--y:${(i * 53) % 100}%;--g:${18 + (i * 29) % 70}px;--d:${(i % 7) * .7}s"></span>`).join('')}</div>
    <div class="intro-inner wi-inner">
      <div class="wi-fenster">
        <div class="wi-fenster-innen">
          ${silhouetteHtml(n, { klasse: 'wi-baum' })}
          <p class="wi-live" aria-live="polite"><span class="wi-punkt" aria-hidden="true"></span> <span class="wi-live-text">${esc(kugelText(n))}</span></p>
        </div>
      </div>
      <div class="intro-text wi-text">
        <p class="wi-oben">Fanwelt-Weihnacht ${st.jahr}</p>
        <h1 class="wi-titel">Unser Weihnachtsbaum</h1>
        <p class="wi-zeile">${esc(inhalt.zeile)}</p>
        <p class="wi-unten">${esc(inhalt.text)}</p>
        ${inhalt.ziel ? `<p class="wi-cd-titel">${esc(inhalt.cd)}</p>
        <div class="wi-countdown" aria-hidden="true">${['Tage', 'Std.', 'Min.', 'Sek.'].map(l => `<div><span class="zahl">00</span><span class="label">${l}</span></div>`).join('')}</div>
        <p class="intro-sr" aria-live="polite"></p>` : ''}
        <div class="wi-knoepfe">
          <a class="btn wi-los" href="${inhalt.knopf[1]}">${esc(inhalt.knopf[0])}</a>
          <button class="btn wi-spaeter" type="button">Weiter zur ${esc(SITE_NAME)}</button>
        </div>
        ${inhalt.hinweis ? `<p class="wi-hinweis">${esc(inhalt.hinweis)}${!user ? ' <a href="login.html">Schon Mitglied? Anmelden</a>' : ''}</p>` : ''}
      </div>
    </div>`;
  document.body.prepend(el);
  document.documentElement.classList.add('intro-offen');

  // Countdown
  const zahlen = el.querySelectorAll('.wi-countdown .zahl');
  let timer, live;
  const tick = () => {
    const rest = Math.max(0, inhalt.ziel - jetzt()), s = Math.floor(rest / 1000);
    const w = [Math.floor(s / 86400), Math.floor(s / 3600) % 24, Math.floor(s / 60) % 60, s % 60];
    w.forEach((x, i) => { zahlen[i].textContent = String(x).padStart(2, '0'); });
    el.querySelector('.intro-sr').textContent = `Noch ${w[0]} Tage, ${w[1]} Stunden und ${w[2]} Minuten`;
    if (rest === 0) { clearInterval(timer); setTimeout(() => { aufraeumen(); el.remove(); zeigeWeihnachtsIntro(user); }, 1500); }
  };
  if (zahlen.length) { tick(); timer = setInterval(tick, 1000); }

  // Live-Zähler: neue Kugeln = neue Lichter
  if (phase === 'gestalten' || phase === 'warten') live = setInterval(async () => {
    const { data } = await supabase.rpc('weihnachts_status', { p_jahr: st.jahr });
    const neu = Number(data?.anzahl ?? n);
    if (neu === n) return;
    n = neu;
    silhouetteAktualisieren(el.querySelector('.wi-baum'), n);
    const lt = el.querySelector('.wi-live');
    lt.querySelector('.wi-live-text').textContent = kugelText(n);
    lt.classList.remove('wi-hupf'); void lt.offsetWidth; lt.classList.add('wi-hupf');
  }, 20000);

  const merken = () => { try { sessionStorage.setItem(key, '1'); } catch {} };
  const aufraeumen = () => { clearInterval(timer); clearInterval(live); document.removeEventListener('keydown', taste); document.documentElement.classList.remove('intro-offen'); };
  const schliessen = () => { merken(); aufraeumen(); el.classList.add('weg'); setTimeout(() => el.remove(), 500); };
  const taste = e => { if (e.key === 'Escape') schliessen(); };
  el.querySelector('.wi-los').addEventListener('click', merken);
  el.querySelector('.wi-spaeter').addEventListener('click', schliessen);
  document.addEventListener('keydown', taste);
  el.querySelector('.wi-los').focus({ preventScroll: true });
  return true;
}
