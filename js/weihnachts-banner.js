// Großer Weihnachts-Banner ganz oben auf der Startseite – für Gäste und Mitglieder.
import { supabase, configured, getUser, getProfile } from './app.js';
import { silhouetteHtml, silhouetteAktualisieren } from './weihnachts-silhouette.js';

const ziel = document.getElementById('weihnachts-banner');
if (ziel && configured) start();

async function start() {
  const [{ data: st }, user] = await Promise.all([supabase.rpc('weihnachts_status', {}), getUser().catch(() => null)]);
  if (!st) return;
  const profil = user ? await getProfile().catch(() => null) : null;
  const istAdmin = !!profil?.is_admin;
  const versatz = new Date(st.jetzt).getTime() - Date.now(), jetzt = () => Date.now() + versatz;
  const t = k => new Date(st[k]).getTime();
  const phase = jetzt() < t('start') ? 'vorher' : jetzt() < t('einsendeschluss') ? 'gestalten' : jetzt() < t('enthuellung') ? 'warten' : jetzt() < t('archiv_ab') ? 'baum' : 'archiv';
  if (phase === 'archiv' || (phase === 'vorher' && !istAdmin)) return;   // vor dem Start nur fürs Team sichtbar

  const n = Number(st.anzahl || 0), zahl = x => Number(x).toLocaleString('de-DE');
  const uhr = new Intl.DateTimeFormat('de-DE', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Berlin' }).format(new Date(st.enthuellung));
  const text = {
    vorher: ['Bald geht es los!', 'Gestalte deine eigene Weihnachtskugel – am Heiligabend schmücken alle Kugeln der Fanwelt gemeinsam unseren Baum.'],
    gestalten: ['Gestalte deine Weihnachtskugel!', `Wähle Farben, setz Noten, Herzen & Schneeflocken frei auf deine Kugel und schreib deine Weihnachtsbotschaft – am 24. Dezember um ${uhr} Uhr gehen die Lichter an unserem gemeinsamen Baum an.`],
    warten: ['Heute gehen die Lichter an!', `Alle Kugeln hängen bereit – um ${uhr} Uhr wird unser Weihnachtsbaum enthüllt. Bist du dabei?`],
    baum: ['Unser Weihnachtsbaum leuchtet! ✨', 'Alle Kugeln der Fanwelt hängen am Baum – entdecke die Weihnachtsbotschaften und finde deine Kugel.'],
  }[phase];
  const knopf = !user
    ? `<a class="btn wb-banner-los" href="login.html#registrieren">🎄 Kostenlos Mitglied werden & mitmachen</a><a class="btn btn-ghost" href="weihnachten.html">Mehr erfahren</a>`
    : `<a class="btn wb-banner-los" href="weihnachten.html">${phase === 'baum' ? '✨ Zum Weihnachtsbaum' : phase === 'warten' ? '🎄 Zur Weihnachtsseite' : '🎄 Jetzt Kugel gestalten'}</a>`;
  const countdownZiel = phase === 'baum' ? 0 : t('enthuellung');

  ziel.innerHTML = `<section class="xb" aria-labelledby="xb-titel">
      <div class="xb-schnee" aria-hidden="true">${Array.from({ length: 28 }, (_, i) => `<i style="left:${(i * 37) % 100}%;animation-delay:${-(i * 1.7) % 12}s;animation-duration:${9 + (i % 5) * 2}s"></i>`).join('')}</div>
      <div class="xb-baum">${silhouetteHtml(n, { klasse: 'xb-silhouette' })}</div>
      <div class="xb-text">
        <p class="xb-eyebrow">✦ Fanwelt-Weihnacht ${st.jahr} ✦${phase === 'vorher' ? ' · <span class="xb-team">Vorschau nur fürs Team</span>' : ''}</p>
        <h2 id="xb-titel">${text[0]}</h2>
        <p class="xb-lead">${text[1]}</p>
        ${countdownZiel ? `<div class="xb-cd" role="timer">${['Tage', 'Std.', 'Min.', 'Sek.'].map(e => `<div><span>–</span><small>${e}</small></div>`).join('')}</div>` : ''}
        <p class="xb-zaehler">✨ <strong class="xb-z">${zahl(n)}</strong> <span class="xb-z-wort">${n === 1 ? 'Kugel' : 'Kugeln'}</span> ${phase === 'baum' ? 'schmücken unseren Baum' : 'schon gestaltet – jeder Lichtpunkt im Baum ist eine davon'}</p>
        <div class="xb-knoepfe">${knopf}</div>
        ${!user ? '<p class="xb-nur">🔑 Exklusiv für Mitglieder der Fanwelt</p>' : ''}
      </div>
    </section>`;

  if (countdownZiel) {
    const felder = ziel.querySelectorAll('.xb-cd span');
    const tick = () => {
      let r = Math.max(0, countdownZiel - jetzt());
      const w = [864e5, 36e5, 6e4, 1e3].map(e => { const v = Math.floor(r / e); r -= v * e; return v; });
      felder.forEach((f, i) => { f.textContent = String(w[i]).padStart(i ? 2 : 1, '0'); });
    };
    tick(); setInterval(tick, 1000);
  }
  // Live: neue Kugeln leuchten im Baum auf
  setInterval(async () => {
    if (document.hidden) return;
    const { data } = await supabase.rpc('weihnachts_status', {});
    if (!data) return;
    const m = Number(data.anzahl || 0);
    silhouetteAktualisieren(ziel.querySelector('.ws-baum'), m);
    ziel.querySelector('.xb-z').textContent = zahl(m);
    ziel.querySelector('.xb-z-wort').textContent = m === 1 ? 'Kugel' : 'Kugeln';
  }, 30000);
}
