// Freischalt-Pop-up für das Sammelalbum.
// Fragt bei jedem Seitenaufruf die Datenbank: Die prüft alle Bedingungen selbst,
// zählt den heutigen Besuch und meldet nur Karten, die noch nie gezeigt wurden.
// Nach Aktionen (Top-Liste gespeichert, Stimme abgegeben …) feuern die Seiten
// das Ereignis „fanwelt:aktion“ – dann wird sofort erneut geprüft.
import { supabase, esc, pktWort, aufBuehneWarten } from './app.js';
import { karteHtml, drehkarteHtml, sternenstaub, RUECKSEITE_BILD, jingle, tonAn, tonSetzen } from './sammelkarte.js';

let warteschlange = [], gezeigt = [], offen = false, name = '', letztePruefung = 0, laeuft = false;
const ruhig = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

async function pruefen() {
  if (laeuft) return;
  laeuft = true;
  letztePruefung = Date.now();
  try {
    const datei = location.pathname.split('/').pop() || 'index.html';
    const seite = datei === 'index.html' ? 'start' : datei.replace(/\.html$/, '');
    await supabase.rpc('einladung_tick').then(() => {}, () => {});   // update-87: Einladungen prüfen (vor den Karten)
    let { data, error } = await supabase.rpc('sammelalbum_pruefen', { p_seite: seite });
    if (error) ({ data, error } = await supabase.rpc('sammelalbum_pruefen'));   // ältere Datenbank ohne update-60
    if (error || !data) return;
    name = data.name || '';
    const bekannt = new Set(warteschlange.flatMap(g => g.karten).map(k => k.id).concat(gezeigt));
    const neu = (data.neu || []).filter(k => !bekannt.has(k.id));
    if (!neu.length) return;
    // Rückwirkend erhaltene Karten: EIN Willkommens-Fenster, direkt aufgedeckt.
    // Neue Karten: alle zusammen in EINEM Fenster – verdeckt, ein Tipp deckt alle auf.
    const alt = neu.filter(k => k.rueckwirkend), frisch = neu.filter(k => !k.rueckwirkend);
    if (alt.length) {
      // Wer schon Karten gesehen hat, ist kein Neuling mehr: dann „neue Karten nachgereicht“ statt „Willkommen“
      const { count } = await supabase.from('sammel_freischaltungen').select('id', { count: 'exact', head: true }).eq('gesehen', true);
      warteschlange.push({ typ: count ? 'nachtrag' : 'willkommen', karten: alt });
    }
    if (frisch.length) {
      const wartend = warteschlange.find(g => g.typ === 'neu');
      if (wartend) wartend.karten.push(...frisch); else warteschlange.push({ typ: 'neu', karten: frisch });
    }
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

// Bilder vorab laden, damit Rückseite und Motiv sofort komplett da sind (max. 2,5 Sekunden warten)
function vorladen(urls) {
  const eins = url => new Promise(ok => {
    const img = new Image();
    img.onload = img.onerror = () => (img.decode ? img.decode().catch(() => {}).then(ok) : ok());
    img.src = url;
  });
  return Promise.race([Promise.all(urls.filter(Boolean).map(eins)), new Promise(ok => setTimeout(ok, 2500))]);
}

async function zeigen() {
  const g = warteschlange.shift();
  if (!g) { offen = false; return; }
  offen = true;
  await aufBuehneWarten(false);   // erst nach Präsentation, Vorschaltseiten & Co.
  await vorladen([RUECKSEITE_BILD, ...g.karten.map(k => k.bild_url)]);
  const gruppe = g.karten;
  gezeigt.push(...gruppe.map(k => k.id));
  const vorher = document.activeElement;
  const anrede = name ? `, ${esc(name)}` : '';
  const punkte = gruppe.reduce((s, k) => s + (Number(k.punkte) || 0), 0);
  const viele = gruppe.length > 1;
  // Bei sehr vielen neuen Karten (z. B. beim Start) sofort aufgedeckt zeigen – kein Klick-Marathon
  const verdeckt = g.typ === 'neu' && gruppe.length <= 6 && !ruhig();
  const faecher = (dreh) => `<div class="sp-faecher">${gruppe.slice(0, 5).map((k, i) => `<div class="sp-faecher-karte" style="--i:${i - Math.min(gruppe.length, 5) / 2 + .5}">${dreh ? drehkarteHtml(k, { verdeckt: true }) : karteHtml(k)}</div>`).join('')}</div>
       ${gruppe.length > 5 ? `<p class="sp-text sp-klein">… und ${gruppe.length - 5} weitere</p>` : ''}`;

  let inhalt;
  if (g.typ === 'willkommen') {
    inhalt = `<p class="sp-eyebrow">✦ WIR SAMMELN ✦</p>
       <h2 id="sp-titel">Willkommen im Sammelalbum${anrede}!</h2>
       <p class="sp-text">Für alles, was du in der Fanwelt schon erlebt hast, bekommst du ${viele ? `<strong>${gruppe.length} Sammelkarten</strong>` : 'deine erste Karte'} geschenkt:</p>
       ${faecher(false)}<p class="sp-punkte">+${punkte} ${pktWort()}</p>`;
  } else if (g.typ === 'nachtrag') {
    inhalt = `<p class="sp-eyebrow">✦ Neu im Sammelalbum ✦</p>
       <h2 id="sp-titel">${viele ? 'Neue Karten' : 'Eine neue Karte'} für dich${anrede}!</h2>
       <p class="sp-text">Im Sammelalbum gibt es neue Karten – und für das, was du schon erlebt hast, bekommst du ${viele ? `<strong>${gruppe.length} davon</strong>` : 'diese hier'} direkt geschenkt:</p>
       ${faecher(false)}<p class="sp-punkte">+${punkte} ${pktWort()}</p>`;
  } else if (verdeckt) {
    inhalt = `<p class="sp-eyebrow">✦ ${viele ? `${gruppe.length} neue Sammelkarten` : 'Neue Sammelkarte'} ✦</p>
       <h2 id="sp-titel">${viele ? 'Überraschung' : 'Eine Überraschung'} für dich${anrede}!</h2>
       ${viele ? faecher(true) : `<div class="sp-karte">${drehkarteHtml(gruppe[0], { gross: true, verdeckt: true })}</div>`}
       <p class="sp-text sp-hinweis">${viele ? 'Tippe auf die Karten, um alle aufzudecken.' : 'Tippe auf die Karte, um sie aufzudecken.'}</p>
       <div class="sp-danach" hidden>
         ${!viele && gruppe[0].kategorie ? `<p class="sp-text sp-klein">${esc(gruppe[0].icon || '')} ${esc(gruppe[0].kategorie)}</p>` : ''}
         <p class="sp-punkte">+${punkte} ${pktWort()}</p>
       </div>`;
  } else {
    inhalt = `<p class="sp-eyebrow">✦ ${viele ? `${gruppe.length} neue Sammelkarten` : 'Neue Sammelkarte'} ✦</p>
       <h2 id="sp-titel">Glückwunsch${anrede}!</h2>
       ${viele ? faecher(false) : `<div class="sp-karte">${karteHtml(gruppe[0], { gross: true })}</div>
       ${gruppe[0].kategorie ? `<p class="sp-text sp-klein">${esc(gruppe[0].icon || '')} ${esc(gruppe[0].kategorie)}</p>` : ''}`}
       <p class="sp-punkte">+${punkte} ${pktWort()}</p>`;
  }

  const rest = () => warteschlange.length;
  const knoepfeFertig = () => `<a class="btn" href="sammelalbum.html">Zum Sammelalbum</a>
      <button class="btn btn-ghost" type="button" data-zu>${rest() ? 'Weiter' : 'Schließen'}</button>`;
  const knoepfeVerdeckt = `<button class="btn" type="button" data-aufdecken>${viele ? 'Alle aufdecken' : 'Aufdecken'}</button>
      <button class="btn btn-ghost" type="button" data-ueberspringen>Überspringen</button>`;

  const el = document.createElement('div');
  el.className = 'sp-hintergrund' + (ruhig() ? ' sp-ruhig' : '');
  el.innerHTML = `<div class="sp-fenster" role="dialog" aria-modal="true" aria-labelledby="sp-titel">
      ${funkeln()}
      <button class="sp-zu" type="button" aria-label="Schließen">×</button>
      ${verdeckt ? `<button class="sp-ton" type="button" data-ton aria-pressed="${tonAn()}" title="Ton an/aus">${tonAn() ? '🔊' : '🔇'}</button>` : ''}
      <div class="sp-inhalt">${inhalt}
        <div class="sp-knoepfe">${verdeckt ? knoepfeVerdeckt : knoepfeFertig()}</div>
      </div>
    </div>`;
  document.body.append(el);
  document.body.classList.add('sp-offen');
  requestAnimationFrame(() => el.classList.add('sp-sichtbar'));

  // Sofort als gesehen markieren: jede Animation erscheint nur EIN Mal
  supabase.rpc('sammelkarten_gesehen', { p_ids: gruppe.map(k => k.id) }).then(() => {}, () => {});

  let aufgedeckt = !verdeckt;
  const aufdecken = () => {
    if (aufgedeckt) return;
    aufgedeckt = true;
    jingle();
    el.querySelectorAll('.sk-dreh.ist-verdeckt').forEach((d, i) => {
      d.classList.remove('ist-verdeckt');
      setTimeout(() => sternenstaub(d, viele ? 18 : 40), 260);   // mitten in der Drehung
    });
    setTimeout(() => {
      const h = el.querySelector('#sp-titel');
      if (h) h.textContent = `Glückwunsch${name ? ', ' + name : ''}!`;
      el.querySelector('.sp-hinweis')?.remove();
      const d = el.querySelector('.sp-danach'); if (d) d.hidden = false;
      el.querySelector('.sp-knoepfe').innerHTML = knoepfeFertig();
      el.querySelector('[data-zu]')?.focus();
    }, 650);
  };

  const schliessen = (alles = false) => {
    document.removeEventListener('keydown', taste);
    if (alles) {   // „Überspringen“: alle wartenden Fenster gleich mit erledigen
      const ids = warteschlange.flatMap(x => x.karten).map(k => k.id);
      warteschlange = [];
      if (ids.length) supabase.rpc('sammelkarten_gesehen', { p_ids: ids }).then(() => {}, () => {});
    }
    el.classList.remove('sp-sichtbar');
    setTimeout(() => {
      el.remove();
      document.body.classList.remove('sp-offen');
      if (warteschlange.length) zeigen(); else { offen = false; vorher?.focus?.(); }
    }, ruhig() ? 0 : 250);
  };
  const taste = e => {
    if (e.key === 'Escape') schliessen();
    if (!aufgedeckt && (e.key === 'Enter' || e.key === ' ') && document.activeElement?.matches('[data-aufdecken]')) { e.preventDefault(); aufdecken(); }
    if (e.key === 'Tab') {   // Fokus im Fenster halten
      const f = [...el.querySelectorAll('a,button')];
      if (e.shiftKey && document.activeElement === f[0]) { e.preventDefault(); f.at(-1).focus(); }
      else if (!e.shiftKey && document.activeElement === f.at(-1)) { e.preventDefault(); f[0].focus(); }
    }
  };
  document.addEventListener('keydown', taste);
  el.addEventListener('click', e => {
    const ton = e.target.closest('[data-ton]');
    if (ton) { const an = !tonAn(); tonSetzen(an); ton.textContent = an ? '🔊' : '🔇'; ton.setAttribute('aria-pressed', an); return; }
    if (e.target.closest('[data-ueberspringen]')) return schliessen(true);
    if (e.target.closest('[data-aufdecken]') || e.target.closest('.sk-dreh')) return aufdecken();
    if (e.target === el || e.target.closest('.sp-zu,[data-zu]')) schliessen();
  });
  el.querySelector(verdeckt ? '[data-aufdecken]' : '[data-zu]')?.focus();
}

export function starten() {
  if (RUECKSEITE_BILD) vorladen([RUECKSEITE_BILD]);   // schon beim Seitenaufruf in den Speicher holen
  pruefen();
  let t;   // mehrere Aktionen kurz hintereinander (z. B. Top-Liste sortieren) = eine Prüfung
  window.addEventListener('fanwelt:aktion', () => { clearTimeout(t); t = setTimeout(pruefen, 1500); });
  // Wer die Seite lange offen hat (z. B. im Chat), wird beim Zurückkehren erneut geprüft
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && Date.now() - letztePruefung > 5 * 60 * 1000) pruefen();
  });
}
