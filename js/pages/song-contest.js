/**
 * 🎤 Helene Fischer Song Contest 2027
 * Fahrplan, Qualifikanten-Board, ESC-Stimmzettel (12, 10, 8 … 1) und einfache Ergebnisansicht.
 * Die Ergebnis-Show mit Punktetafel folgt in einem eigenen Modul.
 */
import { federSvg } from '../hfsc-feder.js';
import { supabase, initLayout, configured, esc, msgHtml, deFehler, safeUrl, getProfile } from '../app.js';

const { user } = await initLayout({ requireLogin: false });
const PUNKTE = [12, 10, 8, 7, 6, 5, 4, 3, 2, 1];
const REGIONEN = ['Baden-Württemberg', 'Bayern', 'Berlin', 'Brandenburg', 'Bremen', 'Hamburg', 'Hessen', 'Mecklenburg-Vorpommern',
  'Niedersachsen', 'Nordrhein-Westfalen', 'Rheinland-Pfalz', 'Saarland', 'Sachsen', 'Sachsen-Anhalt', 'Schleswig-Holstein', 'Thüringen',
  'Österreich', 'Schweiz', 'Rest der Welt'];
const $ = id => document.getElementById(id);
const rundeName = r => r.art === 'vorrunde' ? `Qualifikationsrunde ${r.nr}` : r.art === 'auslosung' ? 'Auslosung' : 'Finalwoche';
const wocheNr = r => r.art === 'vorrunde' ? r.nr : r.art === 'auslosung' ? 10 : 11;   // Halbfinals + Finale: alles in Woche 11
const VORSCHAU = new URLSearchParams(location.search).has('vorschau');   // Admin: Stimmzettel testen, ohne zu speichern
const tz = { timeZone: 'Europe/Berlin' };
const tag = d => new Date(d).toLocaleDateString('de-DE', { day: 'numeric', month: 'numeric', ...tz });
const wann = d => new Date(d).toLocaleString('de-DE', { weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit', ...tz }) + ' Uhr';
const feder = (farbe, titel = '') => federSvg(farbe || '#f3dc8c', 'sc-feder', titel ? esc(titel) : '');   // 🪶 gezeichnete Feder statt Tropfen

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
  // Ergebnis gilt erst 15 Min. nach Showbeginn als „gezeigt“ – vorher läuft (oder kommt) die Live-Show
  const gezeigt = r => r.ergebnis_frei && jetzt >= t(r)[2] + 9e5;
  const showOffen = runden.filter(r => r.nr > 0 && r.art !== 'auslosung' && t(r)[1] <= jetzt && !gezeigt(r)).sort((a, b) => t(b)[1] - t(a)[1])[0];

  planZeigen(runden, laufend, jetzt);
  boardZeigen(runden, quali || []);

  const istAdmin = !!(user && (await getProfile())?.is_admin);
  const vorschau = VORSCHAU && istAdmin;
  const aktiv = laufend || (vorschau ? runden.filter(r => r.art === 'vorrunde' && r.nr > 0 && !r.abgeschlossen).sort((a, b) => a.nr - b.nr)[0] : null);
  if (aktiv) {
    countdown(aktiv.ende_am, `${vorschau && !laufend ? 'Vorschau · ' : ''}Abstimmen bis ${wann(aktiv.ende_am)}`);
    await rundeZeigen(aktiv, vorschau);
  } else if (showOffen) {
    const live = jetzt >= t(showOffen)[2];
    if (!live) countdown(showOffen.show_am || showOffen.ende_am, 'Die Live-Show beginnt in');
    const cover = await coverHolen(showOffen.album);
    $('runde').innerHTML = `<div class="sc-runde">${buehne(showOffen, cover, live ? '🔴 Jetzt live: die Ergebnis-Show' : `${rundeName(showOffen)} · Voting beendet`)}
      <p class="sc-text">${live ? 'Die Punkte werden gerade verkündet – schnell rein und mitfiebern! 🥁'
        : `Die Stimmen sind abgegeben – das Ergebnis gibt es in der <strong>Live-Show am ${wann(showOffen.show_am || showOffen.ende_am)}</strong>. Sie startet bei allen gleichzeitig. 🥁`}</p>
      <div class="sc-aktionen sc-mitte"><a class="btn" href="song-contest-show.html?runde=${showOffen.id}">${live ? '🔴 Zur Live-Show' : '🎬 Zur Show-Seite'}</a></div></div>`;
  } else if (naechste) {
    countdown(naechste.start_am, naechste.nr === 1 ? 'Der Song Contest startet in' : `${naechste.titel} startet in`);
    const [cover, { data: songs }] = await Promise.all([coverHolen(naechste.album),
      naechste.art === 'vorrunde' ? supabase.rpc('hfsc_songs', { p_runde: naechste.id }) : Promise.resolve({ data: [] })]);
    const liste = (songs || []).map(s => s.song);
    $('runde').innerHTML = `<div class="sc-runde">${buehne(naechste, cover, `${rundeName(naechste)} · Demnächst`,
      naechste.art === 'vorrunde' ? `Ab ${wann(naechste.start_am)} · die besten ${naechste.qualifikanten} ziehen weiter` : `Los geht's am ${wann(naechste.start_am)}`)}
      ${liste.length ? `<p class="sc-text">Diese <strong>${liste.length} Songs</strong> stehen zur Wahl – überleg dir schon mal deine 12 Punkte! 😉</p>${songVorschau(liste)}${reinhoeren(cover)}` : ''}
      ${user ? (istAdmin && naechste.art === 'vorrunde' ? '<div class="sc-aktionen sc-mitte"><a class="btn btn-ghost" href="song-contest.html?vorschau">👀 Stimmzettel als Mitglied ausprobieren</a></div>' : '')
        : '<div class="sc-aktionen sc-mitte"><a class="btn" href="login.html#registrieren">Kostenlos registrieren &amp; mitmachen</a></div>'}</div>`;
  } else {
    $('runde').innerHTML = '';
  }

  // abgeschlossene Runde mit Ergebnis darunter anzeigen
  const letzte = runden.filter(r => r.nr > 0 && gezeigt(r) && r.art !== 'auslosung').sort((a, b) => b.nr - a.nr)[0];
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
      <span class="sc-woche">WOCHE ${wocheNr(r)}</span><span class="sc-zeit">${tag(r.start_am)}–${tag(r.ende_am)}</span>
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

// ---------- Bühne: Kopf jeder Runde mit Albumcover ----------
const coverCache = {};
/** Cover + Label aus der Diskografie (nur zur Kennzeichnung des Albums, mit Bildangabe) */
async function coverHolen(album) {
  if (!album) return null;
  if (album in coverCache) return coverCache[album];
  const { data } = await supabase.from('releases').select('titel,typ,label,cover_url,stream_url,spotify_url').ilike('titel', album);
  const passend = (data || []).filter(x => safeUrl(x.cover_url) && String(x.titel).trim().toLowerCase() === album.trim().toLowerCase());
  const c = passend.find(x => x.typ === 'Studioalbum') || passend[0];
  return (coverCache[album] = c ? { url: safeUrl(c.cover_url), label: c.label, player: [playerUrl(c.spotify_url), playerUrl(c.stream_url)].filter((x, i, a) => x && a.findIndex(y => y?.dienst === x.dienst) === i) } : null);
}

function buehne(r, cover, eyebrow, unter = '', zaehler = false) {
  const bild = cover
    ? `<figure class="sc-cover"><img src="${esc(cover.url)}" alt="Albumcover „${esc(r.album)}“" width="300" height="300">
        <figcaption>Cover: © ${esc(cover.label || 'jeweiliger Rechteinhaber')}</figcaption></figure>`
    : `<div class="sc-cover sc-cover-leer" aria-hidden="true">${r.farbe ? feder(r.farbe) : `<span>${r.art === 'finale' ? '🏆' : r.art === 'auslosung' ? '🎲' : '⭐'}</span>`}</div>`;
  return `<div class="sc-buehne" style="--fa:${esc(r.farbe || '#f3dc8c')}">
    <span class="sc-licht links" aria-hidden="true"></span><span class="sc-licht rechts" aria-hidden="true"></span><span class="sc-glitzer" aria-hidden="true"></span>
    ${bild}
    <div class="sc-buehne-text"><p class="sc-eyebrow">${esc(eyebrow)}</p><h2>${esc(r.titel)}</h2>
      ${r.jahr ? `<p class="sc-album-jahr">${r.art === 'vorrunde' ? 'Album' : 'Runde'} aus dem Jahr ${r.jahr}</p>` : ''}
      ${unter ? `<p class="sc-unter">${esc(unter)}</p>` : ''}
      ${zaehler ? '<p class="sc-zaehler" hidden></p>' : ''}</div></div>`;
}

// ---------- Reinhören: offizieller Album-Player, erst nach Klick (Datenschutz) ----------
function playerUrl(link) {
  const u = String(link || '');
  let m = u.match(/^https:\/\/music\.apple\.com\/([a-z]{2})\/album\/([^?#]+)/i);
  if (m) return { url: `https://embed.music.apple.com/${m[1]}/album/${m[2]}`, dienst: 'Apple Music', hoehe: 450 };
  m = u.match(/^https:\/\/open\.spotify\.com\/(?:intl-[a-z]+\/)?album\/([A-Za-z0-9]+)/);
  if (m) return { url: `https://open.spotify.com/embed/album/${m[1]}`, dienst: 'Spotify', hoehe: 452 };
  return null;
}
const reinhoeren = cover => cover?.player?.length ? `<div class="sc-hoeren">
    <p class="sc-hoeren-titel">🎧 Erst reinhören, dann abstimmen</p>
    <div class="sc-hoeren-platz">
      <div class="sc-aktionen sc-mitte">${cover.player.map(p => `<button class="btn btn-ghost" type="button" data-player="${esc(p.url)}" data-hoehe="${p.hoehe}" data-dienst="${esc(p.dienst)}">▶ ${esc(p.dienst)}</button>`).join('')}</div>
      <p class="meta">Erst mit dem Klick wird der offizielle Player des Anbieters geladen – dabei werden Daten an ihn übertragen (<a href="datenschutz.html">Datenschutz</a>). Ohne Abo hörst du kurze Ausschnitte.</p>
    </div></div>` : '';
document.addEventListener('click', e => {
  const b = e.target.closest('.sc-hoeren-platz button[data-player]'); if (!b) return;
  const platz = b.closest('.sc-hoeren-platz'), f = document.createElement('iframe');
  f.src = b.dataset.player; f.height = b.dataset.hoehe; f.loading = 'lazy'; f.title = `Album-Player (${b.dataset.dienst})`;
  f.allow = 'autoplay *; encrypted-media *; clipboard-write; fullscreen; picture-in-picture';
  f.setAttribute('sandbox', 'allow-forms allow-popups allow-same-origin allow-scripts allow-storage-access-by-user-activation allow-top-navigation-by-user-activation allow-popups-to-escape-sandbox');
  platz.replaceChildren(f);
});

const songVorschau = liste => `<ul class="sc-vorschau">${liste.map((s, i) => `<li><span>${String(i + 1).padStart(2, '0')}</span>${esc(s)}</li>`).join('')}</ul>`;

/** „Schon 87 Mitglieder haben abgestimmt“ – nur die Anzahl, kein Zwischenstand */
async function zaehler(r) {
  const el = $('runde').querySelector('.sc-zaehler');
  if (!el || !user) return;
  const { data: n, error } = await supabase.rpc('hfsc_teilnahme', { p_runde: r.id });
  if (error || typeof n !== 'number') return;
  el.hidden = false;
  if (n === 0) { el.innerHTML = '✨ Sei unter den Ersten, die abstimmen!'; return; }
  el.innerHTML = `🗳️ Schon <b>0</b> ${n === 1 ? 'Mitglied hat' : 'Mitglieder haben'} abgestimmt`;
  const b = el.querySelector('b'), t0 = performance.now();
  const lauf = t => { const p = Math.min(1, (t - t0) / 900); b.textContent = Math.round(n * (1 - (1 - p) ** 3)); if (p < 1) requestAnimationFrame(lauf); };
  requestAnimationFrame(lauf);
}

// ---------- Aktuelle Runde ----------
/** probe = Admin-Vorschau: alles wie für Mitglieder, aber nichts wird gespeichert */
async function rundeZeigen(r, probe = false) {
  const box = $('runde');
  const [{ data: songs }, cover] = await Promise.all([supabase.rpc('hfsc_songs', { p_runde: r.id }), coverHolen(r.album)]);
  const liste = (songs || []).map(s => s.song);
  const kopf = buehne(r, cover, probe ? `${rundeName(r)} · Vorschau – nichts wird gespeichert` : `${rundeName(r)} · Jetzt abstimmen`,
    `${liste.length} Songs · die besten ${r.qualifikanten} ziehen weiter`, true);
  if (!user) {
    box.innerHTML = `<div class="sc-runde">${kopf}<p class="sc-text">Abstimmen können alle Mitglieder der Fanwelt – kostenlos. Diese Songs stehen zur Wahl:</p>${songVorschau(liste)}${reinhoeren(cover)}
      <div class="sc-aktionen sc-mitte"><a class="btn" href="login.html#registrieren">Kostenlos registrieren</a><a class="btn btn-ghost" href="login.html">Anmelden</a></div></div>`;
    return;
  }
  let st;
  if (probe) {
    try { st = { region: sessionStorage.getItem('hfsc-probe-region'), stimme: JSON.parse(sessionStorage.getItem('hfsc-probe-stimme') || 'null') }; } catch { st = {}; }
  } else {
    const { data, error } = await supabase.rpc('hfsc_mein_status', { p_runde: r.id });
    if (error) { box.innerHTML = `<div class="sc-runde">${kopf}${msgHtml(deFehler(error), 'error')}</div>`; return; }
    st = data || {};
  }
  if (!probe && st.admin) {
    const { data: stand } = await supabase.rpc('hfsc_admin_stand', { p_runde: r.id });
    box.innerHTML = `<div class="sc-runde">${kopf}<p class="sc-text">Als Admin stimmst du nicht mit ab. Bisher <strong>${stand?.stimmzettel ?? 0}</strong> Stimmzettel.</p>
      <p class="meta sc-mitte-text">${Object.entries(stand?.regionen || {}).map(([k, v]) => `${esc(k)}: ${v}`).join(' · ') || 'Noch keine Regionen.'}</p>
      <div class="sc-aktionen sc-mitte"><a class="btn btn-ghost" href="song-contest.html?vorschau">👀 Als Mitglied ansehen (Vorschau)</a></div></div>`;
    zaehler(r);
    return;
  }
  if (st.stimme) return dankeZeigen(r, box, kopf, st.stimme, st.region, probe);
  if (!st.region) return regionWaehlen(r, box, kopf, probe);
  stimmzettel(r, box, kopf, liste, st.region, probe, cover);
}

function regionWaehlen(r, box, kopf, probe) {
  let gewaehlt = '';
  box.innerHTML = `<div class="sc-runde">${kopf}
    <div class="sc-region-wahl"><h3>📍 Aus welchem Bundesland stimmst du ab?</h3>
    <p>Wie beim ESC vergibt jede Region ihre eigenen Jury-Punkte. Deine Angabe gilt für den ganzen Contest und lässt sich nach deiner ersten Stimme nicht mehr ändern.</p>
    <div class="sc-regionen" role="radiogroup" aria-label="Bundesland oder Land">${REGIONEN.map(x => `<button type="button" role="radio" aria-checked="false" class="sc-region-knopf" data-region="${esc(x)}">${esc(x)}</button>`).join('')}</div>
    <div class="sc-aktionen sc-mitte"><button class="btn" type="button" id="region-ok" disabled>Weiter zum Stimmzettel →</button></div>
    <div class="msg" aria-live="polite"></div></div></div>`;
  zaehler(r);
  const ok = box.querySelector('#region-ok');
  box.querySelector('.sc-regionen').onclick = e => {
    const b = e.target.closest('[data-region]'); if (!b) return;
    gewaehlt = b.dataset.region;
    box.querySelectorAll('.sc-region-knopf').forEach(k => k.setAttribute('aria-checked', String(k === b)));
    ok.disabled = false; ok.textContent = `Weiter als Jury ${gewaehlt} →`;
  };
  ok.onclick = async () => {
    if (!gewaehlt) return;
    if (probe) { try { sessionStorage.setItem('hfsc-probe-region', gewaehlt); } catch { /* egal */ } return rundeZeigen(r, probe); }
    ok.disabled = true;
    const { error } = await supabase.rpc('hfsc_region_setzen', { p_region: gewaehlt });
    if (error) { box.querySelector('.msg').innerHTML = msgHtml(deFehler(error), 'error'); ok.disabled = false; return; }
    rundeZeigen(r, probe);
  };
}

const ruhigBitte = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
/** Punkte-Chip fliegt von der Songkarte auf die Leiste (Handy, wenn die Tafel nicht im Bild ist) */
function flug(von, nach, text) {
  if (ruhigBitte() || !von || !nach) return;
  const a = von.getBoundingClientRect(), b = nach.getBoundingClientRect();
  const el = document.createElement('span');
  el.className = 'sc-flug'; el.textContent = text; el.setAttribute('aria-hidden', 'true');
  const x0 = a.right - 48, y0 = a.top + a.height / 2 - 20, x1 = b.left + b.width / 2 - 20, y1 = b.top + b.height / 2 - 20;
  Object.assign(el.style, { left: x0 + 'px', top: y0 + 'px' });
  document.body.append(el);
  const dx = x1 - x0, dy = y1 - y0;
  el.animate([{ transform: 'translate(0,0) scale(.6)', opacity: 0 }, { transform: `translate(${dx * .5}px,${dy * .5 - 50}px) scale(1.3)`, opacity: 1, offset: .5 },
    { transform: `translate(${dx}px,${dy}px) scale(.9)`, opacity: 0 }], { duration: 700, easing: 'cubic-bezier(.22,1,.36,1)' }).onfinish = () => el.remove();
}

/** Die ganze Songkarte gleitet als Zeile in die Punktetafel und rastet dort ein */
function reinfahren(karteRect, platz, punkte, titel, douze) {
  if (ruhigBitte() || !karteRect || !platz) return Promise.resolve();
  const b = platz.getBoundingClientRect(), a = karteRect;
  const el = document.createElement('div');
  el.className = 'sc-flugkarte' + (douze ? ' douze' : ''); el.setAttribute('aria-hidden', 'true');
  el.innerHTML = `<span class="sc-pkt">${punkte}</span><span class="sc-flugkarte-titel">${esc(titel)}</span>`;
  Object.assign(el.style, { left: a.left + 'px', top: a.top + 'px', width: a.width + 'px', height: a.height + 'px' });
  document.body.append(el);
  platz.classList.add('wartet');
  const mitteX = (a.left + b.left) / 2, mitteY = Math.min(a.top, b.top) - 24;
  const anim = el.animate([
    { left: a.left + 'px', top: a.top + 'px', width: a.width + 'px', height: a.height + 'px', transform: 'scale(1)', boxShadow: '0 4px 12px rgba(0,0,0,.3)' },
    { left: mitteX + 'px', top: mitteY + 'px', width: (a.width + b.width) / 2 + 'px', height: (a.height + b.height) / 2 + 'px', transform: 'scale(1.06) rotate(-1.5deg)', boxShadow: '0 22px 44px rgba(0,0,0,.5), 0 0 30px rgba(255,217,138,.45)', offset: .45 },
    { left: b.left + 'px', top: b.top + 'px', width: b.width + 'px', height: b.height + 'px', transform: 'scale(1)', boxShadow: '0 0 0 rgba(0,0,0,0)' },
  ], { duration: 720, easing: 'cubic-bezier(.65,0,.25,1)' });
  return new Promise(fertig => {
    const ende = () => { el.remove(); platz.classList.remove('wartet'); platz.classList.add('neu'); fertig(); };
    anim.onfinish = ende; anim.oncancel = ende;
    // Scrollt jemand währenddessen, einfach landen lassen
    addEventListener('scroll', () => anim.finish(), { once: true, passive: true });
  });
}

/** Eigenes Bestätigungsfenster statt confirm() */
function frage(html, ja = 'Ja', nein = 'Abbrechen') {
  return new Promise(fertig => {
    const d = document.createElement('div');
    d.className = 'sc-dialog'; d.setAttribute('role', 'dialog'); d.setAttribute('aria-modal', 'true');
    d.innerHTML = `<div class="sc-dialog-box">${html}<div class="sc-aktionen sc-mitte"><button class="btn" type="button" data-ja>${ja}</button><button class="btn btn-ghost" type="button" data-nein>${nein}</button></div></div>`;
    const zu = w => { d.remove(); document.removeEventListener('keydown', taste); fertig(w); };
    const taste = e => { if (e.key === 'Escape') zu(false); };
    d.onclick = e => { if (e.target.closest('[data-ja]')) zu(true); else if (e.target.closest('[data-nein]') || e.target === d) zu(false); };
    document.addEventListener('keydown', taste);
    document.body.append(d);
    d.querySelector('[data-ja]').focus();
  });
}

function stimmzettel(r, box, kopf, liste, region, probe, cover) {
  const anzahl = Math.min(10, liste.length);
  const wahl = Array(anzahl).fill(null);           // Index in liste je Punkteplatz
  box.innerHTML = `<div class="sc-runde">${kopf}
    <div class="sc-anleitung"><span class="sc-region-chip">📍 Jury ${esc(region)}</span>
      <p>Tippe deine Lieblingssongs der Reihe nach an: Der erste bekommt <strong>12 Punkte</strong>, dann 10, 8, 7 … bis 1. In der Tafel kannst du mit ↑ ↓ noch umsortieren.</p></div>
    ${reinhoeren(cover)}
    <div class="sc-stimmzettel">
      <section class="sc-auswahl" aria-labelledby="sl-titel"><h3 id="sl-titel">Die ${liste.length} Songs</h3><ul class="sc-karten" id="songs"></ul></section>
      <aside class="sc-tafel" id="tafel" aria-labelledby="sz-titel">
        <div class="sc-tafel-kopf"><h3 id="sz-titel">Deine Punkte</h3><span class="sc-fortschritt" id="fortschritt"></span></div>
        <ol class="sc-plaetze" id="plaetze"></ol>
        <div class="sc-aktionen"><button class="btn sc-senden" type="button" id="senden" disabled>🎤 Punkte vergeben</button>
          <span class="meta">${probe ? 'Vorschau: Es wird nichts gespeichert.' : 'Deine Stimme ist nach dem Abschicken endgültig.'}</span></div>
        <div class="msg" aria-live="polite"></div>
      </aside>
    </div>
    <button class="sc-naechster" id="naechster" type="button"></button></div>`;
  box.querySelector('.sc-runde').style.setProperty('--fa', r.farbe || '#f3dc8c');
  zaehler(r);
  const plaetze = box.querySelector('#plaetze'), songsEl = box.querySelector('#songs'), senden = box.querySelector('#senden');
  const fortschritt = box.querySelector('#fortschritt'), naechster = box.querySelector('#naechster'), tafel = box.querySelector('#tafel');
  const zeichnen = () => {
    plaetze.innerHTML = wahl.map((s, i) => `<li class="sc-platz${s !== null ? ' voll' : ''}" data-pos="${i}">
      <span class="sc-pkt">${PUNKTE[i]}</span><span class="sc-platz-song">${s !== null ? esc(liste[s]) : ''}</span>
      <span class="sc-platz-knoepfe">${s !== null ? `<button class="sc-mini" type="button" data-hoch="${i}" aria-label="${esc(liste[s])} höher" ${i === 0 ? 'disabled' : ''}>↑</button>
        <button class="sc-mini" type="button" data-runter="${i}" aria-label="${esc(liste[s])} tiefer" ${i === anzahl - 1 ? 'disabled' : ''}>↓</button>
        <button class="sc-mini" type="button" data-weg="${i}" aria-label="${esc(liste[s])} entfernen">×</button>` : ''}</span></li>`).join('');
    songsEl.innerHTML = liste.map((s, i) => { const p = wahl.indexOf(i);
      return `<li><button class="sc-karte${p >= 0 ? ' vergeben' : ''}${p === 0 ? ' douze' : ''}" type="button" data-i="${i}" aria-pressed="${p >= 0}">
        <span class="sc-nr">${String(i + 1).padStart(2, '0')}</span><span class="sc-karte-titel">${esc(s)}</span>
        <span class="sc-hat">${p >= 0 ? PUNKTE[p] : '+'}</span></button></li>`; }).join('');
    const voll = wahl.filter(x => x !== null).length, frei = wahl.indexOf(null);
    fortschritt.textContent = `${voll} / ${anzahl}`;
    senden.disabled = frei >= 0;
    naechster.innerHTML = frei >= 0
      ? `<span>Nächster Tipp</span><b>${PUNKTE[frei]} ${PUNKTE[frei] === 1 ? 'Punkt' : 'Punkte'}</b><small>${voll}/${anzahl} · Tafel ↓</small>`
      : '<span>Alles vergeben!</span><b>Jetzt abschicken ↓</b>';
    naechster.classList.toggle('fertig', frei < 0);
  };
  songsEl.onclick = e => {
    const b = e.target.closest('[data-i]'); if (!b) return;
    const i = +b.dataset.i, p = wahl.indexOf(i);
    if (p >= 0) { wahl[p] = null; zeichnen(); return; }
    const frei = wahl.indexOf(null); if (frei < 0) return;
    const karteRect = b.getBoundingClientRect();
    wahl[frei] = i;
    zeichnen();
    const platz = plaetze.querySelector(`[data-pos="${frei}"]`), pr = platz.getBoundingClientRect();
    const sichtbar = pr.top > 0 && pr.bottom < innerHeight;
    if (sichtbar) reinfahren(karteRect, platz, PUNKTE[frei], liste[i], frei === 0);
    else { flug(songsEl.querySelector(`[data-i="${i}"]`), naechster, PUNKTE[frei]); platz.classList.add('neu'); }
    naechster.classList.remove('hopp'); void naechster.offsetWidth; naechster.classList.add('hopp');
  };
  plaetze.onclick = e => {
    const b = e.target.closest('button'); if (!b) return;
    const tausch = (a, c) => { [wahl[a], wahl[c]] = [wahl[c], wahl[a]]; };
    if (b.dataset.hoch) tausch(+b.dataset.hoch, +b.dataset.hoch - 1);
    if (b.dataset.runter) tausch(+b.dataset.runter, +b.dataset.runter + 1);
    if (b.dataset.weg) wahl[+b.dataset.weg] = null;
    zeichnen();
  };
  naechster.onclick = () => tafel.scrollIntoView({ behavior: ruhigBitte() ? 'auto' : 'smooth', block: 'start' });
  senden.onclick = async () => {
    const songs = wahl.map(i => liste[i]);
    const ok = await frage(`<p class="sc-dialog-zahl">12</p><p>Deine <strong>12 Punkte</strong> gehen an</p><p class="sc-dialog-song">„${esc(songs[0])}“</p>
      <p class="meta">Jury ${esc(region)} · ${probe ? 'Vorschau – es wird nichts gespeichert.' : 'Danach kannst du nichts mehr ändern.'}</p>`, 'Ja, Punkte vergeben!', 'Noch ändern');
    if (!ok) return;
    senden.disabled = true;
    if (probe) {
      try { sessionStorage.setItem('hfsc-probe-stimme', JSON.stringify(songs)); } catch { /* egal */ }
    } else {
      const { error } = await supabase.rpc('hfsc_abstimmen', { p_runde: r.id, p_songs: songs });
      if (error) { box.querySelector('.msg').innerHTML = msgHtml(deFehler(error), 'error'); senden.disabled = false; return; }
      window.dispatchEvent(new Event('fanwelt:aktion'));
      try { sessionStorage.removeItem('hfsc-offen'); } catch { /* egal */ }
    }
    await douzeShow(region, songs[0]);
    rundeZeigen(r, probe);
  };
  zeichnen();
}

/** Der große „12 Punkte gehen an …“-Moment mit Feuerwerk */
async function douzeShow(region, song) {
  const d = document.createElement('div');
  d.className = 'sc-douze'; d.setAttribute('role', 'dialog'); d.setAttribute('aria-modal', 'true'); d.setAttribute('aria-label', `12 Punkte gehen an ${song}`);
  d.innerHTML = `<canvas aria-hidden="true"></canvas><div class="sc-douze-inhalt">
    <p class="sc-douze-jury">Die Jury ${esc(region)} vergibt …</p>
    <p class="sc-douze-zahl">12</p><p class="sc-douze-punkte">Punkte gehen an</p>
    <p class="sc-douze-song">„${esc(song)}“</p>
    <button class="btn" type="button">Weiter ✨</button></div>`;
  document.body.append(d);
  document.body.style.overflow = 'hidden';
  let fw = null;
  if (!ruhigBitte()) {
    try {
      const { feuerwerk } = await import('../feuerwerk.js');
      fw = feuerwerk(d.querySelector('canvas'), { rate: .6, ruhig: true });
      setTimeout(() => fw?.finale(6), 1900);
    } catch { /* ohne Feuerwerk geht's auch */ }
  }
  requestAnimationFrame(() => d.classList.add('an'));
  const knopf = d.querySelector('button');
  setTimeout(() => knopf.focus(), 2300);
  await new Promise(weiter => {
    const zu = () => { document.removeEventListener('keydown', taste); weiter(); };
    const taste = e => { if (e.key === 'Escape' || e.key === 'Enter') zu(); };
    knopf.onclick = zu;
    document.addEventListener('keydown', taste);
  });
  fw?.stopp();
  d.remove();
  document.body.style.overflow = '';
}

function dankeZeigen(r, box, kopf, stimme, region, probe) {
  box.innerHTML = `<div class="sc-runde">${kopf}
    <div class="sc-danke"><div class="sc-danke-haken" aria-hidden="true">✓</div>
      <h3>Danke, deine Punkte sind vergeben!</h3>
      <p>Du hast als <strong>Jury ${esc(region || '')}</strong> abgestimmt. Das Ergebnis gibt es in der Show am <strong>${wann(r.show_am || r.ende_am)}</strong>. 🥁</p>
      <div class="sc-aktionen sc-mitte"><button class="btn" type="button" id="teilen">🎟️ „Ich habe abgestimmt“-Bild</button>
        ${probe ? '<button class="btn btn-ghost" type="button" id="probe-weg">Vorschau zurücksetzen</button>' : ''}</div>
      <p class="meta">Das Bild verrät deine Punkte nicht – perfekt für deine Story. 😉</p>
      <details class="sc-meine"><summary>Meinen Stimmzettel ansehen</summary>
        <ol class="sc-plaetze">${stimme.map((s, i) => `<li class="sc-platz voll" data-pos="${i}"><span class="sc-pkt">${PUNKTE[i]}</span><span class="sc-platz-song">${esc(s)}</span><span></span></li>`).join('')}</ol></details>
    </div></div>`;
  zaehler(r);
  box.querySelector('#teilen').onclick = e => teilbild(r, region, e.currentTarget);
  const weg = box.querySelector('#probe-weg');
  if (weg) weg.onclick = () => { try { sessionStorage.removeItem('hfsc-probe-stimme'); sessionStorage.removeItem('hfsc-probe-region'); } catch { /* egal */ } rundeZeigen(r, true); };
}

// ---------- „Ich habe abgestimmt“-Bild (eigene Grafik, ohne Cover und ohne Punkte) ----------
async function teilbild(r, region, knopf) {
  knopf.disabled = true;
  const alt = knopf.textContent; knopf.textContent = 'Bild wird erstellt …';
  try {
    await document.fonts?.ready;
    const W = 1080, H = 1350, c = document.createElement('canvas');
    c.width = W; c.height = H;
    const g = c.getContext('2d');
    const hg = g.createRadialGradient(W / 2, H * .38, 60, W / 2, H * .5, H * .8);
    hg.addColorStop(0, '#6d0f1c'); hg.addColorStop(.55, '#3a0610'); hg.addColorStop(1, '#1a0207');
    g.fillStyle = hg; g.fillRect(0, 0, W, H);
    // Lichtkegel
    for (const [x, w] of [[W * .18, 1], [W * .82, -1]]) {
      const lg = g.createLinearGradient(x, 0, W / 2, H * .7);
      lg.addColorStop(0, 'rgba(255,231,168,.22)'); lg.addColorStop(1, 'rgba(255,231,168,0)');
      g.fillStyle = lg; g.beginPath(); g.moveTo(x - 30 * w, 0); g.lineTo(x + 30 * w, 0); g.lineTo(W / 2 + 260 * w, H * .72); g.lineTo(W / 2 - 160 * w, H * .72); g.closePath(); g.fill();
    }
    // Glitzer
    for (let i = 0; i < 90; i++) { const x = Math.random() * W, y = Math.random() * H, s = Math.random() * 2.4 + .4;
      g.fillStyle = `rgba(255,${200 + Math.random() * 55 | 0},140,${Math.random() * .7 + .2})`; g.beginPath(); g.arc(x, y, s, 0, 7); g.fill(); }
    // Goldrahmen
    g.strokeStyle = '#e2b85a'; g.lineWidth = 4; g.strokeRect(40, 40, W - 80, H - 80);
    g.strokeStyle = 'rgba(226,184,90,.45)'; g.lineWidth = 2; g.strokeRect(58, 58, W - 116, H - 116);
    // Logo (eigenes Federherz)
    const logo = new Image(); logo.src = 'img/hfsc-herz.svg';
    await new Promise(ok => { logo.onload = ok; logo.onerror = ok; });
    if (logo.naturalWidth) g.drawImage(logo, W / 2 - 230, 110, 460, 400);
    g.textAlign = 'center';
    const gold = y => { const t = g.createLinearGradient(0, y - 90, 0, y + 10); t.addColorStop(0, '#fffaf0'); t.addColorStop(.5, '#fbe9b8'); t.addColorStop(1, '#e2b85a'); return t; };
    g.fillStyle = '#f3dc8c'; g.font = '600 30px Inter, system-ui, sans-serif'; g.letterSpacing = '12px';
    g.fillText('HELENE FISCHER', W / 2 + 6, 565);
    g.letterSpacing = '0px';
    g.fillStyle = gold(650); g.font = '400 104px Cardo, Georgia, serif'; g.fillText('Song Contest', W / 2, 655);
    g.fillStyle = '#f3dc8c'; g.font = '700 30px Inter, system-ui, sans-serif'; g.letterSpacing = '14px'; g.fillText('2027', W / 2 + 7, 705); g.letterSpacing = '0px';
    // Hauptsatz
    g.fillStyle = '#fff'; g.font = 'italic 400 92px Cardo, Georgia, serif';
    g.shadowColor = 'rgba(255,217,138,.6)'; g.shadowBlur = 30;
    g.fillText('Ich habe', W / 2, 860); g.fillText('abgestimmt!', W / 2, 960);
    g.shadowBlur = 0;
    // Runde mit Albumfarbe
    const farbe = r.farbe || '#f3dc8c';
    g.font = '600 34px Inter, system-ui, sans-serif';
    const zeile = `${rundeName(r)} · ${r.titel}`, bw = g.measureText(zeile).width + 110;
    g.fillStyle = 'rgba(0,0,0,.28)'; g.strokeStyle = 'rgba(243,220,140,.55)'; g.lineWidth = 2;
    g.beginPath(); g.roundRect(W / 2 - bw / 2, 1018, bw, 78, 39); g.fill(); g.stroke();
    g.fillStyle = farbe; g.beginPath(); g.ellipse(W / 2 - bw / 2 + 42, 1057, 9, 24, 0, 0, 7); g.fill();
    g.fillStyle = '#fff'; g.fillText(zeile, W / 2 + 18, 1071);
    g.fillStyle = '#f3dc8c'; g.font = '500 34px Inter, system-ui, sans-serif'; g.fillText(`📍 Jury ${region || ''}`, W / 2, 1150);
    g.fillStyle = '#fff'; g.font = '700 36px Inter, system-ui, sans-serif'; g.fillText('Stimm auch du ab: helene-fanwelt.de', W / 2, 1228);
    g.fillStyle = 'rgba(255,255,255,.6)'; g.font = '400 21px Inter, system-ui, sans-serif';
    g.fillText('Inoffizielle Fanaktion – keine Aktion von Helene Fischer, ihrem Label oder der EBU', W / 2, 1272);
    const blob = await new Promise(ok => c.toBlob(ok, 'image/jpeg', .92));
    const datei = new File([blob], `song-contest-woche-${r.nr}-abgestimmt.jpg`, { type: 'image/jpeg' });
    if (navigator.canShare?.({ files: [datei] })) {
      try { await navigator.share({ files: [datei], text: 'Ich habe beim Helene Fischer Song Contest 2027 abgestimmt! 🎤 helene-fanwelt.de' }); }
      catch { /* abgebrochen */ }
    } else {
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob); a.download = datei.name;
      document.body.append(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    }
  } finally { knopf.disabled = false; knopf.textContent = alt; }
}

// ---------- Ergebnis der letzten Runde (einfache Tabelle; die Show folgt) ----------
async function ergebnisAnhaengen(r) {
  const { data: e, error } = await supabase.rpc('hfsc_auswertung', { p_runde: r.id });
  if (error || !e) return;
  const sec = document.createElement('div');
  sec.className = 'sc-runde';
  sec.style.marginTop = '1.2rem';
  sec.innerHTML = `<div class="sc-runde-kopf">${feder(r.farbe)}<div><p class="eyebrow">Woche ${r.nr} · Ergebnis</p><h2>${esc(r.titel)}</h2></div></div>
    <p class="meta">${e.stimmzettel} Stimmzettel · ${e.jurys.length} Jury-Wertungen + Fan-Wertung</p>
    <div class="sc-aktionen"><a class="btn" href="song-contest-show.html?runde=${r.id}">🎬 Ergebnis-Show ansehen</a></div>
    <div class="table-wrap"><table class="sc-ergebnis"><thead><tr><th>Platz</th><th>Song</th><th class="z">Jury</th><th class="z">Fan-Wertung</th><th class="z">Gesamt</th></tr></thead><tbody>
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
