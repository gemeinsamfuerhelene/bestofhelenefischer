// ❄️ Fanwelt-Pass – Saison „Winterzauber“ (update-146)
// Level, Login-Serie, Tages-/Wochenaufgaben, Belohnungen abholen, Titel & Rahmen wählen.
// Alles wird auf dem Server berechnet – die Seite zeigt nur an.
import { supabase, initLayout, esc, deFehler, heuteISO } from '../app.js';
import { passLaden, passCacheLeeren, fortschritt, offeneBelohnungen, zahl, tagesHtml, wochenHtml, doppelHtml, PASS_START } from '../pass-daten.js';
import { RAHMEN, rahmenCss } from '../pass-rahmen.js';

const root = document.getElementById('pass');
await initLayout({ requireLogin: true });
const datumLang = iso => new Date(iso + 'T12:00:00').toLocaleDateString('de-DE', { day: 'numeric', month: 'long', year: 'numeric' });
let d = null;

const QUELLEN = [
  ['besuch', '👋', 'Täglich vorbeischauen', w => `+${w.besuch} pro Tag`],
  ['serie', '🔥', 'Login-Serie halten', w => `+${w.serie_pro_tag} je Serientag, bis +${w.serie_max} am Tag`],
  ['tageswort', '🧩', 'Das Tageswort spielen', w => `+${w.tageswort} · gelöst +${w.tageswort + w.tageswort_geloest}`],
  ['chat', '💬', 'Im Fan-Chat schreiben', w => `+${w.chat} je Nachricht (bis ${w.chat_max} am Tag)`],
  ['hfsc', '🎤', 'Beim Song Contest abstimmen', w => `+${w.hfsc} je Runde`],
  ['voting', '🗳️', 'Bei Votings mitmachen', w => `+${w.voting}`],
  ['karte', '🃏', 'Neue Sammelkarte bekommen', w => `+${w.karte} (bis ${w.karte_max} am Tag)`],
  ['event', '🎟️', 'Bei Fanwelt-Events dabei sein (Fanticket)', w => `+${w.event}`],
  ['gaestebuch', '📖', 'Ins Gästebuch schreiben', w => `+${w.gaestebuch} (1-mal am Tag)`],
  ['erlebnis', '✍️', 'Konzerterlebnis teilen', w => `+${w.erlebnis}`],
  ['lesen', '📰', 'News & Artikel lesen', w => `+${w.lesen} (bis ${w.lesen_max} am Tag)`],
  ['tagesbonus', '✅', 'Alle Tagesaufgaben geschafft', w => `+${w.tagesbonus} am Tag`],
  ['woche', '🗓️', 'Wochenaufgaben', () => '+30 bis +50 je Aufgabe'],
  ['doppel', '✨', 'Song-Contest-Showtage', () => 'alles zählt doppelt'],
];

function belohnungKachel(b, lvAkt) {
  const status = b.abgeholt ? 'abgeholt' : b.erreicht ? 'bereit' : 'zu';
  const bild = b.art === 'karte' && b.bild ? `<img src="${esc(b.bild)}" alt="" loading="lazy">`
    : b.art === 'rahmen' ? `<span class="ps-rahmen-vorschau" style="--r:${rahmenCss(b.code)}"></span>`
    : b.art === 'sternenstaub' ? `<img class="ps-ss" src="img/sternenstaub-winter.svg" alt="">`
    : `<span class="ps-sym">${esc(b.symbol || '✦')}</span>`;
  return `<li class="ps-b ${status} art-${esc(b.art)}">
      ${bild}
      <span class="ps-b-titel">${esc(b.titel)}</span>
      ${status === 'bereit' ? `<button class="btn btn-small" type="button" data-abholen="${Number(b.level)}">Abholen</button>`
        : status === 'abgeholt' ? '<span class="ps-b-status">✓ abgeholt</span>'
        : `<span class="ps-b-status">🔒 ab Level ${Number(b.level)}</span>`}
    </li>`;
}

function levelLeiste() {
  const lv = d.level, max = Number(d.saison.level_max);
  const nachLevel = {};
  for (const b of d.belohnungen || []) (nachLevel[b.level] ||= []).push(b);
  let html = '';
  for (let n = 1; n <= max; n++) {
    const bs = nachLevel[n] || [];
    const kl = n <= lv.level ? 'erreicht' : n === lv.level + 1 ? 'naechstes' : '';
    html += `<li class="ps-stufe ${kl}${n === max ? ' finale' : ''}${n % 5 === 0 ? ' fuenf' : ''}" data-level="${n}">
      <span class="ps-nr">${n === max ? '👑 ' : ''}Level ${n}</span>
      ${n === lv.level + 1 && !lv.max ? `<span class="ps-hier">noch ${zahl(lv.fuer_naechstes - lv.im_level)} Fanpunkte</span>` : ''}
      <ul>${bs.map(b => belohnungKachel(b, lv.level)).join('')}</ul></li>`;
  }
  return html;
}

function auswahlHtml() {
  const meine = (d.belohnungen || []).filter(b => b.abgeholt && (b.art === 'titel' || b.art === 'rahmen'));
  const titel = meine.filter(b => b.art === 'titel'), rahmen = meine.filter(b => b.art === 'rahmen');
  const a = d.auswahl || {};
  if (!titel.length && !rahmen.length) return `<p class="meta">Ab <b>Level 3</b> bekommst du deinen ersten Titel, ab <b>Level 5</b> den ersten Rahmen für deinen Fanpass. ❄️</p>`;
  const chip = (art, code, text, stil = '') => `<button type="button" class="ps-chip" data-art="${art}" data-code="${esc(code || '')}" aria-pressed="${(a[art] || '') === (code || '')}"${stil}>${text}</button>`;
  return `${titel.length ? `<h3>Titel</h3><div class="ps-chips">${chip('titel', '', 'Kein Titel')}${titel.map(b => chip('titel', b.code, esc(b.titel.replace(/^Titel\s*/, '')))).join('')}</div>` : ''}
    ${rahmen.length ? `<h3>Fanpass-Rahmen</h3><div class="ps-chips">${chip('rahmen', '', 'Ohne Rahmen')}${rahmen.map(b => chip('rahmen', b.code, `<span class="ps-rahmen-mini" style="--r:${rahmenCss(b.code)}"></span>${esc(RAHMEN[b.code]?.name || b.titel)}`)).join('')}</div>` : ''}
    <p class="meta">Titel und Rahmen erscheinen auf deinem <a href="fanpass.html">Fanpass</a> (Edition „Winterzauber“) – und alle Mitglieder sehen sie bei dir im <b>Fan-Chat</b> und in der <b>Mitgliederliste</b>.</p>`;
}

function zeichnen() {
  if (!d?.saison) {
    root.innerHTML = `<section class="ps-hero"><p class="eyebrow">Fanwelt-Pass</p><h1><span class="glitzer">Winterzauber</span></h1>
      <p class="lead">${heuteISO() < PASS_START ? 'Die erste Saison startet am <b>1. Januar 2027 um 0:00 Uhr</b>. ❄️ Bis dahin: Schau beim Silvester-Countdown vorbei!' : 'Gerade läuft keine Saison. Die nächste startet bald – wir sagen Bescheid! 🌷'}</p></section>`;
    return;
  }
  const lv = d.level, s = d.saison, offen = offeneBelohnungen(d);
  const rest = Math.max(0, Math.round((new Date(s.bis + 'T23:59:59') - new Date()) / 864e5));
  const w = d.werte || {};
  const fp = d.fanpass;
  root.innerHTML = `
  ${d.vorschau ? '<div class="notice warn">👀 Admin-Vorschau: Die Saison startet erst am ' + esc(datumLang(s.von)) + '. Mitglieder sehen die Seite noch nicht.</div>' : ''}
  <section class="ps-hero">
    <div class="ps-hero-text">
      <p class="eyebrow">Saison 1 · ${esc(datumLang(s.von))} – ${esc(datumLang(s.bis))}</p>
      <h1><span class="ps-klein">Fanwelt-Pass</span> <span class="glitzer">${esc(s.name)}</span></h1>
      <p class="lead">Für alles, was du in der Fanwelt machst, bekommst du <b>Fanpunkte</b> – und mit jedem Level eine Belohnung. <b>Komplett kostenlos.</b></p>
      <p class="ps-rest">${s.beendet ? `Die Saison ist vorbei – Belohnungen kannst du noch bis <b>${esc(datumLang(s.abholen_bis))}</b> abholen.` : `⏳ Noch <b>${rest} ${rest === 1 ? 'Tag' : 'Tage'}</b> in dieser Saison`}</p>
    </div>
    <div class="ps-level">
      <span class="konto-ring ps-ring mit-level" style="--p:${fortschritt(lv)}" aria-hidden="true"><b>${Number(lv.level)}</b></span>
      <p class="ps-level-txt">Level <b>${Number(lv.level)}</b> von ${Number(s.level_max)}</p>
      <div class="pa-balken" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${fortschritt(lv)}" aria-label="Fortschritt zum nächsten Level"><i style="width:${fortschritt(lv)}%"></i></div>
      <p class="kp-klein">${lv.max ? 'Alle Level geschafft! 👑' : `${zahl(lv.im_level)} / ${zahl(lv.fuer_naechstes)} Fanpunkte bis Level ${Number(lv.level) + 1}`} · <b>${zahl(d.exp)}</b> Fanpunkte gesamt</p>
    </div>
  </section>

  ${offen.length ? `<div class="ps-geschenk" id="geschenk"><span>🎁 <b>${offen.length} ${offen.length === 1 ? 'Belohnung wartet' : 'Belohnungen warten'}</b> auf dich!</span>
    <button class="btn" type="button" data-abholen="alle">Alle abholen</button></div>` : ''}

  <div class="ps-raster">
    <section class="card pad"><h2>✅ Heute</h2>${tagesHtml(d)}${doppelHtml(d)}</section>
    <section class="card pad ps-serie-box"><h2>🔥 Login-Serie</h2>
      <p class="ps-flamme"><b>${Number(d.serie.aktuell)}</b> ${Number(d.serie.aktuell) === 1 ? 'Tag' : 'Tage'}</p>
      <p class="meta">${d.serie.heute_dabei ? 'Heute bist du schon dabei ✓' : 'Schau heute vorbei, damit deine Serie weiterläuft!'} · Rekord: <b>${Number(d.serie.rekord)}</b></p>
      <p class="meta">${Number(d.serie.joker_frei) > 0 ? '🛟 Dein Serienjoker für diese Woche ist bereit.' : '🛟 Joker diese Woche schon eingesetzt – ab Montag gibt es einen neuen.'}</p>
      <p class="meta">Jeder Tag in Folge bringt <b>+${w.serie_pro_tag} Fanpunkte</b> extra (bis +${w.serie_max} am Tag). Verpasst du einmal pro Woche einen Tag, rettet dich der <b>Serienjoker</b> automatisch.</p></section>
    <section class="card pad"><h2>🗓️ Diese Woche</h2>${wochenHtml(d)}<p class="meta">Neue Wochenaufgaben gibt es jeden Montag.</p></section>
  </div>

  <section class="ps-belohnungen" id="belohnungen" aria-labelledby="ps-bel-h">
    <div class="ps-kopfzeile"><h2 id="ps-bel-h">🎁 Deine Belohnungen</h2>
      <div class="ps-pfeile"><button type="button" class="btn btn-ghost btn-small" data-scroll="-1" aria-label="Zurück">‹</button><button type="button" class="btn btn-ghost btn-small" data-scroll="1" aria-label="Weiter">›</button></div></div>
    <ol class="ps-leiste" tabindex="0" aria-label="Level 1 bis ${Number(s.level_max)}">${levelLeiste()}</ol>
    <p class="meta"><img class="ps-ss-inline" src="img/sternenstaub-winter.svg" alt=""> <b>Sternenstaub</b> zählt in deinem Sammelalbum (früher „Kartenpunkte“) – er bleibt dir für immer. Karten landen direkt in deinem Album.</p>
  </section>

  <section class="card pad ps-auswahl"><h2>❄️ Titel & Rahmen</h2>${auswahlHtml()}</section>

  <section class="card pad ps-rang">
    <h2>🎫 Dein Fanpass-Rang</h2>
    <p>Neben der Saison hast du ein <b>dauerhaftes Fanpass-Level</b>: Alle Fanpunkte aus allen Saisons zählen dafür zusammen – er wächst also mit jeder Saison weiter und geht nie verloren. Mit dem Start des Passes beginnen alle gemeinsam bei Rang 1.</p>
    <div class="ps-rang-zeile"><span class="ps-rang-name">${esc(fp?.rang || '')}</span><span>Level <b>${Number(fp?.level || 1)}</b> von 30</span></div>
    ${fp?.naechste_schwelle ? `<div class="pa-balken"><i style="width:${Math.round(100 * (fp.exp - fp.schwelle) / Math.max(1, fp.naechste_schwelle - fp.schwelle))}%"></i></div>
      <p class="kp-klein">${zahl(fp.exp)} Fanpunkte · noch ${zahl(fp.naechste_schwelle - fp.exp)} bis „${esc(fp.naechster_rang)}“</p>` : '<p>Höchster Rang erreicht – <b>Unendlich</b>! 💫</p>'}
    <a class="btn btn-ghost btn-small" href="fanpass.html">Zu meinem Fanpass</a>
  </section>

  <section class="card pad ps-exp">
    <h2>✨ So sammelst du Fanpunkte</h2>
    <table class="ps-tabelle"><thead><tr><th>Aktivität</th><th>Fanpunkte</th><th>Deine Fanpunkte</th></tr></thead>
      <tbody>${QUELLEN.map(([k, i, t, f]) => `<tr><td>${i} ${esc(t)}</td><td>${esc(f(w))}</td><td><b>${zahl(d.quellen?.[k] || 0)}</b></td></tr>`).join('')}</tbody></table>
    <p class="meta">Gezählt wird nur, was die Fanwelt ohnehin speichert. Level ${Number(lv.level) + 1 > s.level_max ? s.level_max : Number(lv.level) + 1} kostet ${zahl(s.basis + s.schritt * Number(lv.level))} Fanpunkte – jedes Level etwas mehr (${zahl(s.basis)}, ${zahl(s.basis + s.schritt)}, ${zahl(s.basis + 2 * s.schritt)} …).</p>
  </section>

  <section class="card pad ps-faq"><h2>❓ So funktioniert's</h2>
    <details><summary>Kostet der Pass etwas?</summary><p>Nein. Der Fanwelt-Pass ist <b>komplett kostenlos</b> – es gibt nichts zu kaufen, keine Zufallsboxen und keine Werbung dafür. Du bekommst Fanpunkte einfach für das, was du in der Fanwelt sowieso machst.</p></details>
    <details><summary>Was ist der Unterschied zwischen Fanpunkten und Sternenstaub?</summary><p><b>Fanpunkte</b> bringen dich in dieser Saison Level für Level weiter und zählen für deinen dauerhaften Fanpass-Rang. <b>Sternenstaub</b> (früher „Kartenpunkte“) ist deine Sammelwährung im Sammelalbum – er bleibt dir für immer, auch nach der Saison.</p></details>
    <details><summary>Was passiert am Ende der Saison?</summary><p>Am ${esc(datumLang(s.bis))} endet „${esc(s.name)}“. Danach hast du noch bis ${esc(datumLang(s.abholen_bis))} Zeit, erreichte Belohnungen abzuholen. Alles Abgeholte (Sternenstaub, Karten, Titel, Rahmen) behältst du. Dann startet eine neue Saison mit neuen Belohnungen.</p></details>
    <details><summary>Wie funktioniert der Serienjoker?</summary><p>Wenn du an einem Tag nicht vorbeischaust, rettet der Joker automatisch deine Login-Serie – einmal pro Woche (Montag bis Sonntag). Verpasst du zwei Tage in derselben Woche, beginnt die Serie von vorn.</p></details>
    <details><summary>Wann gibt es doppelte Fanpunkte?</summary><p>An jedem Tag mit einer Live-Ergebnis-Show des Helene Fischer Song Contests zählt alles, was du an dem Tag machst, doppelt.</p></details>
    <details><summary>Werden neue Daten über mich gespeichert?</summary><p>Nein. Die Fanpunkte werden aus dem berechnet, was die Fanwelt ohnehin speichert (Besuchstage, Tageswort, Chat, Abstimmungen, Karten usw.). Neu gespeichert wird nur, welche Belohnung du abgeholt hast und welchen Titel/Rahmen du gewählt hast. Mehr dazu in der <a href="datenschutz.html">Datenschutzerklärung</a>.</p></details>
  </section>`;

  // zur aktuellen Stufe scrollen
  const leiste = root.querySelector('.ps-leiste');
  const ziel = leiste.querySelector('.naechstes') || leiste.querySelector('.ps-stufe.erreicht:last-of-type');
  if (ziel) leiste.scrollLeft = Math.max(0, ziel.offsetLeft - leiste.clientWidth / 2 + ziel.clientWidth / 2);
}

// ---------- Abholen ----------
function feierFenster(neu) {
  const el = document.createElement('div');
  el.className = 'ps-feier'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', 'Belohnungen abgeholt');
  const ss = neu.filter(b => b.art === 'sternenstaub').reduce((a, b) => a + Number(b.menge || 0), 0);
  const andere = neu.filter(b => b.art !== 'sternenstaub');
  const bilder = Object.fromEntries((d.belohnungen || []).map(b => [b.level + ':' + b.nr, b.bild]));
  const codes = Object.fromEntries((d.belohnungen || []).map(b => [b.level + ':' + b.nr, b.code]));
  el.innerHTML = `<div class="ps-feier-box">
      <p class="eyebrow">Fanwelt-Pass</p>
      <h2>${neu.length === 1 ? 'Belohnung abgeholt!' : `${neu.length} Belohnungen abgeholt!`} 🎉</h2>
      ${ss ? `<p class="ps-feier-ss"><img src="img/sternenstaub-winter.svg" alt=""> <b>+${zahl(ss)}</b> Sternenstaub</p>` : ''}
      <ul>${andere.map(b => `<li>${b.art === 'karte' && bilder[b.level + ':' + b.nr] ? `<img src="${esc(bilder[b.level + ':' + b.nr])}" alt="">`
        : b.art === 'rahmen' ? `<span class="ps-rahmen-vorschau" style="--r:${rahmenCss(codes[b.level + ':' + b.nr])}"></span>` : `<span>${esc(b.symbol || '✦')}</span>`}<b>${esc(b.titel)}</b></li>`).join('')}</ul>
      ${andere.some(b => b.art === 'titel' || b.art === 'rahmen') ? '<p class="meta">Titel und Rahmen kannst du weiter unten auswählen.</p>' : ''}
      <button class="btn" type="button">Wunderbar!</button></div>`;
  document.body.append(el);
  const zu = () => { el.remove(); };
  el.querySelector('button').focus();
  el.addEventListener('click', e => { if (e.target === el || e.target.closest('button')) zu(); });
  document.addEventListener('keydown', function k(e) { if (e.key === 'Escape') { zu(); document.removeEventListener('keydown', k); } });
}

root.addEventListener('click', async e => {
  const ab = e.target.closest('[data-abholen]');
  if (ab) {
    ab.disabled = true;
    const lvl = ab.dataset.abholen === 'alle' ? null : Number(ab.dataset.abholen);
    const { data, error } = await supabase.rpc('pass_abholen', { p_level: lvl });
    if (error) { ab.disabled = false; alert(deFehler(error)); return; }
    passCacheLeeren();
    d = await passLaden({ frisch: true }) || d;
    zeichnen();
    window.dispatchEvent(new Event('fanwelt:pass'));
    window.dispatchEvent(new Event('fanwelt:aktion'));
    if (Array.isArray(data) && data.length) feierFenster(data);
    return;
  }
  const chip = e.target.closest('.ps-chip');
  if (chip) {
    const { error } = await supabase.rpc('pass_auswahl', { p_art: chip.dataset.art, p_code: chip.dataset.code || null });
    if (error) { alert(deFehler(error)); return; }
    d.auswahl = { ...(d.auswahl || {}), [chip.dataset.art]: chip.dataset.code || null };
    passCacheLeeren();
    root.querySelector('.ps-auswahl').innerHTML = '<h2>❄️ Titel & Rahmen</h2>' + auswahlHtml();
    window.dispatchEvent(new Event('fanwelt:pass'));
    return;
  }
  const sc = e.target.closest('[data-scroll]');
  if (sc) { const l = root.querySelector('.ps-leiste'); l.scrollBy({ left: Number(sc.dataset.scroll) * l.clientWidth * .8, behavior: 'smooth' }); }
});

d = await passLaden({ frisch: true });
if (!d) root.innerHTML = '<div class="notice error">Der Fanwelt-Pass konnte gerade nicht geladen werden. Bitte lade die Seite gleich noch einmal.</div>';
else zeichnen();
if (location.hash === '#belohnungen') root.querySelector('#belohnungen')?.scrollIntoView({ block: 'start' });
