// 🧩 WIR RÄTSELN – Das Tageswort (update-142)
// Das Lösungswort kennt nur der Server. Der Browser schickt jeden Versuch und bekommt nur die Farben zurück.
import { supabase, initLayout, esc, msgHtml } from '../app.js';

const root = document.getElementById('raetseln');
const { profile } = await initLayout({ requireLogin: true });

const ZEICHEN = { R: '✓', P: '↔', N: '' };
const HERZ = { R: '💛', P: '🩷', N: '🖤' };
const EINST_KEY = 'fanwelt-raetseln';
let einst = { schema: 'fanwelt', ruhig: false, anonym: false };
try { einst = { ...einst, ...JSON.parse(localStorage.getItem(EINST_KEY) || '{}') }; } catch {}
const speichernEinst = () => { try { localStorage.setItem(EINST_KEY, JSON.stringify(einst)); } catch {} };

let st = null, eingabe = '', sendet = false, versatz = 0, uhr = null;
const zeit = ms => { const s = Math.max(0, Math.floor(ms / 1000)); return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`; };
const datumText = d => new Date(d + 'T12:00:00').toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
const jetzt = () => Date.now() + versatz;

function toast(text) {
  document.querySelector('.wr-toast')?.remove();
  const t = document.createElement('div'); t.className = 'wr-toast'; t.setAttribute('role', 'status'); t.textContent = text;
  document.body.append(t); setTimeout(() => t.remove(), 1900);
}

async function laden() {
  const { data, error } = await supabase.rpc('raetsel_status');
  if (error) { root.innerHTML = msgHtml(/raetsel_status|schema cache|does not exist/i.test(error.message) ? 'WIR RÄTSELN ist gleich für dich da – bitte versuch es in einem Moment noch einmal.' : error.message, 'warn'); return; }
  st = data; versatz = st.jetzt ? new Date(st.jetzt).getTime() - Date.now() : 0;
  zeichnen();
}

// Logo: „Wir“ + Spielsteine R Ä T S E L N + HELENE FISCHER FANWELT (Steine drehen sich nur beim ersten Aufbau ein)
let logoAnim = true;
function logoHtml() {
  const farben = 'GPGNGPG';
  const steine = [...'RÄTSELN'].map((z, i) => `<span class="wl-s wl-${farben[i]}" style="--i:${i}" aria-hidden="true">${z}</span>`).join('');
  const h = `<div class="wl${logoAnim ? ' wl-an' : ''}" role="heading" aria-level="1" aria-label="Wir rätseln – Helene Fischer Fanwelt">
    <div class="wl-wir" aria-hidden="true">Wir</div><div class="wl-reihe">${steine}</div>
    <div class="wl-fw" aria-hidden="true">HELENE FISCHER <span>FANWELT</span></div></div>`;
  logoAnim = false;
  return h;
}

function kopf() {
  return `<header class="wr-kopf">
    <div class="wr-knoepfe-oben"><button type="button" data-statistik aria-label="Meine Statistik">📊</button><button type="button" data-einst aria-label="Einstellungen">⚙︎</button></div>
    ${logoHtml()}
    ${st?.nr ? `<div class="wr-meta">Rätsel #${String(st.nr).padStart(3, '0')} · ${esc(datumText(st.datum))}</div>` : ''}
  </header>
  ${st?.admin && !st.aktiv ? '<div class="wr-hinweis">👀 Vorschau nur für Admins – WIR RÄTSELN ist noch nicht freigeschaltet.</div>' : ''}`;
}

function countdownHtml() {
  return `<div class="wr-karte" style="text-align:center"><div class="wr-k-titel">Nächstes Tageswort in</div>
    <div class="wr-cd" role="timer" data-cd><div><b>–</b><small>STD</small></div><div><b>–</b><small>MIN</small></div><div><b>–</b><small>SEK</small></div></div></div>`;
}

function belohnungHtml() {
  const b = st.belohnung || {};
  return `<div class="wr-karte"><div class="wr-k-titel">✦ Deine Belohnungen</div>
    <p style="margin:0">Gelöst <b>+${b.geloest} ✦</b> · im 1. Versuch <b>+${b.erster} ✦</b> · in bis zu 3 Versuchen <b>+${b.drei} ✦</b><br>
    Tagesplätze 1–3: <b>+${b.platz1} / +${b.platz2} / +${b.platz3} ✦</b> · mitgerätselt ohne Lösung <b>+${b.teilnahme} ✦</b></p>
    <p class="meta" style="margin:.4rem 0 0">Sternenstaub ✦ landet in deinem Sammelalbum und zählt in der Hall of Fame.</p></div>`;
}

function rasterHtml(versuche, laenge, aktiv) {
  let h = '';
  for (let r = 0; r < 6; r++) {
    const v = versuche[r];
    h += `<div class="wr-reihe" data-reihe="${r}">`;
    for (let i = 0; i < laenge; i++) {
      if (v) { const e = v.ergebnis[i]; h += `<div class="wr-feld ${e}" aria-label="${esc(v.wort[i])} ${e === 'R' ? 'richtig' : e === 'P' ? 'an anderer Stelle' : 'nicht enthalten'}">${esc([...v.wort][i])}<i>${ZEICHEN[e]}</i></div>`; }
      else if (aktiv && r === versuche.length) { const z = [...eingabe][i] || ''; h += `<div class="wr-feld${z ? ' voll' : ''}">${esc(z)}</div>`; }
      else h += '<div class="wr-feld"></div>';
    }
    h += '</div>';
  }
  return `<div class="wr-raster" role="grid" aria-label="Spielfeld">${h}</div>`;
}

function tastenStatus(versuche) {
  const rang = { R: 3, P: 2, N: 1 }, s = {};
  for (const v of versuche) [...v.wort].forEach((z, i) => { const e = v.ergebnis[i]; if (!s[z] || rang[e] > rang[s[z]]) s[z] = e; });
  return s;
}

function tastaturHtml(versuche) {
  const s = tastenStatus(versuche);
  const reihe = (z, extra = '') => `<div>${extra.startsWith('L') ? '<button type="button" class="wr-taste gross" data-taste="ENTER">PRÜFEN</button>' : ''}${[...z].map(b => `<button type="button" class="wr-taste ${s[b] || ''}" data-taste="${b}">${b}</button>`).join('')}${extra.endsWith('R') ? '<button type="button" class="wr-taste gross" data-taste="BACK" aria-label="Löschen">⌫</button>' : ''}</div>`;
  return `<div class="wr-tastatur" aria-label="Bildschirmtastatur">${reihe('QWERTZUIOPÜ')}${reihe('ASDFGHJKLÖÄ')}${reihe('YXCVBNM', 'LR')}</div>`;
}

// ❓ Kurze, verständliche Spielanleitung (aufklappbar)
const anleitung = (offen = false) => `<details class="wr-anleitung"${offen ? ' open' : ''}><summary>❓ So funktioniert's</summary>
  <ol>
    <li><strong>Gesucht ist ein Wort</strong> rund um Helene und die Fanwelt. Das Thema und die Anzahl der Buchstaben stehen über den Kästchen.</li>
    <li><strong>Tipp einfach irgendein Wort</strong> mit genau so vielen Buchstaben ein und drück auf <em>Enter</em> bzw. <em>↵</em>. Es muss nicht gleich das richtige sein – jedes Wort hilft dir weiter.</li>
    <li><strong>Jetzt färben sich die Buchstaben:</strong><br>
      <span class="wr-a-f" style="background:var(--r);color:var(--r-text)">✓</span> Buchstabe ist im Wort und steht schon an der richtigen Stelle<br>
      <span class="wr-a-f" style="background:var(--p);color:var(--p-text)">↔</span> Buchstabe ist im Wort, aber an einer anderen Stelle<br>
      <span class="wr-a-f" style="background:var(--n);color:var(--n-text)"> </span> Buchstabe kommt im Wort nicht vor</li>
    <li><strong>Mit diesen Hinweisen rätst du weiter.</strong> Du hast 6 Versuche. Haben alle Kästchen ein ✓, hast du das Wort gefunden! 🎉</li>
    <li>Jeden Tag um Mitternacht gibt es ein neues Wort. Die Zeit läuft erst ab deinem Klick auf „Tagesrätsel starten“. Fürs Lösen bekommst du Sternenstaub ✦ fürs Sammelalbum.</li>
  </ol></details>`;
const legende = `<div class="wr-legende"><span><b style="background:var(--r)"></b>✓ richtig</span><span><b style="background:var(--p)"></b>↔ andere Stelle</span><span><b style="background:var(--n)"></b>nicht enthalten</span></div>`;

async function ranglisteHtml() {
  const { data } = await supabase.rpc('raetsel_rangliste');
  if (!data) return '';
  const li = (data.liste || []).slice(0, 10).map(r => `<li class="${r.ich ? 'ich' : ''}"><span>${r.platz === 1 ? '🥇' : r.platz === 2 ? '🥈' : r.platz === 3 ? '🥉' : r.platz + '.'} ${esc(r.name)}</span><span>${r.versuche} · ${zeit(r.dauer_ms)}</span></li>`).join('');
  return `<div class="wr-karte"><div class="wr-k-titel">🏆 Rangliste heute · ${data.endgueltig ? 'endgültig' : 'vorläufig'}</div>
    ${li ? `<ol class="wr-rang">${li}</ol>` : '<p class="meta" style="margin:0">Noch hat niemand gelöst – vielleicht bist du heute die oder der Erste? ✨</p>'}
    <p class="meta" style="margin:.4rem 0 0">${data.teilnehmer} ${data.teilnehmer === 1 ? 'Fan rätselt' : 'Fans rätseln'} heute mit. Gewertet wird die schnellste Zeit ab dem eigenen Start – bei Gleichstand zählen weniger Versuche. Die Rangliste wird um Mitternacht endgültig.</p></div>`;
}

async function zeichnen() {
  clearInterval(uhr);
  const wr = `wr${einst.schema === 'klassisch' ? ' klassisch' : ''}${einst.ruhig ? ' ruhig' : ''}`;
  if (st.aktiv === false && !st.admin) {
    root.innerHTML = `<section class="${wr}">${kopf()}<div class="wr-karte" style="text-align:center"><p style="font-size:2.4rem;margin:.2rem 0">🧩</p>
      <p><strong>Bald geht's los!</strong> Jeden Tag ein neues Wort rund um Helene und die Fanwelt – sechs Versuche, eine Rangliste und Sternenstaub für dein Sammelalbum.</p></div></section>`;
    return knoepfeOben();
  }
  if (st.kein_raetsel) {
    root.innerHTML = `<section class="${wr}">${kopf()}<div class="wr-karte" style="text-align:center"><p><strong>Heute gibt es kein Tageswort.</strong></p>
      ${st.naechstes ? `<p class="meta">Das nächste Rätsel erscheint am ${esc(datumText(st.naechstes))}.</p>` : ''}</div>${countdownHtml()}</section>`;
    countdown(); return knoepfeOben();
  }
  const s = st.spiel, laenge = st.laenge;
  if (!s) {
    root.innerHTML = `<section class="${wr}">${kopf()}
      <div class="wr-raster" aria-hidden="true"><div class="wr-reihe">${'<div class="wr-feld"></div>'.repeat(laenge)}</div></div>
      <div class="wr-meta">Gesucht: <strong>${laenge} Buchstaben</strong>${st.kategorie ? ` · Thema: <strong>${esc(st.kategorie)}</strong>` : ''} · 6 Versuche</div>
      ${anleitung(true)}
      <button type="button" class="btn wr-start" data-start>✨ Tagesrätsel starten</button>
      <div class="meta">Die Zeit läuft erst ab deinem Klick.</div>
      <div class="wr-optionen">
        <label><input type="checkbox" id="wr-anonym" ${einst.anonym ? 'checked' : ''}> In der Rangliste als „Anonymer Fan“ erscheinen</label>
        <label><input type="checkbox" id="wr-ausser"> Heute außer Wertung spielen (keine Rangliste)</label>
      </div>
      ${await ranglisteHtml()}${belohnungHtml()}${countdownHtml()}</section>`;
    root.querySelector('[data-start]').addEventListener('click', starten);
    countdown(); return knoepfeOben();
  }
  const fertig = !!s.beendet_am;
  root.innerHTML = `<section class="${wr}">${kopf()}
    ${fertig ? '' : `<div class="wr-timer" aria-live="off">⏱ <span data-uhr>${zeit(jetzt() - new Date(s.gestartet_am))}</span> · Versuch ${Math.min(6, s.anzahl + 1)} von 6</div>`}
    ${fertig ? '' : `<div class="wr-meta wr-thema">${st.kategorie ? `Thema: <strong>${esc(st.kategorie)}</strong> · ` : ''}Gesucht: ein Wort mit <strong>${laenge} Buchstaben</strong>${s.anzahl ? '' : ' – tippe einfach ein passendes Wort ein, die Farben zeigen dir, wie nah du dran bist'}</div>`}
    ${rasterHtml(s.versuche, laenge, !fertig)}${legende}${fertig ? '' : anleitung(!s.anzahl)}
    ${fertig ? await endeHtml() : tastaturHtml(s.versuche)}
    ${fertig ? (await ranglisteHtml()) + countdownHtml() : ''}</section>`;
  if (!fertig) {
    uhr = setInterval(() => { const u = root.querySelector('[data-uhr]'); if (u) u.textContent = zeit(jetzt() - new Date(s.gestartet_am)); }, 500);
    root.querySelector('.wr-tastatur').addEventListener('click', e => { const b = e.target.closest('[data-taste]'); if (b) taste(b.dataset.taste); });
  } else {
    root.querySelector('[data-teilen]')?.addEventListener('click', teilen);
    countdown();
  }
  knoepfeOben();
}

async function endeHtml() {
  const s = st.spiel;
  let funken = '';
  if (s.geloest && !einst.ruhig) for (let i = 0; i < 24; i++) funken += `<i style="left:${Math.random() * 100}%;top:${Math.random() * 100}%;animation-delay:${(Math.random() * 2).toFixed(2)}s"></i>`;
  return `<div class="wr-ende">${s.geloest ? `<div class="wr-funken" aria-hidden="true">${funken}</div>` : ''}
    <div class="wr-gross">${s.geloest ? (s.anzahl === 1 ? 'Volltreffer!' : 'Wortmagie!') : 'Schade!'}</div>
    <div class="wr-wort">${esc(st.loesung || '')}</div>
    ${s.geloest ? `<div class="wr-zahlen"><div><b>${s.anzahl}/6</b><small>VERSUCHE</small></div><div><b>${zeit(s.dauer_ms)}</b><small>ZEIT</small></div><div><b>+${st.sternenstaub || 0} ✦</b><small>STERNENSTAUB</small></div></div>`
      : `<p>Diesmal hat es nicht geklappt – morgen gibt es ein neues Wort! 💛${st.sternenstaub ? ` Fürs Mitmachen gibt es trotzdem <b>+${st.sternenstaub} ✦</b>.` : ''}</p>`}
    ${s.ausser_wertung ? '<p class="meta">Heute außer Wertung gespielt.</p>' : ''}
    ${st.info ? `<div class="wr-gewusst">💡 <strong>Gewusst?</strong> ${esc(st.info)}</div>` : ''}
    <div class="actions" style="justify-content:center"><button type="button" class="btn" data-teilen>Ergebnis teilen</button></div>
  </div>`;
}

function teilen() {
  const s = st.spiel;
  const text = `WIR RÄTSELN – Fanwelt-Rätsel #${String(st.nr).padStart(3, '0')}\n${s.geloest ? `Gelöst in ${s.anzahl} von 6 Versuchen` : 'Diesmal nicht gelöst'}\n\n`
    + s.versuche.map(v => [...v.ergebnis].map(e => HERZ[e]).join('')).join('\n')
    + `${s.geloest ? `\n\nMeine Zeit: ${zeit(s.dauer_ms)} Minuten` : ''}\n\nRätsel mit auf helene-fanwelt.de 💛`;
  if (navigator.share && matchMedia('(pointer: coarse)').matches) navigator.share({ text }).catch(() => {});
  else navigator.clipboard?.writeText(text).then(() => toast('Ergebnis kopiert – jetzt einfügen und teilen! 💛'), () => toast(text));
}

async function starten(e) {
  e.currentTarget.disabled = true;
  einst.anonym = !!document.getElementById('wr-anonym')?.checked; speichernEinst();
  const { data, error } = await supabase.rpc('raetsel_starten', { p_anonym: einst.anonym, p_ausser_wertung: !!document.getElementById('wr-ausser')?.checked });
  if (error) { toast(error.message); e.currentTarget.disabled = false; return; }
  st = data; eingabe = ''; zeichnen();
}

function aktuelleReihe() { return root.querySelector(`[data-reihe="${st.spiel.versuche.length}"]`); }
function reiheAktualisieren() {
  const r = aktuelleReihe(); if (!r) return;
  const z = [...eingabe];
  r.querySelectorAll('.wr-feld').forEach((f, i) => { f.textContent = z[i] || ''; f.classList.toggle('voll', !!z[i]); });
}

async function taste(k) {
  if (!st?.spiel || st.spiel.beendet_am || sendet) return;
  const laenge = st.laenge;
  if (k === 'BACK') { eingabe = [...eingabe].slice(0, -1).join(''); return reiheAktualisieren(); }
  if (k === 'ENTER') {
    if ([...eingabe].length !== laenge) { aktuelleReihe()?.classList.add('wackeln'); setTimeout(() => aktuelleReihe()?.classList.remove('wackeln'), 500); return toast(`Das Wort hat ${laenge} Buchstaben.`); }
    sendet = true;
    const { data, error } = await supabase.rpc('raetsel_raten', { p_wort: eingabe });
    sendet = false;
    if (error) return toast('Das hat nicht geklappt – bitte nochmal versuchen.');
    if (!data.ok) {
      const r = aktuelleReihe(); r?.classList.add('wackeln'); setTimeout(() => r?.classList.remove('wackeln'), 500);
      if (data.grund === 'unbekannt') return toast('Dieses Wort kennen wir leider nicht.');
      if (data.grund === 'zu_schnell') return toast('Nicht so schnell 😉');
      if (data.grund === 'beendet') return laden();
      return toast('Bitte prüfe deine Eingabe.');
    }
    const reiheNr = st.spiel.versuche.length;
    st = data; eingabe = '';
    await zeichnen();
    if (!einst.ruhig) root.querySelectorAll(`[data-reihe="${reiheNr}"] .wr-feld`).forEach((f, i) => { f.style.animationDelay = `${i * 0.12}s`; f.classList.add('drehen'); });
    if (st.spiel.beendet_am) setTimeout(() => root.querySelector('.wr-ende')?.scrollIntoView({ behavior: einst.ruhig ? 'auto' : 'smooth', block: 'center' }), 600);
    return;
  }
  if (/^[A-ZÄÖÜ]$/.test(k) && [...eingabe].length < laenge) { eingabe += k; reiheAktualisieren(); }
}

document.addEventListener('keydown', e => {
  if (e.ctrlKey || e.metaKey || e.altKey || document.querySelector('.wr-dialog')) return;
  if (e.target.closest?.('input, textarea, select')) return;
  if (e.key === 'Enter') { e.preventDefault(); taste('ENTER'); }
  else if (e.key === 'Backspace') { e.preventDefault(); taste('BACK'); }
  else if (/^[a-zäöüA-ZÄÖÜ]$/.test(e.key)) taste(e.key.toUpperCase());
});

function countdown() {
  const box = root.querySelector('[data-cd]'); if (!box || !st.mitternacht) return;
  const ziel = new Date(st.mitternacht).getTime(), b = box.querySelectorAll('b');
  const tick = () => {
    let r = Math.max(0, ziel - jetzt());
    if (r === 0) { clearInterval(t); setTimeout(laden, 1500); }
    [36e5, 6e4, 1e3].forEach((x, i) => { const v = Math.floor(r / x); r -= v * x; b[i].textContent = String(v).padStart(2, '0'); });
  };
  tick(); const t = setInterval(tick, 1000);
}

function dialog(html) {
  const d = document.createElement('div'); d.className = 'wr-dialog'; d.innerHTML = `<div role="dialog" aria-modal="true">${html}<div class="actions" style="justify-content:flex-end"><button type="button" class="btn btn-ghost" data-zu>Schließen</button></div></div>`;
  document.body.append(d);
  d.addEventListener('click', e => { if (e.target === d || e.target.closest('[data-zu]')) d.remove(); });
  return d;
}

function knoepfeOben() {
  root.querySelector('[data-einst]')?.addEventListener('click', () => {
    const d = dialog(`<h2>⚙︎ Einstellungen</h2>
      <p><strong>Farben</strong></p>
      <label style="display:block;margin:.3rem 0"><input type="radio" name="schema" value="fanwelt" ${einst.schema !== 'klassisch' ? 'checked' : ''}> Fanwelt: Gold ✓ · Rosé ↔ · Grau</label>
      <label style="display:block;margin:.3rem 0"><input type="radio" name="schema" value="klassisch" ${einst.schema === 'klassisch' ? 'checked' : ''}> Klassisch: Grün ✓ · Gold ↔ · Grau</label>
      <p style="margin-top:1rem"><label><input type="checkbox" id="wr-ruhig" ${einst.ruhig ? 'checked' : ''}> Animationen ausschalten</label></p>`);
    d.addEventListener('change', () => {
      einst.schema = d.querySelector('[name="schema"]:checked').value; einst.ruhig = d.querySelector('#wr-ruhig').checked; speichernEinst();
      const w = root.querySelector('.wr'); w?.classList.toggle('klassisch', einst.schema === 'klassisch'); w?.classList.toggle('ruhig', einst.ruhig);
    });
  });
  root.querySelector('[data-statistik]')?.addEventListener('click', async () => {
    const { data: s } = await supabase.rpc('raetsel_statistik');
    if (!s) return;
    const max = Math.max(1, ...(s.verteilung || []));
    dialog(`<h2>📊 Meine Statistik</h2>
      <div class="wr-statgitter">
        <div><b>${s.gespielt}</b><small>gespielt</small></div><div><b>${s.gespielt ? Math.round(s.geloest / s.gespielt * 100) : 0} %</b><small>gelöst</small></div><div><b>${s.serie}</b><small>Serie 🔥</small></div>
        <div><b>${s.laengste_serie}</b><small>längste Serie</small></div><div><b>${s.bestzeit_ms ? zeit(s.bestzeit_ms) : '–'}</b><small>Bestzeit</small></div><div><b>${s.schnitt_versuche ?? '–'}</b><small>Ø Versuche</small></div>
        <div><b>${s.tagessiege}</b><small>Tagessiege 🥇</small></div><div><b>${s.top3}</b><small>Top 3</small></div><div><b>${s.sternenstaub} ✦</b><small>Sternenstaub</small></div>
      </div>
      <p><strong>Gelöst im …</strong></p>
      <div class="wr-balken">${(s.verteilung || []).map((n, i) => `<div>${i + 1}. Versuch <span style="width:${Math.max(8, n / max * 100)}%">${n}</span></div>`).join('')}</div>`);
  });
}

root.innerHTML = '<p class="meta" style="text-align:center">Lade das Tageswort …</p>';
laden();
document.addEventListener('visibilitychange', () => { if (!document.hidden && st?.spiel && !st.spiel.beendet_am) laden(); });
