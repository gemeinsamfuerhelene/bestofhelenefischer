/**
 * 🎤 Helene Fischer Song Contest 2027
 * Fahrplan, Qualifikanten-Board, ESC-Stimmzettel (12, 10, 8 … 1) und einfache Ergebnisansicht.
 * Die Ergebnis-Show mit Punktetafel folgt in einem eigenen Modul.
 */
import { supabase, initLayout, configured, esc, msgHtml, deFehler } from '../app.js';

const { user } = await initLayout({ requireLogin: false });
const PUNKTE = [12, 10, 8, 7, 6, 5, 4, 3, 2, 1];
const REGIONEN = ['Baden-Württemberg', 'Bayern', 'Berlin', 'Brandenburg', 'Bremen', 'Hamburg', 'Hessen', 'Mecklenburg-Vorpommern',
  'Niedersachsen', 'Nordrhein-Westfalen', 'Rheinland-Pfalz', 'Saarland', 'Sachsen', 'Sachsen-Anhalt', 'Schleswig-Holstein', 'Thüringen',
  'Österreich', 'Schweiz', 'Rest der Welt'];
const $ = id => document.getElementById(id);
const tz = { timeZone: 'Europe/Berlin' };
const tag = d => new Date(d).toLocaleDateString('de-DE', { day: 'numeric', month: 'numeric', ...tz });
const wann = d => new Date(d).toLocaleString('de-DE', { weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit', ...tz }) + ' Uhr';
const feder = (farbe, titel = '') => `<span class="sc-feder" style="background:${esc(farbe || '#f3dc8c')}" aria-hidden="true"${titel ? ` title="${esc(titel)}"` : ''}></span>`;

if (!configured) $('runde').innerHTML = msgHtml('Die Seite ist noch nicht eingerichtet.', 'warn');
else start();

async function start() {
  const [{ data: runden, error }, { data: quali }] = await Promise.all([
    supabase.from('hfsc_runden').select('*').order('nr'),
    supabase.from('hfsc_qualifikanten').select('runde_id,song,album,platz').order('platz'),
  ]);
  if (error) { $('runde').innerHTML = msgHtml('Der Song Contest wird gerade vorbereitet. Schau bald wieder vorbei! 🎤', 'info'); return; }
  const jetzt = Date.now();
  const t = r => [new Date(r.start_am).getTime(), new Date(r.ende_am).getTime(), new Date(r.show_am || r.ende_am).getTime()];
  const laufend = runden.find(r => r.nr > 0 && t(r)[0] <= jetzt && jetzt < t(r)[1]);
  const naechste = runden.filter(r => r.nr > 0 && t(r)[0] > jetzt).sort((a, b) => t(a)[0] - t(b)[0])[0];
  const showOffen = runden.filter(r => r.nr > 0 && t(r)[1] <= jetzt && !r.ergebnis_frei).sort((a, b) => t(b)[1] - t(a)[1])[0];

  planZeigen(runden, laufend, jetzt);
  boardZeigen(runden, quali || []);

  if (laufend) {
    countdown(laufend.ende_am, `Abstimmen bis ${wann(laufend.ende_am)}`);
    await rundeZeigen(laufend);
  } else if (showOffen) {
    countdown(showOffen.show_am || showOffen.ende_am, 'Die Ergebnis-Show beginnt in');
    $('runde').innerHTML = `<div class="sc-runde"><div class="sc-runde-kopf">${feder(showOffen.farbe)}<div><p class="eyebrow">Woche ${showOffen.nr} · Voting beendet</p><h2>${esc(showOffen.titel)}</h2></div></div>
      <p>Die Stimmen sind abgegeben – das Ergebnis gibt es in der Show am <strong>${wann(showOffen.show_am || showOffen.ende_am)}</strong>. 🥁</p></div>`;
  } else if (naechste) {
    countdown(naechste.start_am, naechste.nr === 1 ? 'Der Song Contest startet in' : `${naechste.titel} startet in`);
    $('runde').innerHTML = `<div class="sc-runde"><div class="sc-runde-kopf">${feder(naechste.farbe)}<div><p class="eyebrow">Woche ${naechste.nr} · Demnächst</p><h2>${esc(naechste.titel)}</h2></div></div>
      <p>${naechste.art === 'vorrunde' ? `Ab <strong>${wann(naechste.start_am)}</strong> vergibst du deine Punkte an die Songs aus „${esc(naechste.album)}“ (${naechste.jahr}). Die besten <strong>${naechste.qualifikanten}</strong> ziehen in die nächste Runde ein.` : `Los geht's am <strong>${wann(naechste.start_am)}</strong>.`}</p>
      ${user ? '' : '<div class="sc-aktionen"><a class="btn" href="login.html#registrieren">Kostenlos registrieren &amp; mitmachen</a></div>'}</div>`;
  } else {
    $('runde').innerHTML = '';
  }
  // abgeschlossene Runde mit Ergebnis darunter anzeigen
  const letzte = runden.filter(r => r.nr > 0 && r.ergebnis_frei && r.art !== 'auslosung').sort((a, b) => b.nr - a.nr)[0];
  if (letzte) ergebnisAnhaengen(letzte);
}

// ---------- Countdown ----------
function countdown(ziel, text) {
  const box = $('countdown');
  const z = new Date(ziel).getTime();
  box.hidden = false;
  box.innerHTML = `<p class="sc-cd-text">${esc(text)}</p><div class="sc-cd-zahlen" role="timer">
    <div><b data-t="d">0</b><span>Tage</span></div><div><b data-t="h">00</b><span>Std.</span></div><div><b data-t="m">00</b><span>Min.</span></div><div><b data-t="s">00</b><span>Sek.</span></div></div>`;
  const tick = () => {
    let r = Math.max(0, Math.floor((z - Date.now()) / 1000));
    if (r === 0) { clearInterval(iv); setTimeout(() => location.reload(), 2000); }
    const w = { d: Math.floor(r / 86400), h: Math.floor(r % 86400 / 3600), m: Math.floor(r % 3600 / 60), s: r % 60 };
    for (const [k, n] of Object.entries(w)) box.querySelector(`[data-t="${k}"]`).textContent = k === 'd' ? n : String(n).padStart(2, '0');
  };
  const iv = setInterval(tick, 1000);
  tick();
}

// ---------- Fahrplan ----------
function planZeigen(runden, laufend, jetzt) {
  $('plan').innerHTML = runden.filter(r => r.nr > 0).map(r => {
    const fertig = new Date(r.ende_am).getTime() <= jetzt;
    const status = laufend?.id === r.id ? '🔴 läuft jetzt' : fertig ? (r.ergebnis_frei ? '✓ entschieden' : 'Show folgt') :
      r.art === 'vorrunde' ? `${r.qualifikanten} kommen weiter` : r.art === 'halbfinale' ? '21 Songs · 13 weiter' : r.art === 'finale' ? '26 Songs · 1 Sieger' : '42 Songs';
    return `<li class="${laufend?.id === r.id ? 'jetzt' : fertig ? 'fertig' : ''}">
      <span class="sc-woche">WOCHE ${r.nr}</span><span class="sc-zeit">${tag(r.start_am)}–${tag(r.ende_am)}</span>
      <span class="sc-name">${r.farbe ? feder(r.farbe) : '<span aria-hidden="true">' + (r.art === 'finale' ? '🏆' : r.art === 'auslosung' ? '🎲' : '⭐') + '</span>'}<span>${esc(r.titel)}${r.jahr ? ` <span class="meta">(${r.jahr})</span>` : ''}</span></span>
      <span class="sc-status">${status}</span></li>`;
  }).join('');
}

// ---------- Qualifikanten-Board ----------
function boardZeigen(runden, quali) {
  const vor = runden.filter(r => r.art === 'vorrunde').sort((a, b) => (a.jahr || 0) - (b.jahr || 0));
  $('board').innerHTML = vor.map(r => {
    const drin = quali.filter(q => q.runde_id === r.id);
    const zeilen = Array.from({ length: r.qualifikanten }, (_, i) => drin[i]
      ? `<li class="drin">${esc(drin[i].song)}</li>` : '<li class="offen">noch offen</li>').join('');
    return `<div class="sc-board-album"><h3>${feder(r.farbe)}${esc(r.album)}<small>${drin.length}/${r.qualifikanten}</small></h3><ol>${zeilen}</ol></div>`;
  }).join('');
  const summe = quali.length;
  $('board-titel').textContent = `Die 42 Qualifikanten · ${summe} von 42 stehen fest`;
}

// ---------- Aktuelle Runde: Stimmzettel ----------
async function rundeZeigen(r) {
  const box = $('runde');
  const kopf = `<div class="sc-runde-kopf">${feder(r.farbe)}<div><p class="eyebrow">Woche ${r.nr} · Jetzt abstimmen</p><h2>${esc(r.titel)}${r.jahr ? ` <span class="meta">(${r.jahr})</span>` : ''}</h2></div></div>`;
  const { data: songs } = await supabase.rpc('hfsc_songs', { p_runde: r.id });
  const liste = (songs || []).map(s => s.song);
  if (!user) {
    box.innerHTML = `<div class="sc-runde">${kopf}
      <p>${liste.length} Songs stehen zur Wahl – die besten <strong>${r.qualifikanten}</strong> ziehen weiter. Abstimmen können alle Mitglieder der Fanwelt, kostenlos.</p>
      <div class="sc-aktionen"><a class="btn" href="login.html#registrieren">Kostenlos registrieren</a><a class="btn btn-ghost" href="login.html">Anmelden</a></div></div>`;
    return;
  }
  const { data: st, error } = await supabase.rpc('hfsc_mein_status', { p_runde: r.id });
  if (error) { box.innerHTML = `<div class="sc-runde">${kopf}${msgHtml(deFehler(error), 'error')}</div>`; return; }
  if (st?.admin) {
    const { data: stand } = await supabase.rpc('hfsc_admin_stand', { p_runde: r.id });
    box.innerHTML = `<div class="sc-runde">${kopf}<p>Als Admin stimmst du nicht mit ab. Bisher <strong>${stand?.stimmzettel ?? 0}</strong> Stimmzettel.</p>
      <p class="meta">${Object.entries(stand?.regionen || {}).map(([k, v]) => `${esc(k)}: ${v}`).join(' · ') || 'Noch keine Regionen.'}</p></div>`;
    return;
  }
  if (st?.stimme) {
    box.innerHTML = `<div class="sc-runde">${kopf}${msgHtml('Danke! Deine Punkte sind vergeben. 🤍 Das Ergebnis gibt es in der Show am Sonntag um 20 Uhr.', 'success')}
      <ol class="sc-plaetze">${st.stimme.map((s, i) => `<li class="sc-platz voll" data-pos="${i}"><span class="sc-pkt">${PUNKTE[i]}</span><span class="sc-platz-song">${esc(s)}</span><span></span></li>`).join('')}</ol></div>`;
    return;
  }
  if (!st?.region) return regionWaehlen(r, box, kopf);
  stimmzettel(r, box, kopf, liste, st.region);
}

function regionWaehlen(r, box, kopf) {
  box.innerHTML = `<div class="sc-runde">${kopf}
    <p><strong>Aus welchem Bundesland stimmst du ab?</strong> Wie beim ESC vergibt jede Region ihre eigenen Jury-Punkte. Deine Angabe gilt für den ganzen Contest und lässt sich nach deiner ersten Stimme nicht mehr ändern.</p>
    <form class="sc-region" id="region-form"><div class="field"><label for="region">Mein Bundesland / Land</label>
      <select id="region" required><option value="">Bitte wählen …</option>${REGIONEN.map(x => `<option>${x}</option>`).join('')}</select></div>
      <button class="btn" type="submit">Weiter zum Stimmzettel</button></form><div class="msg" aria-live="polite"></div></div>`;
  box.querySelector('#region-form').onsubmit = async e => {
    e.preventDefault();
    const { error } = await supabase.rpc('hfsc_region_setzen', { p_region: box.querySelector('#region').value });
    if (error) { box.querySelector('.msg').innerHTML = msgHtml(deFehler(error), 'error'); return; }
    rundeZeigen(r);
  };
}

function stimmzettel(r, box, kopf, liste, region) {
  const anzahl = Math.min(10, liste.length);
  const wahl = Array(anzahl).fill(null);
  box.innerHTML = `<div class="sc-runde">${kopf}
    <p>Tippe die Songs der Reihe nach an: Der erste bekommt <strong>12 Punkte</strong>, dann 10, 8, 7 … bis 1. Mit ↑ ↓ änderst du die Reihenfolge. Du stimmst für <strong>${esc(region)}</strong> ab.</p>
    <div class="sc-stimmzettel">
      <section aria-labelledby="sz-titel"><h3 id="sz-titel">Deine Punkte</h3><ol class="sc-plaetze" id="plaetze"></ol></section>
      <section aria-labelledby="sl-titel"><h3 id="sl-titel">${liste.length} Songs</h3><ul class="sc-songs" id="songs"></ul></section>
    </div>
    <div class="sc-aktionen"><button class="btn" type="button" id="senden" disabled>Punkte vergeben</button>
      <span class="meta">Deine Stimme ist nach dem Abschicken endgültig.</span></div>
    <div class="msg" aria-live="polite"></div></div>`;
  const plaetze = box.querySelector('#plaetze'), songsEl = box.querySelector('#songs'), senden = box.querySelector('#senden');
  const zeichnen = () => {
    plaetze.innerHTML = wahl.map((s, i) => `<li class="sc-platz${s ? ' voll' : ''}" data-pos="${i}">
      <span class="sc-pkt">${PUNKTE[i]}</span><span class="sc-platz-song">${s ? esc(s) : ''}</span>
      <span class="sc-platz-knoepfe">${s ? `<button class="sc-mini" type="button" data-hoch="${i}" aria-label="${esc(s)} höher" ${i === 0 ? 'disabled' : ''}>↑</button>
        <button class="sc-mini" type="button" data-runter="${i}" aria-label="${esc(s)} tiefer" ${i === anzahl - 1 ? 'disabled' : ''}>↓</button>
        <button class="sc-mini" type="button" data-weg="${i}" aria-label="${esc(s)} entfernen">×</button>` : ''}</span></li>`).join('');
    songsEl.innerHTML = liste.map((s, i) => { const p = wahl.indexOf(s);
      return `<li><button class="sc-song${p >= 0 ? ' vergeben' : ''}" type="button" data-song="${esc(s)}">
        <span class="sc-nr">${String(i + 1).padStart(2, '0')}</span><span>${esc(s)}</span><span class="sc-hat">${p >= 0 ? PUNKTE[p] : ''}</span></button></li>`; }).join('');
    senden.disabled = wahl.some(x => !x);
  };
  songsEl.onclick = e => {
    const s = e.target.closest('[data-song]')?.dataset.song; if (!s) return;
    const p = wahl.indexOf(s);
    if (p >= 0) wahl[p] = null; else { const frei = wahl.indexOf(null); if (frei >= 0) wahl[frei] = s; }
    zeichnen();
  };
  plaetze.onclick = e => {
    const b = e.target.closest('button'); if (!b) return;
    const tausch = (a, c) => { [wahl[a], wahl[c]] = [wahl[c], wahl[a]]; };
    if (b.dataset.hoch) tausch(+b.dataset.hoch, +b.dataset.hoch - 1);
    if (b.dataset.runter) tausch(+b.dataset.runter, +b.dataset.runter + 1);
    if (b.dataset.weg) wahl[+b.dataset.weg] = null;
    zeichnen();
  };
  senden.onclick = async () => {
    if (!confirm(`Deine 12 Punkte gehen an „${wahl[0]}“. Stimme jetzt endgültig abgeben?`)) return;
    senden.disabled = true;
    const { error } = await supabase.rpc('hfsc_abstimmen', { p_runde: r.id, p_songs: wahl });
    if (error) { box.querySelector('.msg').innerHTML = msgHtml(deFehler(error), 'error'); senden.disabled = false; return; }
    window.dispatchEvent(new Event('fanwelt:aktion'));
    rundeZeigen(r);
  };
  zeichnen();
}

// ---------- Ergebnis der letzten Runde (einfache Tabelle; die Show folgt) ----------
async function ergebnisAnhaengen(r) {
  const { data: e, error } = await supabase.rpc('hfsc_auswertung', { p_runde: r.id });
  if (error || !e) return;
  const sec = document.createElement('div');
  sec.className = 'sc-runde';
  sec.style.marginTop = '1.2rem';
  sec.innerHTML = `<div class="sc-runde-kopf">${feder(r.farbe)}<div><p class="eyebrow">Woche ${r.nr} · Ergebnis</p><h2>${esc(r.titel)}</h2></div></div>
    <p class="meta">${e.stimmzettel} Stimmzettel · ${e.jurys.length} Jury-Wertungen + Televoting</p>
    <div class="table-wrap"><table class="sc-ergebnis"><thead><tr><th>Platz</th><th>Song</th><th class="z">Jury</th><th class="z">Televoting</th><th class="z">Gesamt</th></tr></thead><tbody>
    ${e.songs.map(s => `<tr class="${s.weiter ? 'weiter' : ''}"><td>${s.platz}.</td><td>${esc(s.song)}${s.weiter ? '<span class="sc-badge">QUALIFIZIERT</span>' : ''}</td>
      <td class="z">${s.jury}</td><td class="z">${s.tele}</td><td class="z"><strong>${s.gesamt}</strong></td></tr>`).join('')}</tbody></table></div>`;
  $('runde').append(sec);
}

// ---------- News zum Contest ----------
(async () => {
  const ziel = document.getElementById('cn-liste');
  if (!ziel || !configured) return;
  let liste = [];
  if (user) {
    const { data } = await supabase.from('news').select('id,titel,created_at').eq('veroeffentlicht', true)
      .or('titel.ilike.%song contest%,titel.ilike.%song-contest%,titel.ilike.%hfsc%').order('created_at', { ascending: false }).limit(12);
    liste = data || [];
  } else {
    const { data } = await supabase.rpc('gast_leseproben', {});
    liste = (data || []).filter(n => /song[- ]?contest|hfsc/i.test(n.titel)).slice(0, 12);
  }
  const datum = d => new Date(d).toLocaleDateString('de-DE', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Europe/Berlin' });
  ziel.innerHTML = liste.length
    ? liste.map(n => `<li><a href="news.html?id=${n.id}"><img src="img/hfsc-herz.svg" alt="" width="34" height="30"><span><strong>${esc(n.titel)}</strong><small>${datum(n.created_at)}</small></span></a></li>`).join('')
    : '<li class="meta">Bald gibt es hier alle Neuigkeiten zum Contest.</li>';
  if (location.hash === '#contest-news') document.getElementById('contest-news').scrollIntoView();
})();
