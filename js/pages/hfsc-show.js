/**
 * 🎬 Ergebnis-Show des Helene Fischer Song Contest 2027
 * Wie beim ESC: Erst vergibt jede Jury ihre Punkte (1–8 und 10 auf einmal, dann die 12),
 * danach kommt die Fan-Wertung – vom Song mit den wenigsten Jury-Punkten aufwärts.
 * Am Ende leuchten die Qualifikanten. Die Tafel sortiert sich nach jeder Wertung neu.
 *
 * Aufruf: song-contest-show.html?runde=<id>   (ohne id: die zuletzt freigegebene Runde)
 * Admins: …&demo zeigt die Show mit ausgedachten Punkten (zum Ausprobieren, nichts wird gespeichert)
 */
import { supabase, initLayout, configured, esc, msgHtml, deFehler, safeUrl, getProfile } from '../app.js';
import { feuerwerk, tonKnopf, feuerwerkTon } from '../feuerwerk.js';
import { musikStart, musikStopp, trommelwirbel, tusch, musikFinale } from '../show-musik.js';

// Musik folgt dem Ton-Knopf – aber nur, solange die Show läuft
let showLaeuft = false;
document.addEventListener('click', e => { if (e.target.closest('.fw-ton')) setTimeout(() => (feuerwerkTon() && showLaeuft ? musikStart() : musikStopp()), 0); });
document.addEventListener('pointerdown', () => { if (feuerwerkTon() && showLaeuft) musikStart(); });

const { user } = await initLayout({ requireLogin: false });
const $ = id => document.getElementById(id);
const main = $('hs');
const q = new URLSearchParams(location.search);
const ruhig = matchMedia('(prefers-reduced-motion: reduce)').matches;
const PUNKTE = [12, 10, 8, 7, 6, 5, 4, 3, 2, 1];
const tz = { timeZone: 'Europe/Berlin' };
const wann = d => new Date(d).toLocaleString('de-DE', { weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit', ...tz }) + ' Uhr';
const rundeName = r => r.art === 'vorrunde' ? `Qualifikationsrunde ${r.nr}` : r.titel;
const pause = ms => new Promise(ok => setTimeout(ok, ms));

if (!configured) main.innerHTML = msgHtml('Die Seite ist noch nicht eingerichtet.', 'warn');
else start().catch(e => { console.error(e); main.innerHTML = msgHtml('Die Show konnte nicht geladen werden. Bitte lade die Seite neu.', 'error'); });

async function start() {
  const admin = !!(user && (await getProfile())?.is_admin);
  const demo = admin && q.has('demo');
  const { data: runden } = await supabase.from('hfsc_runden').select('*').order('nr');
  const farben = Object.fromEntries((runden || []).filter(r => r.album).map(r => [r.album, r.farbe]));
  const zeigt = x => x.nr > 0 && x.art !== 'auslosung';
  let r = (runden || []).find(x => String(x.id) === q.get('runde'));
  if (!r) {
    const jetzt = Date.now(), showZeit = x => +new Date(x.show_am || x.ende_am);
    // heute Abend live? sonst die zuletzt gezeigte Show
    r = (runden || []).filter(x => zeigt(x) && Math.abs(showZeit(x) - jetzt) < 864e5 && jetzt > +new Date(x.ende_am)).sort((a, b) => showZeit(a) - showZeit(b))[0]
      || (runden || []).filter(x => zeigt(x) && (x.ergebnis_frei || (admin && jetzt >= +new Date(x.ende_am)))).sort((a, b) => b.nr - a.nr)[0]
      || (demo ? (runden || []).find(x => x.nr === 1) : null);
  }
  if (!r) { main.innerHTML = `<div class="hs-hinweis">${msgHtml('Noch gibt es keine Ergebnis-Show. Die erste läuft am Sonntag, 10. Januar, um 20 Uhr! 🎤', 'info')}<p><a class="btn" href="song-contest.html">Zum Song Contest</a></p></div>`; return; }

  const cover = await coverHolen(r.album);
  // Live-Beginn: die Show-Zeit der Runde. Admin-Test: …&demo&live=30 → live in 30 Sekunden
  const liveTest = demo && q.has('live');
  const liveStart = liveTest ? Date.now() + 1000 * (Number(q.get('live')) || 20) : +new Date(r.show_am || r.ende_am);
  let e = null;
  const holen = async () => {
    if (demo) return e ??= await demoDaten(r);
    const res = await supabase.rpc('hfsc_auswertung', { p_runde: r.id });
    return res.error ? null : res.data;
  };
  if ((!demo || liveTest) && Date.now() < liveStart) return wartezimmer(r, cover, liveStart, holen, farben, demo);
  e = await holen();
  if (!e) {
    main.innerHTML = `<div class="hs-hinweis"><img src="img/hfsc-herz.svg" alt="" width="200" height="174">
      <h1>Gleich geht's los! 🥁</h1><p>Die Ergebnis-Show zu <strong>„${esc(r.titel)}“</strong> beginnt am <strong>${wann(r.show_am || r.ende_am)}</strong> – live für alle gleichzeitig.</p>
      <p><a class="btn" href="song-contest.html">Zum Song Contest</a></p></div>`;
    return;
  }
  if (!demo || liveTest) {
    const dauer = showDauer(e);
    if (Date.now() < liveStart + dauer) return show(r, e, farben, demo, { live: true, start: liveStart });
  }
  intro(r, e, cover, farben, demo);
}

/** Vor der Show: Countdown – um Punkt 20 Uhr startet die Show bei allen gleichzeitig */
function wartezimmer(r, cover, liveStart, holen, farben, demo) {
  kopfbild(r, cover, demo, `<p class="hs-live-text"><span class="hs-live">LIVE</span> Die Show beginnt für alle gleichzeitig in</p>
    <div class="hs-cd" role="timer">${['Std.', 'Min.', 'Sek.'].map(t => `<div><b>–</b><small>${t}</small></div>`).join('')}</div>
    <p class="meta hs-cd-info">${wann(liveStart)} · Einfach die Seite offen lassen – sie startet von allein. 🍿<br>Tipp: Unten rechts den Ton einschalten – mit Show-Musik und Trommelwirbel. 🎵</p>`);
  const zahlen = main.querySelectorAll('.hs-cd b');
  let gestartet = false;
  const tick = async () => {
    let ms = Math.max(0, liveStart - Date.now());
    [36e5, 6e4, 1e3].forEach((x, i) => { const v = Math.floor(ms / x); ms -= v * x; zahlen[i].textContent = String(v).padStart(2, '0'); });
    if (Date.now() < liveStart || gestartet) return;
    gestartet = true; clearInterval(uhr);
    main.querySelector('.hs-cd-info').textContent = 'Die Show startet … 🥁';
    for (let versuch = 0; versuch < 120; versuch++) {      // bis zu 10 Minuten warten, falls die Freigabe etwas später kommt
      const e = await holen();
      // pünktlich freigegeben: alle starten um Punkt 20 Uhr; kam die Freigabe später, starten alle zur nächsten vollen 10-Sekunden-Marke
      if (e) return show(r, e, farben, demo, { live: true, start: Date.now() < liveStart + 4000 ? liveStart : Math.ceil(Date.now() / 1e4) * 1e4 });
      main.querySelector('.hs-cd-info').textContent = 'Gleich geht\'s los – die Show wird gerade freigegeben … 🥁';
      await pause(5000);
    }
  };
  const uhr = setInterval(tick, 250);
  tick();
}

async function coverHolen(album) {
  if (!album) return null;
  const { data } = await supabase.from('releases').select('titel,typ,label,cover_url').ilike('titel', album);
  const l = (data || []).filter(x => safeUrl(x.cover_url) && String(x.titel).trim().toLowerCase() === album.trim().toLowerCase());
  const c = l.find(x => x.typ === 'Studioalbum') || l[0];
  return c ? { url: safeUrl(c.cover_url), label: c.label } : null;
}

/** Ausgedachte Wertung für die Admin-Vorschau */
async function demoDaten(r) {
  let { data: songs } = await supabase.rpc('hfsc_songs', { p_runde: r.id });
  songs = (songs || []).map(s => ({ song: s.song, album: s.album || r.album }));
  if (!songs.length) songs = ['Song A', 'Song B', 'Song C', 'Song D', 'Song E', 'Song F', 'Song G', 'Song H', 'Song I', 'Song J', 'Song K', 'Song L'].map(s => ({ song: s, album: r.album }));
  const gewicht = songs.map(() => Math.random() ** 1.6);
  const JURYS = ['Baden-Württemberg', 'Bayern', 'Berlin & Brandenburg', 'Hamburg & Schleswig-Holstein', 'Hessen', 'Niedersachsen & Bremen',
    'Nordrhein-Westfalen', 'Rheinland-Pfalz & Saarland', 'Sachsen', 'Thüringen & Sachsen-Anhalt', 'Österreich', 'Schweiz', 'Weitere Regionen'];
  const jurys = JURYS.map(jury => {
    const reihenfolge = songs.map((s, i) => ({ s, w: gewicht[i] + Math.random() * .55 })).sort((a, b) => b.w - a.w).slice(0, 10);
    return { jury, punkte: reihenfolge.map((x, i) => ({ song: x.s.song, punkte: PUNKTE[i] })).reverse() };
  });
  const jurySumme = s => jurys.reduce((n, j) => n + (j.punkte.find(p => p.song === s)?.punkte || 0), 0);
  const juryGesamt = jurys.length * 58;
  const roh = songs.map((s, i) => gewicht[i] + Math.random() * .4), rohSumme = roh.reduce((a, b) => a + b, 0);
  const tabelle = songs.map((s, i) => ({ ...s, jury: jurySumme(s.song), tele: Math.round(roh[i] / rohSumme * juryGesamt) }))
    .map(s => ({ ...s, gesamt: s.jury + s.tele })).sort((a, b) => b.gesamt - a.gesamt || b.tele - a.tele)
    .map((s, i) => ({ ...s, platz: i + 1, weiter: i < (r.qualifikanten || 3) }));
  return { stimmzettel: 87, songs: tabelle, jurys };
}

// ---------- Vollbild (fürs Show-Feeling) ----------
const kannVollbild = !!(document.fullscreenEnabled || document.webkitFullscreenEnabled);
const imVollbild = () => document.fullscreenElement || document.webkitFullscreenElement;
const vollbildKnopf = () => kannVollbild ? '<button class="hs-vollbild" type="button" aria-label="Vollbild">⛶ Vollbild</button>' : '';
document.addEventListener('click', e => {
  if (!e.target.closest('.hs-vollbild')) return;
  if (imVollbild()) (document.exitFullscreen || document.webkitExitFullscreen).call(document);
  else (main.requestFullscreen || main.webkitRequestFullscreen).call(main).catch?.(() => {});
});
const vollbildWechsel = () => {
  const an = !!imVollbild();
  document.querySelectorAll('.hs-vollbild').forEach(b => { b.textContent = an ? '✕ Vollbild beenden' : '⛶ Vollbild'; });
  // Ton-Knopf mit in den Vollbild-Bereich nehmen (sonst wäre er unsichtbar)
  const ton = document.querySelector('.fw-ton');
  if (ton) (an ? main : document.body).append(ton);
};
document.addEventListener('fullscreenchange', vollbildWechsel);
document.addEventListener('webkitfullscreenchange', vollbildWechsel);

// ---------- Startbild ----------
function kopfbild(r, cover, demo, unten) {
  main.innerHTML = `<section class="hs-intro" style="--fa:${esc(r.farbe || '#f3dc8c')}">
    <span class="hs-licht l" aria-hidden="true"></span><span class="hs-licht r" aria-hidden="true"></span>
    ${vollbildKnopf()}
    <img class="hs-logo" src="img/hfsc-herz.svg" alt="Federherz-Logo des Song Contest" width="620" height="540">
    <p class="hs-oben">HELENE FISCHER SONG CONTEST 2027</p>
    <h1 class="hs-titel">Die Ergebnis-Show</h1>
    <div class="hs-runde">
      ${cover ? `<figure><img src="${esc(cover.url)}" alt="Albumcover „${esc(r.album)}“"><figcaption>Cover: © ${esc(cover.label || 'jeweiliger Rechteinhaber')}</figcaption></figure>` : ''}
      <div><p class="hs-woche">${esc(rundeName(r))}</p><p class="hs-album">${esc(r.titel)}</p>
        <p class="hs-info">🏆 Die besten <b>${r.qualifikanten}</b> ziehen weiter</p></div>
    </div>
    ${demo ? '<p class="hs-demo">🧪 Demo mit ausgedachten Punkten – nur für dich sichtbar</p>' : ''}
    ${unten}
  </section>`;
  if (!document.querySelector('.fw-ton')) document.body.append(tonKnopf('hs-ton'));
  vollbildWechsel();
}

/** Nach der Live-Show (oder als Admin-Demo): nochmal ansehen, mit Pause und Vorspulen */
function intro(r, e, cover, farben, demo) {
  kopfbild(r, cover, demo, `<p class="hs-info" style="margin-top:1rem">🗳️ ${e.stimmzettel} Stimmzettel · ${e.jurys.length} Jurys + Fan-Wertung</p>
    <button class="btn hs-start" type="button">▶ ${demo ? 'Show starten' : 'Show nochmal ansehen'}</button>
    <p class="meta">Tipp: Unten rechts den Ton einschalten – mit Show-Musik, Trommelwirbel und Tusch bei jeder Punktevergabe. 🎵</p>`);
  main.querySelector('.hs-start').onclick = () => show(r, e, farben, demo, { live: false });
}

// ---------- Ablauf: feste Zeiten, damit die Live-Show bei allen gleich läuft ----------
// Ruhig und feierlich: 1–7 Punkte auf einmal, dann einzeln „8 / 10 / 12 Punkte gehen an …“
const DAUER = { juryAuftritt: 3500, klein: 6000, acht: 7000, zehn: 7500, zwoelf: 9500, teleStart: 6000, tele: 6500, teleSpannend: 11000 };
const EINZELN = [[8, 'acht'], [10, 'zehn'], [12, 'zwoelf']];
/** Der komplette Ablauf mit festen Zeiten – gleich für alle (Live) */
function plan(e) {
  const p = [];
  e.jurys.forEach((j, n) => {
    p.push({ typ: 'auftritt', dauer: DAUER.juryAuftritt, j, n });
    p.push({ typ: 'klein', dauer: DAUER.klein, j, n });
    for (const [punkte, k] of EINZELN) { const x = j.punkte.find(q => q.punkte === punkte); if (x) p.push({ typ: 'einzeln', dauer: DAUER[k], j, n, punkte, song: x.song }); }
  });
  const reihe = e.songs.slice().sort((a, b) => a.jury - b.jury || b.song.localeCompare(a.song, 'de'));
  p.push({ typ: 'teleStart', dauer: DAUER.teleStart });
  reihe.forEach((s, n) => p.push({ typ: 'tele', dauer: n >= reihe.length - 4 ? DAUER.teleSpannend : DAUER.tele, s, n, von: reihe.length }));
  p.push({ typ: 'ende', dauer: 0 });
  return p;
}
const showDauer = e => plan(e).reduce((t, x) => t + x.dauer, 0) + 2000;

// ---------- Die Show ----------
async function show(r, e, farben, demo, { live, start }) {
  const songs = e.songs;
  const stand = Object.fromEntries(songs.map(s => [s.song, 0]));
  const quali = r.qualifikanten || 0;
  if (!document.querySelector('.fw-ton')) document.body.append(tonKnopf('hs-ton'));
  main.innerHTML = `<section class="hs-buehne">
    <canvas class="hs-himmel" aria-hidden="true"></canvas>
    ${live ? '<p class="hs-live-ecke"><span class="hs-live">LIVE</span></p>' : ''}
    ${vollbildKnopf()}
    <div class="hs-kopf" aria-live="polite">
      <p class="hs-phase" id="hs-phase">${live && start > Date.now() ? 'Gleich geht\'s los …' : ''}</p>
      <h2 class="hs-wer" id="hs-wer">${live && start > Date.now() ? '🥁' : ''}</h2>
      <div class="hs-chips" id="hs-chips"></div>
    </div>
    <div class="hs-tafel" id="hs-tafel" role="list" aria-label="Punktetafel"></div>
    <ul class="hs-legende" id="hs-legende" aria-label="Legende">
      <li><span class="hs-l gold"></span>Goldener Hintergrund: steht gerade auf einem Qualifikationsplatz (Top ${r.qualifikanten || 0})</li>
      <li class="nur-fans"><span class="hs-l rose"></span>Rosé Rahmen: ist gerade dran</li>
      <li class="nur-fans"><span class="hs-l weiss"></span>Weißer Rahmen: hat die Fan-Punkte schon</li>
    </ul>
    <div class="hs-steuer">${live
      ? '<p class="meta">🔴 Live-Show – alle sehen gerade dasselbe. Danach kannst du sie dir jederzeit nochmal ansehen.</p>'
      : `<button class="btn btn-ghost btn-sm" type="button" id="hs-pause">⏸ Pause</button>
      <button class="btn btn-ghost btn-sm" type="button" id="hs-weiter">Weiter ▶</button>
      <button class="btn btn-ghost btn-sm" type="button" id="hs-ende">⏩ Zum Endergebnis</button>`}
    </div>
    <div class="hs-zwoelf" id="hs-zwoelf" hidden><p class="hs-z-jury"></p><p class="hs-z-zahl">12</p><p class="hs-z-text">Punkte gehen an</p><p class="hs-z-song"></p></div>
  </section>
  ${demo ? '<p class="hs-demo">🧪 Demo mit ausgedachten Punkten</p>' : ''}`;
  // Während der Show keine Raketen (lenkt ab) – Feuerwerk gibt's erst beim Endergebnis
  vollbildWechsel();
  const fw = ruhig ? null : feuerwerk(main.querySelector('.hs-himmel'), { rate: 0, ruhig: true });
  const tafel = $('hs-tafel'), phase = $('hs-phase'), wer = $('hs-wer'), chips = $('hs-chips'), zwoelf = $('hs-zwoelf');

  let fertig = false;
  const zeilen = {};
  for (const s of songs) {
    const z = document.createElement('div');
    z.className = 'hs-zeile'; z.setAttribute('role', 'listitem');
    z.innerHTML = `<span class="hs-platz"></span><span class="hs-feder" style="background:${esc(farben[s.album] || r.farbe || '#f3dc8c')}"></span>
      <span class="hs-song">${esc(s.song)}</span><span class="hs-neu"></span><span class="hs-summe">0</span>`;
    tafel.append(z); zeilen[s.song] = z;
  }
  const spalten = () => (innerWidth >= 900 && songs.length > 10) ? 2 : 1;
  // Handy: Tafel passt immer komplett auf den Bildschirm – Zeilen werden bei langen Listen flacher
  const zeilenHoehe = () => {
    if (innerWidth >= 700) return 46;
    const kopf = main.querySelector('.hs-kopf')?.offsetHeight || 120;
    const platz = innerHeight - kopf - (imVollbild() ? 120 : 200);
    return Math.max(19, Math.min(40, Math.floor(platz / songs.length)));
  };
  let endOrdnung = null;
  const ordnen = () => {
    const liste = endOrdnung || songs.slice().sort((a, b) => stand[b.song] - stand[a.song] || a.song.localeCompare(b.song, 'de'));
    const sp = spalten(), h = zeilenHoehe(), proSpalte = Math.ceil(liste.length / sp);
    tafel.style.height = proSpalte * h + 'px';
    tafel.style.setProperty('--zh', (h - 4) + 'px');
    liste.forEach((s, i) => {
      const z = zeilen[s.song], col = Math.floor(i / proSpalte), row = i % proSpalte;
      z.style.width = `calc(${100 / sp}% - ${sp > 1 ? 6 : 0}px)`;
      z.style.transform = `translate(calc(${col * 100}% + ${col * 12}px), ${row * h}px)`;
      z.querySelector('.hs-platz').textContent = i + 1;
      z.classList.toggle('vorne', i < quali && stand[s.song] > 0);
    });
  };
  addEventListener('resize', ordnen);
  ordnen();

  const vergeben = (song, p, sofort) => {
    if (fertig) return;
    stand[song] += p;
    const z = zeilen[song];
    z.querySelector('.hs-summe').textContent = stand[song];
    if (sofort) return;
    const neu = z.querySelector('.hs-neu');
    neu.textContent = p; neu.classList.remove('an'); void neu.offsetWidth; neu.classList.add('an');
    z.classList.remove('treffer'); void z.offsetWidth; z.classList.add('treffer');
    if (p === 12) z.classList.add('zwoelfer');
  };
  const neuWeg = () => { for (const z of Object.values(zeilen)) { z.querySelector('.hs-neu').classList.remove('an'); z.classList.remove('zwoelfer'); } };

  // ---- Ablauf als Schritte; tun(sofort) – sofort = ohne Animation (zum Aufholen, wer später dazukommt)
  const jurys = e.jurys.length;
  const enthuellen = async (titel, zahl, song, warten) => {   // großes „X Punkte gehen an …“
    zwoelf.querySelector('.hs-z-jury').textContent = titel;
    zwoelf.querySelector('.hs-z-zahl').textContent = zahl;
    zwoelf.querySelector('.hs-z-text').textContent = zahl === 1 ? 'Punkt geht an' : 'Punkte gehen an';
    zwoelf.querySelector('.hs-z-song').textContent = `„${song}“`;
    zwoelf.classList.toggle('klein', zahl < 12);
    zwoelf.hidden = false; zwoelf.classList.remove('an'); void zwoelf.offsetWidth; zwoelf.classList.add('an');
    trommelwirbel(1.45);
    setTimeout(() => tusch(zahl === 12), 1500);
    await pause(ruhig ? 900 : warten);
    zwoelf.hidden = true;
  };
  const schritte = plan(e).map(x => {
    if (x.typ === 'auftritt') return { dauer: x.dauer, tun: () => {
      neuWeg();
      phase.textContent = `Jury-Wertung ${x.n + 1} von ${jurys}`;
      wer.textContent = `Die Jury aus ${x.j.jury}`;
      chips.innerHTML = '<span class="hs-erkl">🎙️ Wir schalten zur Jury … Hier kommen ihre Punkte!</span>';
    } };
    if (x.typ === 'klein') return { dauer: x.dauer, tun: sofort => {
      neuWeg();
      phase.textContent = `Jury-Wertung ${x.n + 1} von ${jurys}`;
      wer.textContent = `Die Jury aus ${x.j.jury}`;
      const klein = x.j.punkte.filter(p => p.punkte <= 7).sort((a, b) => a.punkte - b.punkte);
      chips.innerHTML = klein.map(p => `<span><b>${p.punkte}</b> ${esc(p.song)}</span>`).join('');
      klein.forEach(p => vergeben(p.song, p.punkte, sofort));
      if (!sofort) ordnen();
    } };
    if (x.typ === 'einzeln') return { dauer: x.dauer, tun: async sofort => {
      if (fertig) return;
      if (sofort) { vergeben(x.song, x.punkte, true); return; }
      await enthuellen(`Jury ${x.j.jury}`, x.punkte, x.song, x.punkte === 12 ? 5200 : 4000);
      if (fertig) return;
      vergeben(x.song, x.punkte); ordnen();
      chips.insertAdjacentHTML('beforeend', `<span class="hs-gross"><b>${x.punkte}</b> ${esc(x.song)}</span>`);
    } };
    if (x.typ === 'teleStart') return { dauer: x.dauer, tun: () => {
      neuWeg();
      phase.textContent = 'Jetzt wird es spannend …';
      wer.textContent = '💛 Die Fan-Wertung';
      $('hs-legende').classList.add('fans');
      chips.innerHTML = '<span class="hs-erkl">Alle Stimmen der Fanwelt zusammen, egal aus welchem Bundesland – vom Song mit den wenigsten Jury-Punkten bis zum Spitzenreiter. Songs mit weißem Rahmen haben ihre Fan-Punkte schon.</span>';
    } };
    if (x.typ === 'tele') return { dauer: x.dauer, tun: async sofort => {
      if (fertig) return;
      neuWeg();
      phase.textContent = `Fan-Wertung · ${x.n + 1} von ${x.von}`;
      $('hs-legende').classList.add('fans');
      wer.textContent = `„${x.s.song}“`;
      if (sofort) { chips.innerHTML = `<span class="hs-tele"><b>${x.s.tele}</b> Punkte von den Fans</span>`; vergeben(x.s.song, x.s.tele, true); zeilen[x.s.song].classList.add('fans-fertig'); return; }
      chips.innerHTML = '<span class="hs-tele hs-trommel">🥁 Die Fans vergeben …</span>';
      zeilen[x.s.song].classList.add('dran');
      const warten = ruhig ? 600 : (x.n >= x.von - 4 ? 4500 : 2600);
      trommelwirbel(warten / 1000);
      await pause(warten);
      tusch(x.n === x.von - 1);
      zeilen[x.s.song].classList.remove('dran');
      if (fertig) return;
      chips.innerHTML = `<span class="hs-tele"><b>${x.s.tele}</b> Punkte von den Fans</span>`;
      vergeben(x.s.song, x.s.tele); ordnen();
      zeilen[x.s.song].classList.add('fans-fertig');
    } };
    return { dauer: 0, tun: () => finale() };
  });


  const finale = () => {
    neuWeg();
    zwoelf.hidden = true;
    for (const s of songs) { stand[s.song] = s.gesamt; zeilen[s.song].querySelector('.hs-summe').textContent = s.gesamt; }
    endOrdnung = songs.slice().sort((a, b) => a.platz - b.platz);
    ordnen();
    const weiter = endOrdnung.filter(s => s.weiter);
    for (const s of songs) { zeilen[s.song].classList.toggle('qualifiziert', !!s.weiter); zeilen[s.song].classList.toggle('raus', !s.weiter); zeilen[s.song].classList.remove('vorne'); }
    phase.textContent = r.art === 'finale' ? 'Der Lieblingssong der Fanwelt 2027' : 'Das Ergebnis';
    wer.textContent = r.art === 'finale' ? `🏆 „${weiter[0]?.song || ''}“` : `${weiter.length === 1 ? 'Dieser Song zieht' : `Diese ${weiter.length} Songs ziehen`} weiter! 🎉`;
    chips.innerHTML = weiter.map(s => `<span class="hs-quali">✓ ${esc(s.song)}</span>`).join('');
    main.querySelector('.hs-live-ecke')?.remove();
    $('hs-legende').innerHTML = `<li><span class="hs-l gold"></span>${r.art === 'finale' ? 'Sieger' : 'Qualifiziert für die nächste Runde'}</li>`;
    main.querySelector('.hs-steuer').innerHTML = `<a class="btn" href="song-contest.html#runde">Zum Song Contest</a><button class="btn btn-ghost" type="button" id="hs-nochmal">↺ Nochmal ansehen</button>`;
    $('hs-nochmal').onclick = () => show(r, e, farben, demo, { live: false });
    fw?.finale(8);
    musikFinale();
    showLaeuft = false;
    fertig = true;
  };

  showLaeuft = true;
  if (feuerwerkTon()) musikStart();
  let i = 0;
  if (live) {
    // ---- LIVE: jeder Schritt hat eine feste Uhrzeit ab Showbeginn – so sehen alle dasselbe
    const ab = []; let t = 0;
    for (const s of schritte) { ab.push(t); t += s.dauer; }
    // wer zu spät kommt: Verpasstes ohne Animation nachholen
    const verpasst = Date.now() - start;
    if (verpasst > 0) {
      tafel.classList.add('ohne-anim');
      while (i < schritte.length - 1 && ab[i + 1] <= verpasst) await schritte[i++].tun(true);
      ordnen(); void tafel.offsetWidth;
      tafel.classList.remove('ohne-anim');
    }
    const takt = async () => {
      while (!fertig && i < schritte.length && Date.now() - start >= ab[i]) await schritte[i++].tun(false);
      if (!fertig && i < schritte.length) setTimeout(takt, Math.max(50, Math.min(500, start + ab[i] - Date.now())));
    };
    if (verpasst < 0) await pause(-verpasst);
    takt();
    return;
  }

  // ---- Wiederholung: läuft automatisch, mit Pause/Weiter/Überspringen
  let pausiert = false, warte = null;
  const naechster = async () => {
    if (fertig || i >= schritte.length) return;
    clearTimeout(warte);
    const s = schritte[i++];
    await s.tun(false);
    if (!fertig && !pausiert) warte = setTimeout(naechster, ruhig ? Math.min(s.dauer, 1500) : s.dauer);
  };
  $('hs-pause').onclick = e2 => { pausiert = !pausiert; e2.currentTarget.textContent = pausiert ? '▶ Weiterlaufen' : '⏸ Pause'; if (!pausiert) naechster(); else clearTimeout(warte); };
  $('hs-weiter').onclick = () => { clearTimeout(warte); naechster(); };
  $('hs-ende').onclick = () => { clearTimeout(warte); i = schritte.length; finale(); };
  main.querySelector('.hs-buehne').scrollIntoView({ behavior: ruhig ? 'auto' : 'smooth', block: 'start' });
  await pause(700);
  naechster();
}
