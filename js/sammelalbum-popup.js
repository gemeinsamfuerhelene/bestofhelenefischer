// Freischalt-Pop-up für das Sammelalbum.
// Fragt bei jedem Seitenaufruf die Datenbank: Die prüft alle Bedingungen selbst,
// zählt den heutigen Besuch und meldet nur Karten, die noch nie gezeigt wurden.
// Nach Aktionen (Top-Liste gespeichert, Stimme abgegeben …) feuern die Seiten
// das Ereignis „fanwelt:aktion“ – dann wird sofort erneut geprüft.
import { supabase, esc } from './app.js';
import { karteHtml } from './sammelkarte.js';

let warteschlange = [], offen = false, name = '', letztePruefung = 0, laeuft = false;
const ruhig = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

async function pruefen() {
  if (laeuft) return;
  laeuft = true;
  letztePruefung = Date.now();
  try {
    const { data, error } = await supabase.rpc('sammelalbum_pruefen');
    if (error || !data) return;
    name = data.name || '';
    const bekannt = new Set(warteschlange.flat().map(k => k.id));
    const neu = (data.neu || []).filter(k => !bekannt.has(k.id));
    if (!neu.length) return;
    // Rückwirkend erhaltene Karten kommen gesammelt in EINEM Willkommens-Fenster,
    // neue Karten einzeln nacheinander.
    const alt = neu.filter(k => k.rueckwirkend), frisch = neu.filter(k => !k.rueckwirkend);
    if (alt.length) warteschlange.push(alt);
    frisch.forEach(k => warteschlange.push([k]));
    if (!offen) zeigen();
  } catch { /* Sammelalbum darf die Seite nie stören */ } finally { laeuft = false; }
}

function funkeln() {
  if (ruhig()) return '';
  let h = '';
  for (let i = 0; i < 26; i++) {
    const x = Math.random() * 100, y = Math.random() * 100, d = (Math.random() * 2.4).toFixed(2), g = (2 + Math.random() * 5).toFixed(1);
    h += `<i class="sp-funke" style="left:${x}%;top:${y}%;animation-delay:${d}s;--g:${g}px"></i>`;
  }
  for (let i = 0; i < 18; i++) {
    const x = Math.random() * 100, d = (Math.random() * 3).toFixed(2), t = (3 + Math.random() * 3).toFixed(2);
    h += `<i class="sp-partikel" style="left:${x}%;animation-delay:${d}s;animation-duration:${t}s"></i>`;
  }
  return `<div class="sp-funkeln" aria-hidden="true">${h}</div>`;
}

function zeigen() {
  const gruppe = warteschlange.shift();
  if (!gruppe) { offen = false; return; }
  offen = true;
  const vorher = document.activeElement;
  const anrede = name ? `, ${esc(name)}` : '';
  const sammel = gruppe.length > 1 || gruppe[0].rueckwirkend;
  const punkte = gruppe.reduce((s, k) => s + (Number(k.punkte) || 0), 0);
  const rest = warteschlange.length;

  const inhalt = sammel
    ? `<p class="sp-eyebrow">✦ WIR SAMMELN ✦</p>
       <h2 id="sp-titel">Willkommen im Sammelalbum${anrede}!</h2>
       <p class="sp-text">Für alles, was du in der Fanwelt schon erlebt hast, bekommst du ${gruppe.length === 1 ? 'deine erste Karte' : `<strong>${gruppe.length} Sammelkarten</strong>`} geschenkt:</p>
       <div class="sp-faecher">${gruppe.slice(0, 5).map((k, i) => `<div class="sp-faecher-karte" style="--i:${i - Math.min(gruppe.length, 5) / 2 + .5}">${karteHtml(k)}</div>`).join('')}</div>
       ${gruppe.length > 5 ? `<p class="sp-text sp-klein">… und ${gruppe.length - 5} weitere</p>` : ''}
       <p class="sp-punkte">+${punkte} Punkte</p>`
    : `<p class="sp-eyebrow">✦ Neue Sammelkarte ✦</p>
       <h2 id="sp-titel">Glückwunsch${anrede}!</h2>
       <div class="sp-karte">${karteHtml(gruppe[0], { gross: true })}</div>
       ${gruppe[0].kategorie ? `<p class="sp-text sp-klein">${esc(gruppe[0].icon || '')} ${esc(gruppe[0].kategorie)}</p>` : ''}
       <p class="sp-punkte">+${Number(gruppe[0].punkte) || 0} Punkte</p>`;

  const el = document.createElement('div');
  el.className = 'sp-hintergrund' + (ruhig() ? ' sp-ruhig' : '');
  el.innerHTML = `<div class="sp-fenster" role="dialog" aria-modal="true" aria-labelledby="sp-titel">
      ${funkeln()}
      <button class="sp-zu" type="button" aria-label="Schließen">×</button>
      <div class="sp-inhalt">${inhalt}
        <div class="sp-knoepfe">
          <a class="btn" href="sammelalbum.html">Zum Sammelalbum</a>
          <button class="btn btn-ghost" type="button" data-zu>${rest ? `Weiter (${rest})` : 'Schließen'}</button>
        </div>
      </div>
    </div>`;
  document.body.append(el);
  document.body.classList.add('sp-offen');
  requestAnimationFrame(() => el.classList.add('sp-sichtbar'));

  // Sofort als gesehen markieren: jede Animation erscheint nur EIN Mal
  supabase.rpc('sammelkarten_gesehen', { p_ids: gruppe.map(k => k.id) }).then(() => {}, () => {});

  const schliessen = () => {
    document.removeEventListener('keydown', taste);
    el.classList.remove('sp-sichtbar');
    setTimeout(() => {
      el.remove();
      document.body.classList.remove('sp-offen');
      if (warteschlange.length) zeigen(); else { offen = false; vorher?.focus?.(); }
    }, ruhig() ? 0 : 250);
  };
  const taste = e => {
    if (e.key === 'Escape') schliessen();
    if (e.key === 'Tab') {   // Fokus im Fenster halten
      const f = [...el.querySelectorAll('a,button')];
      if (e.shiftKey && document.activeElement === f[0]) { e.preventDefault(); f.at(-1).focus(); }
      else if (!e.shiftKey && document.activeElement === f.at(-1)) { e.preventDefault(); f[0].focus(); }
    }
  };
  document.addEventListener('keydown', taste);
  el.addEventListener('click', e => { if (e.target === el || e.target.closest('.sp-zu,[data-zu]')) schliessen(); });
  el.querySelector('[data-zu]').focus();
}

export function starten() {
  pruefen();
  let t;   // mehrere Aktionen kurz hintereinander (z. B. Top-Liste sortieren) = eine Prüfung
  window.addEventListener('fanwelt:aktion', () => { clearTimeout(t); t = setTimeout(pruefen, 1500); });
  // Wer die Seite lange offen hat (z. B. im Chat), wird beim Zurückkehren erneut geprüft
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && Date.now() - letztePruefung > 5 * 60 * 1000) pruefen();
  });
}
