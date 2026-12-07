// Cloudflare Turnstile – „Bist du ein Mensch?“ für Anmeldung & Registrierung.
// Ohne TURNSTILE_SITE_KEY in config.js passiert hier nichts.
import { TURNSTILE_SITE_KEY } from './config.js';

let laden;
function skript() {
  return laden ??= new Promise((ok, fehler) => {
    const s = document.createElement('script');
    s.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
    s.async = true;
    s.onload = () => ok(window.turnstile);
    s.onerror = fehler;
    document.head.append(s);
  });
}

/** Baut das Captcha in `ziel` ein. Gibt { aktiv, token(), reset() } zurück. */
export function captcha(ziel) {
  if (!TURNSTILE_SITE_KEY || !ziel) return { aktiv: false, token: () => undefined, reset() {} };
  let id = null, wert = null;
  skript().then(ts => {
    id = ts.render(ziel, {
      sitekey: TURNSTILE_SITE_KEY,
      theme: 'dark',
      language: 'de',
      size: 'flexible',
      callback: t => { wert = t; },
      'expired-callback': () => { wert = null; },
      'error-callback': () => { wert = null; },
    });
  }).catch(() => {
    ziel.innerHTML = '<p class="meta">Die Sicherheitsprüfung konnte nicht geladen werden. Bitte lade die Seite neu oder schalte einen Werbeblocker kurz aus.</p>';
  });
  return {
    aktiv: true,
    token: () => wert,
    reset() { wert = null; if (id !== null) try { window.turnstile.reset(id); } catch {} },
  };
}
