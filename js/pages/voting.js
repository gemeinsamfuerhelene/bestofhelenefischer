/**
 * Fan-Voting „Deine Top 3“ – öffentlich sichtbar, abstimmen nur für Mitglieder.
 * Platz 1 = 3 Punkte, Platz 2 = 2, Platz 3 = 1. Kein Zwischenstand:
 * Das Ergebnis liefert die Datenbank erst nach dem Ende.
 */
import { supabase, initLayout, configured, esc, msgHtml, deFehler } from '../app.js';

const { user } = await initLayout({ requireLogin: false });
const inhalt = document.getElementById('inhalt');
const PUNKTE = [3, 2, 1];

const datumZeit = d => new Date(d).toLocaleString('de-DE', { weekday: 'long', day: '2-digit', month: 'long', hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Berlin' }) + ' Uhr';

/** Welches Voting zeigen? Laufendes > nächstes > zuletzt beendetes */
function waehle(liste) {
  const jetzt = Date.now();
  const t = v => [new Date(v.start_am).getTime(), new Date(v.ende_am).getTime()];
  return liste.find(v => { const [s, e] = t(v); return s <= jetzt && jetzt < e; })
    || liste.filter(v => t(v)[0] > jetzt).sort((a, b) => t(a)[0] - t(b)[0])[0]
    || liste.filter(v => t(v)[1] <= jetzt).sort((a, b) => t(b)[1] - t(a)[1])[0];
}

const kopf = (v, status) => `<header class="vt-kopf">
  <p class="eyebrow">Fan-Voting${status === 'laeuft' ? ' · Jetzt abstimmen' : status === 'vor' ? ' · Demnächst' : ' · Ergebnis'}</p>
  <h1 class="fb-titel">${esc(v.titel)}</h1>
  <p class="vt-intro">${v.beschreibung ? esc(v.beschreibung) : 'Welche Songs aus dem neuen Album berühren dich am meisten? Wähle deine persönliche Top 3 – am Ende küren wir gemeinsam die Top 20 der Fans.'}</p>
</header>`;

function countdownHtml(ziel, text) {
  return `<div class="vt-countdown-box">
    <p class="vt-countdown-text">${text}</p>
    <div class="intro-countdown vt-countdown" data-ziel="${new Date(ziel).getTime()}" role="timer" aria-live="off">
      <div><span class="zahl" data-t="d">0</span><span class="label">Tage</span></div>
      <div><span class="zahl" data-t="h">00</span><span class="label">Stunden</span></div>
      <div><span class="zahl" data-t="m">00</span><span class="label">Minuten</span></div>
      <div><span class="zahl" data-t="s">00</span><span class="label">Sekunden</span></div>
    </div>
  </div>`;
}
function countdownStarten() {
  const box = inhalt.querySelector('.vt-countdown');
  if (!box) return;
  const ziel = +box.dataset.ziel;
  const tick = () => {
    let r = Math.max(0, Math.floor((ziel - Date.now()) / 1000));
    if (r === 0) { clearInterval(iv); setTimeout(() => location.reload(), 1500); }
    const w = { d: Math.floor(r / 86400), h: Math.floor(r % 86400 / 3600), m: Math.floor(r % 3600 / 60), s: r % 60 };
    for (const [k, n] of Object.entries(w)) box.querySelector(`[data-t="${k}"]`).textContent = k === 'd' ? n : String(n).padStart(2, '0');
  };
  const iv = setInterval(tick, 1000);
  tick();
}

const regeln = `<ul class="vt-regeln">
  <li><span class="vt-punkt">3</span> Punkte für deinen Platz 1</li>
  <li><span class="vt-punkt">2</span> Punkte für Platz 2</li>
  <li><span class="vt-punkt">1</span> Punkt für Platz 3</li>
</ul>`;

if (!configured) inhalt.innerHTML = msgHtml('Die Seite ist noch nicht eingerichtet.', 'warn');
else {
  const { data: liste, error } = await supabase.from('votings').select('*');
  const gewuenscht = Number(new URLSearchParams(location.search).get('id')) || null;   // ?id=… → Voting aus dem Archiv
  const v = error ? null : ((liste || []).find(x => x.id === gewuenscht && Date.now() >= new Date(x.ende_am)) || waehle(liste || []));
  if (!v) {
    inhalt.innerHTML = `<header class="vt-kopf"><p class="eyebrow">Fan-Voting</p><h1 class="fb-titel">Fan-<span class="schrift">Voting</span></h1>
      <p class="vt-intro">Gerade läuft kein Voting. Schau bald wieder vorbei – das nächste kommt bestimmt!</p></header>`;
  } else {
    const jetzt = Date.now();
    const status = jetzt < new Date(v.start_am) ? 'vor' : jetzt < new Date(v.ende_am) ? 'laeuft' : 'vorbei';
    if (status === 'vorbei') await ergebnisZeigen(v);
    else await abstimmungZeigen(v, status);
    archivAnhaengen(liste || [], v);
  }
}

// ---------------------------------------------------------------------
async function abstimmungZeigen(v, status) {
  if (!user) return gastAnsicht(v, status);
  const { data: songs } = await supabase.rpc('voting_songs', { p_voting: v.id });
  const liste = (songs || []).map(s => s.song);
  let wahl = [null, null, null];
  let gespeichert = false;
  if (user && status === 'laeuft') {
    const { data: meine } = await supabase.from('voting_stimmen').select('platz1,platz2,platz3').eq('voting_id', v.id).maybeSingle();
    if (meine) { wahl = [meine.platz1, meine.platz2, meine.platz3]; gespeichert = true; }
  }
  const abgegeben = !!user && status === 'laeuft' && gespeichert;   // Stimme ist endgültig
  const darf = !!user && status === 'laeuft' && !gespeichert;

  inhalt.innerHTML = `${kopf(v, status)}
    ${status === 'vor'
      ? countdownHtml(v.start_am, `Das Voting startet am <strong>${datumZeit(v.start_am)}</strong>`)
      : countdownHtml(v.ende_am, `Abstimmen bis <strong>${datumZeit(v.ende_am)}</strong>`)}
    <div class="vt-raster">
      <section class="vt-wahl card" aria-labelledby="vt-wahl-titel">
        <h2 id="vt-wahl-titel">Deine Top 3</h2>
        ${regeln}
        <ol class="vt-plaetze">${[0, 1, 2].map(i => `<li class="vt-platz" data-platz="${i}">
          <span class="vt-platz-nr">${i + 1}</span>
          <span class="vt-platz-song"></span>
          <span class="vt-platz-pkt">${PUNKTE[i]} P.</span>
          <button class="vt-weg" type="button" aria-label="Platz ${i + 1} leeren" hidden>×</button></li>`).join('')}</ol>
        <div class="msg" aria-live="polite"></div>
        ${darf ? `<div class="actions vt-aktionen">
            <button class="btn" type="button" id="vt-senden" disabled>Stimme abgeben</button>
          </div>
          <p class="meta vt-hinweis"><strong>Wichtig:</strong> Deine Stimme ist endgültig – nach dem Abgeben kannst du sie nicht mehr ändern. Den Zwischenstand sieht niemand, das Ergebnis gibt's erst nach dem Voting.</p>`
          : abgegeben ? `<div class="vt-abgegeben">${msgHtml('Danke! Deine Stimme ist abgegeben. 🤍 Das Ergebnis gibt es nach dem Ende des Votings.', 'success')}</div>`
          : status === 'vor'
            ? `<p class="meta vt-hinweis">Sobald das Voting startet, kannst du hier deine drei Lieblingssongs wählen.${user ? '' : ' Abstimmen können alle registrierten Mitglieder.'}</p>`
            : `<div class="vt-gast"><p><strong>Abstimmen können alle registrierten Mitglieder.</strong> Die Anmeldung ist kostenlos und dauert nur eine Minute.</p>
               <div class="actions"><a class="btn" href="login.html#registrieren">Kostenlos registrieren</a><a class="btn btn-ghost" href="login.html">Anmelden</a></div></div>`}
      </section>
      <section class="vt-songs" aria-labelledby="vt-songs-titel">
        <h2 id="vt-songs-titel">${liste.length} Songs zur Auswahl</h2>
        ${liste.length ? `<p class="meta">${darf ? 'Tippe auf einen Song, um ihn auf den nächsten freien Platz zu setzen. Nochmal tippen entfernt ihn.' : 'Alle Songs aus dem Album:'}</p>
          <ul class="vt-liste">${liste.map((s, i) => `<li><button class="vt-song" type="button" data-song="${esc(s)}"${darf ? '' : ' disabled'}>
            <span class="vt-song-nr">${String(i + 1).padStart(2, '0')}</span><span class="vt-song-name">${esc(s)}</span><span class="vt-song-platz" aria-hidden="true"></span></button></li>`).join('')}</ul>`
          : msgHtml('Die Songliste ist noch leer. (Admin: Bitte in der Diskografie die Titelliste des Albums eintragen.)', 'warn')}
      </section>
    </div>`;
  countdownStarten();
  if (darf) inhalt.insertAdjacentHTML('beforeend', `<div class="vt-leiste" aria-hidden="true">
      <span class="vt-leiste-text"></span><button class="btn btn-small" type="button">Zur Auswahl ↑</button></div>`);

  const msg = inhalt.querySelector('.vt-wahl .msg');
  const zeichnen = () => {
    inhalt.querySelectorAll('.vt-platz').forEach(li => {
      const s = wahl[+li.dataset.platz];
      li.classList.toggle('belegt', !!s);
      li.querySelector('.vt-platz-song').textContent = s || (darf ? 'Song wählen …' : '—');
      li.querySelector('.vt-weg').hidden = !(s && darf);
    });
    inhalt.querySelectorAll('.vt-song').forEach(b => {
      const i = wahl.indexOf(b.dataset.song);
      b.classList.toggle('gewaehlt', i >= 0);
      b.setAttribute('aria-pressed', i >= 0);
      b.querySelector('.vt-song-platz').textContent = i >= 0 ? `Platz ${i + 1}` : '';
      b.setAttribute('aria-label', `${b.dataset.song}${i >= 0 ? `, gewählt auf Platz ${i + 1}` : ''}`);
    });
    const leiste = inhalt.querySelector('.vt-leiste');
    if (leiste) {
      const n = wahl.filter(Boolean).length;
      leiste.querySelector('.vt-leiste-text').textContent = n === 3 ? 'Deine Top 3 ist komplett!' : `${n} von 3 Songs gewählt`;
      leiste.querySelector('button').textContent = n === 3 ? 'Stimme abgeben ↑' : 'Zur Auswahl ↑';
    }
    const knopf = inhalt.querySelector('#vt-senden');
    if (knopf) {
      knopf.disabled = wahl.some(x => !x);
      knopf.textContent = 'Stimme abgeben';
    }
  };
  zeichnen();
  if (!darf) return;

  inhalt.querySelector('.vt-liste')?.addEventListener('click', e => {
    const b = e.target.closest('.vt-song');
    if (!b) return;
    msg.innerHTML = '';
    const s = b.dataset.song, i = wahl.indexOf(s);
    if (i >= 0) wahl[i] = null;
    else {
      const frei = wahl.indexOf(null);
      if (frei < 0) { msg.innerHTML = msgHtml('Deine Top 3 ist voll. Entferne zuerst einen Song (× oder nochmal antippen).', 'warn'); return; }
      wahl[frei] = s;
    }
    zeichnen();
  });
  inhalt.querySelector('.vt-leiste button')?.addEventListener('click', () =>
    inhalt.querySelector('.vt-wahl').scrollIntoView({ behavior: 'smooth', block: 'start' }));
  inhalt.querySelector('.vt-plaetze').addEventListener('click', e => {
    const b = e.target.closest('.vt-weg');
    if (!b) return;
    wahl[+b.closest('.vt-platz').dataset.platz] = null;
    zeichnen();
  });
  inhalt.querySelector('#vt-senden').addEventListener('click', async ev => {
    if (!confirm(`Deine Top 3:\n1. ${wahl[0]}\n2. ${wahl[1]}\n3. ${wahl[2]}\n\nDeine Stimme ist endgültig und kann danach nicht mehr geändert werden. Jetzt abgeben?`)) return;
    ev.target.disabled = true;
    const { error } = await supabase.from('voting_stimmen').insert({ voting_id: v.id, platz1: wahl[0], platz2: wahl[1], platz3: wahl[2] });
    if (error) { msg.innerHTML = msgHtml(deFehler(error), 'warn'); zeichnen(); return; }
    window.dispatchEvent(new Event('fanwelt:aktion'));
    abstimmungZeigen(v, status);   // neu laden: jetzt als abgegeben (nur noch ansehen)
  });
}

// ---------------------------------------------------------------------
async function ergebnisZeigen(v) {
  const [{ data: erg }, { data: anzahl }] = await Promise.all([
    supabase.rpc('voting_ergebnis', { p_voting: v.id }),
    supabase.rpc('voting_teilnehmer', { p_voting: v.id }),
  ]);
  if (!v.ergebnis_frei && !erg?.length) {           // Ergebnis noch nicht verkündet
    inhalt.innerHTML = `${kopf(v, 'vorbei')}
      <section class="card vt-trommel">
        <p class="vt-trommel-icon" aria-hidden="true">🥁</p>
        <h2>Das Voting ist beendet!</h2>
        <p>${anzahl ? `<strong>${Number(anzahl).toLocaleString('de-DE')} Fans</strong> haben abgestimmt – danke an alle! 🤍` : 'Danke an alle, die abgestimmt haben! 🤍'}</p>
        <p>Die Stimmen sind ausgezählt … das Ergebnis verkünden wir <strong>ganz bald</strong>. Bleibt gespannt – und schaut auf unserem Instagram vorbei!</p>
      </section>`;
    return;
  }
  if (!user) return gastErgebnis(v, erg || [], anzahl);
  const top = (erg || []).filter(r => r.platz <= 20).slice(0, 20);
  const max = Math.max(1, ...top.map(r => r.punkte));
  const medaille = p => p <= 3 ? ` vt-top${p}` : '';
  inhalt.innerHTML = `${kopf(v, 'vorbei')}
    ${!v.ergebnis_frei ? msgHtml('🔒 Nur für dich als Admin sichtbar – die Fans sehen das Ergebnis erst, wenn du es im Adminbereich unter „Votings“ veröffentlichst.', 'info') : ''}
    ${top.length >= 3 ? `<div class="vt-show-start"><button type="button" class="btn" id="vt-show">🎬 Die Ergebnis-Show ansehen</button><span class="meta">Wie beim ESC-Finale – Ton an! 🥁</span></div>` : ''}
    <p class="vt-fazit">Das Voting ist beendet${anzahl ? ` – <strong>${Number(anzahl).toLocaleString('de-DE')} Fans</strong> haben abgestimmt` : ''}. Danke an alle! 🤍</p>
    ${top.length && top.some(r => r.punkte > 0) ? `
    <ol class="vt-podest">${top.slice(0, 3).map(r => `<li class="vt-podest-platz${medaille(r.platz)}">
        <span class="vt-podest-nr">${r.platz}</span><span class="vt-podest-song">${esc(r.song)}</span><span class="vt-podest-pkt">${r.punkte} Punkte</span></li>`).join('')}</ol>
    <div class="table-wrap"><table class="vt-tabelle">
      <caption class="sr-only">Top 20 der Fans</caption>
      <thead><tr><th>Platz</th><th>Song</th><th class="vt-zahl">Punkte</th><th class="vt-zahl" title="Wie oft auf Platz 1 / 2 / 3 gewählt">1. / 2. / 3.</th></tr></thead>
      <tbody>${top.map(r => `<tr class="${medaille(r.platz).trim()}">
        <td class="vt-rang">${r.platz}</td>
        <td><span class="vt-tab-song">${esc(r.song)}</span><span class="vt-balken" style="--w:${Math.round(r.punkte / max * 100)}%" aria-hidden="true"></span></td>
        <td class="vt-zahl"><strong>${r.punkte}</strong></td>
        <td class="vt-zahl meta">${r.erste} / ${r.zweite} / ${r.dritte}</td></tr>`).join('')}</tbody>
    </table></div>
    <p class="meta">Wertung: Platz 1 = 3 Punkte, Platz 2 = 2 Punkte, Platz 3 = 1 Punkt. Bei Punktgleichheit entscheidet, wie oft ein Song auf Platz 1 (dann 2) gewählt wurde.</p>`
    : msgHtml('Für dieses Voting wurden keine Stimmen abgegeben.', 'info')}`;
  // Ergebnis-Show: beim ersten Besuch nach der Veröffentlichung automatisch, sonst über den Knopf
  const show = () => import('../voting-show.js').then(m => m.showStarten(erg || [], { titel: v.titel, anzahl }));
  document.getElementById('vt-show')?.addEventListener('click', show);
  const key = `fanwelt-show-${v.id}`;
  let gesehen = false; try { gesehen = !!localStorage.getItem(key); } catch {}
  if (v.ergebnis_frei && top.length >= 3 && !gesehen) { try { localStorage.setItem(key, '1'); } catch {} show(); }
}

// Gäste: nur die Plätze 20 bis 11 (mehr liefert der Server gar nicht) – die Top 10 verschwommen mit Schloss
function gastErgebnis(v, erg, anzahl) {
  const hinten = erg.filter(r => r.platz > 10 && r.platz <= 20).sort((a, b) => a.platz - b.platz);
  const breiten = [58, 44, 66, 51, 72, 47, 62, 55, 69, 49];
  inhalt.innerHTML = `${kopf(v, 'vorbei')}
    <p class="vt-fazit">Das Voting ist beendet${anzahl ? ` – <strong>${Number(anzahl).toLocaleString('de-DE')} Fans</strong> haben abgestimmt` : ''}. Danke an alle! 🤍</p>
    <div class="vt-gast-wrap vt-gast-top10">
      <ol class="vt-liste vt-verschwommen" aria-hidden="true" inert>${breiten.map((b, i) => `<li><span class="vt-song"><span class="vt-song-nr">${i + 1}</span><span class="vt-song-name"><span class="vt-platzhalter" style="width:${b}%"></span></span></span></li>`).join('')}</ol>
      <div class="vt-gast-schloss card">
        <p class="eyebrow">🔒 Nur für Mitglieder</p>
        <h2>Die Top 10 – und die große Ergebnis-Show</h2>
        <p>Wer hat das Rennen gemacht? Die Plätze 1 bis 10 und unsere Ergebnis-Show im ESC-Stil – mit Trommelwirbel und Goldregen – gibt's exklusiv für Mitglieder der Fanwelt. Die Anmeldung ist kostenlos!</p>
        <div class="actions"><a class="btn" href="login.html#registrieren">Kostenlos registrieren</a><a class="btn btn-ghost" href="login.html">Anmelden</a></div>
      </div>
    </div>
    ${hinten.length ? `<h2 class="vt-gast-h2">Die Plätze 11 bis 20</h2>
    <div class="table-wrap"><table class="vt-tabelle">
      <caption class="sr-only">Plätze 11 bis 20</caption>
      <thead><tr><th>Platz</th><th>Song</th><th class="vt-zahl">Punkte</th></tr></thead>
      <tbody>${hinten.map(r => `<tr><td class="vt-rang">${r.platz}</td><td><span class="vt-tab-song">${esc(r.song)}</span></td><td class="vt-zahl"><strong>${r.punkte}</strong></td></tr>`).join('')}</tbody>
    </table></div>` : ''}`;
}

// Gäste: Überschrift + Countdown sichtbar, die Abstimmung nur verschwommen.
// Die echten Songtitel werden für Gäste gar nicht erst geladen.
function gastAnsicht(v, status) {
  const breiten = [62, 48, 71, 55, 40, 66, 52, 77, 45, 58, 69, 50, 43, 64, 56, 73, 47, 60, 51, 67];
  inhalt.innerHTML = `${kopf(v, status)}
    ${status === 'vor'
      ? countdownHtml(v.start_am, `Das Voting startet am <strong>${datumZeit(v.start_am)}</strong>`)
      : countdownHtml(v.ende_am, `Abstimmen bis <strong>${datumZeit(v.ende_am)}</strong>`)}
    <div class="vt-gast-wrap">
      <div class="vt-raster vt-verschwommen" aria-hidden="true" inert>
        <section class="vt-wahl card"><h2>Deine Top 3</h2>${regeln}
          <ol class="vt-plaetze">${[0, 1, 2].map(i => `<li class="vt-platz"><span class="vt-platz-nr">${i + 1}</span><span class="vt-platz-song">Song wählen …</span><span class="vt-platz-pkt">${PUNKTE[i]} P.</span></li>`).join('')}</ol>
        </section>
        <section class="vt-songs"><h2>Songs zur Auswahl</h2>
          <ul class="vt-liste">${breiten.map((b, i) => `<li><span class="vt-song"><span class="vt-song-nr">${String(i + 1).padStart(2, '0')}</span><span class="vt-song-name"><span class="vt-platzhalter" style="width:${b}%"></span></span></span></li>`).join('')}</ul>
        </section>
      </div>
      <div class="vt-gast-schloss card">
        <p class="eyebrow">Nur für Mitglieder</p>
        <h2>Stimm mit ab!</h2>
        <p>Das Fan-Voting ist exklusiv für registrierte Mitglieder der Fanwelt. Melde dich an, dann siehst du alle Songs und wählst deine persönliche Top 3.</p>
        <div class="actions"><a class="btn" href="login.html#registrieren">Kostenlos registrieren</a><a class="btn btn-ghost" href="login.html">Anmelden</a></div>
      </div>
    </div>`;
  countdownStarten();
}

// ---------- 🗂️ Archiv: alle beendeten Votings mit Ergebnis ----------
function archivAnhaengen(liste, aktuell) {
  const alt = liste.filter(x => x.id !== aktuell.id && x.ergebnis_frei && Date.now() >= new Date(x.ende_am))
    .sort((a, b) => new Date(b.ende_am) - new Date(a.ende_am));
  const zurueck = new URLSearchParams(location.search).get('id') && waehle(liste)?.id !== aktuell.id;
  if (!alt.length && !zurueck) return;
  const monat = d => new Date(d).toLocaleDateString('de-DE', { month: 'long', year: 'numeric', timeZone: 'Europe/Berlin' });
  if (!document.getElementById('vt-archiv-stil')) {
    const st = document.createElement('style'); st.id = 'vt-archiv-stil';
    st.textContent = `.vt-archiv{margin:3rem 0 1rem;padding-top:2rem;border-top:1px solid rgba(243,220,140,.25)}
.vt-archiv h2{font-family:Cardo,Georgia,serif;font-weight:400;margin:0 0 1rem}
.vt-archiv-liste{display:grid;grid-template-columns:repeat(auto-fill,minmax(240px,1fr));gap:1rem;list-style:none;padding:0;margin:0}
.vt-archiv-liste a{display:flex;flex-direction:column;gap:.25rem;padding:1rem 1.2rem;border-radius:16px;border:1px solid rgba(243,220,140,.35);background:rgba(255,255,255,.04);color:inherit;text-decoration:none;transition:background .2s,border-color .2s}
.vt-archiv-liste a:hover{background:rgba(243,220,140,.1);border-color:#f3dc8c}
.vt-archiv-liste .eyebrow{margin:0}
.vt-archiv-liste strong{font-size:1.05rem}
.vt-archiv-liste span.meta{margin:0}
.vt-archiv-zurueck{display:inline-block;margin-bottom:1rem}`;
    document.head.append(st);
  }
  const sec = document.createElement('section');
  sec.className = 'vt-archiv';
  sec.setAttribute('aria-labelledby', 'vt-archiv-titel');
  sec.innerHTML = `${zurueck ? '<a class="btn btn-ghost btn-small vt-archiv-zurueck" href="voting.html">← Zum aktuellen Voting</a>' : ''}
    ${alt.length ? `<h2 id="vt-archiv-titel">🗂️ Voting-Archiv</h2>
    <ul class="vt-archiv-liste">${alt.map(x => `<li><a href="voting.html?id=${x.id}">
      <span class="eyebrow">${esc(monat(x.ende_am))}</span><strong>${esc(x.titel)}</strong>
      <span class="meta">${x.album ? 'Album „' + esc(x.album) + '“ · ' : ''}Ergebnis ansehen →</span></a></li>`).join('')}</ul>` : ''}`;
  inhalt.append(sec);
}
