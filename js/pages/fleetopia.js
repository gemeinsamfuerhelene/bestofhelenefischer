// ⚓ Fleetopia 2027 – Themenwelt (Stufe 1)
// Inoffizielle Fanseite: keine Fotos/Logos ohne Freigabe, Karte selbst gezeichnet, Trailer erst nach Klick,
// Buchungslinks nur über das Affiliate-System (Partner „meinschiff“) und erst nach Freigabe.
import { supabase, initLayout, configured, esc, fmtDate } from '../app.js';
import { knoepfeHtml, affiliateStil, PARTNER } from '../affiliate.js';

const { user, profile } = await initLayout();
const root = document.getElementById('fleetopia');
const istAdmin = !!profile?.is_admin;
const TRAILER = 'ZV-F8V3KVPw';   // offizieller Kanal „Mein Schiff“: „Helene Fischer ist Headliner der Fleetopia Premiere 2027“

// ---------- Karte: einfache Projektion (selbst gezeichnet, keine fremden Kartendienste) ----------
const LON0 = -10.6, LON1 = 4.6, LAT0 = 34.9, LAT1 = 45.3, KX = Math.cos(40 * Math.PI / 180), K = 760 / ((LON1 - LON0) * KX);
const KH = Math.round((LAT1 - LAT0) * K);
const P = ([lon, lat]) => [(lon - LON0) * KX * K, (LAT1 - lat) * K];
const poly = pts => 'M' + pts.map(p => P(p).map(v => v.toFixed(1)).join(' ')).join('L') + 'Z';
const LAND = [
  [[-1.2,46.3],[-1.25,45.6],[-1.15,44.6],[-1.45,43.9],[-1.78,43.38],[-2.9,43.42],[-3.8,43.47],[-4.6,43.4],[-5.8,43.6],[-6.9,43.57],[-7.7,43.75],[-8.25,43.55],[-8.4,43.37],[-9.0,43.2],[-9.3,42.9],[-8.95,42.5],[-8.85,42.1],[-8.85,41.7],[-8.7,41.15],[-8.9,40.6],[-9.0,40.1],[-9.4,39.4],[-9.5,38.78],[-9.15,38.62],[-8.9,38.45],[-8.8,38.0],[-8.85,37.3],[-8.95,37.02],[-8.0,37.0],[-7.4,37.18],[-6.9,37.15],[-6.4,36.8],[-6.3,36.52],[-6.0,36.2],[-5.6,36.0],[-5.35,36.13],[-5.0,36.45],[-4.42,36.7],[-3.5,36.73],[-2.6,36.7],[-2.2,36.73],[-1.9,36.95],[-1.65,37.4],[-0.98,37.58],[-0.7,37.95],[-0.55,38.35],[0.2,38.75],[-0.1,38.95],[-0.33,39.45],[-0.1,39.95],[0.5,40.5],[0.9,40.85],[1.25,41.1],[2.17,41.38],[3.0,41.75],[3.2,42.1],[3.15,42.45],[3.05,42.9],[3.4,43.25],[4.2,43.45],[4.9,43.38],[5.6,43.2],[5.6,46.3]],
  [[-6.7,34.6],[-6.35,35.1],[-6.05,35.5],[-5.92,35.79],[-5.8,35.8],[-5.4,35.92],[-5.3,35.88],[-5.1,35.5],[-4.6,35.2],[-3.9,35.2],[-3.0,35.3],[-2.2,35.1],[-1.6,35.3],[-1.0,35.7],[-0.3,35.85],[0.4,36.3],[1.3,36.55],[2.2,36.6],[3.2,36.8],[4.2,36.9],[5.6,36.85],[5.6,34.6]],
  [[2.35,39.57],[2.6,39.9],[3.2,39.8],[3.45,39.65],[3.25,39.35],[3.0,39.3],[2.7,39.5]],
  [[3.8,40.0],[4.3,40.05],[4.3,39.85],[3.85,39.9]],
  [[1.2,38.9],[1.6,39.1],[1.6,38.95],[1.35,38.85]],
];
const HAFEN = {
  'A Coruña': { p: [-8.4, 43.37], land: 'Spanien', a: 'r' },
  'Porto': { p: [-8.7, 41.18], land: 'Portugal', a: 'r' },
  'Lissabon': { p: [-9.14, 38.71], land: 'Portugal', a: 'r' },
  'Cádiz': { p: [-6.29, 36.53], land: 'Spanien', a: 'r' },
  'Gibraltar': { p: [-5.35, 36.14], land: 'Gibraltar', a: 'r' },
  'Tanger': { p: [-5.81, 35.78], land: 'Marokko', a: 'l' },
  'Málaga': { p: [-4.42, 36.72], land: 'Spanien', a: 'r', finale: true },
  'Cartagena': { p: [-0.98, 37.6], land: 'Spanien', a: 'r' },
  'Barcelona': { p: [2.17, 41.38], land: 'Spanien', a: 'l' },
  'Palma': { p: [2.65, 39.57], land: 'Mallorca', a: 'l' },
};
const W = { nord: [-6.4, 45.3], biscay: [-8.9, 44.2], fin: [-9.8, 42.9], peniche: [-9.8, 39.4], roca: [-9.75, 38.7], vic: [-9.3, 36.7], cadizS: [-6.7, 36.35], strait: [-5.5, 35.93], tanS: [-6.2, 36.0], gata: [-2.0, 36.45], palos: [-0.45, 37.4], nao: [0.7, 38.75], ebro: [1.3, 40.7] };
const H = n => HAFEN[n].p;
// Kurse auf See (Wegpunkte, damit keine Linie über Land läuft) – angefahrene Häfen aus den Reisedaten
const ROUTEN = {
  'Mein Schiff 2': [W.nord, W.biscay, H('A Coruña'), W.fin, H('Porto'), W.peniche, W.roca, H('Lissabon'), W.vic, W.cadizS, W.strait, H('Málaga'), W.gata, W.palos, W.nao, W.ebro, H('Barcelona'), H('Palma')],
  'Mein Schiff 3': [H('Palma'), W.palos, W.gata, W.strait, W.cadizS, H('Cádiz'), W.cadizS, W.vic, H('Lissabon'), W.vic, W.cadizS, W.strait, H('Gibraltar'), H('Málaga'), W.gata, W.palos, H('Palma')],
  'Mein Schiff Flow': [H('Palma'), W.palos, W.gata, W.strait, H('Tanger'), W.tanS, H('Cádiz'), W.cadizS, W.strait, H('Málaga'), W.gata, H('Cartagena'), W.palos, W.nao, W.ebro, H('Barcelona'), H('Palma')],
};
const FARBE = { gold: '#e7c46a', rose: '#ff9fb3', blau: '#8fc8ff' };
const VERSATZ = [[0, 0], [3.5, 3.5], [-3.5, -3.5]];
// weiche Linie durch alle Punkte (Catmull-Rom → Bézier)
function kurve(pts, [dx, dy]) {
  const q = pts.map(P).map(([x, y]) => [x + dx, y + dy]);
  let d = `M${q[0][0].toFixed(1)} ${q[0][1].toFixed(1)}`;
  for (let i = 0; i < q.length - 1; i++) {
    const p0 = q[Math.max(0, i - 1)], p1 = q[i], p2 = q[i + 1], p3 = q[Math.min(q.length - 1, i + 2)];
    const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6], c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    d += `C${c1.map(v => v.toFixed(1)).join(' ')} ${c2.map(v => v.toFixed(1)).join(' ')} ${p2[0].toFixed(1)} ${p2[1].toFixed(1)}`;
  }
  return d;
}

// ---------- Daten ----------
const tag = d => fmtDate(d, { day: 'numeric', month: 'long' });
const kurz = d => new Date(d + 'T12:00:00').toLocaleDateString('de-DE', { day: 'numeric', month: 'numeric' });
const haefenVon = s => String(s.haefen || '').split(',').map(x => x.trim()).filter(Boolean);

async function laden() {
  const [e, s, f] = await Promise.all([
    supabase.from('fleetopia_einstellungen').select('aktiv,event_am').maybeSingle(),
    supabase.from('fleetopia_schiffe').select('*').order('reihenfolge'),
    supabase.from('fleetopia_faq').select('frage,antwort,reihenfolge').order('reihenfolge'),
  ]);
  return { einst: e.data || { aktiv: false, event_am: '2027-09-21T18:00:00Z' }, schiffe: s.data || [], faq: f.data || [], fehlt: !!e.error };
}

// ---------- Darstellung ----------
const WELLE = `<svg class="fl-welle" viewBox="0 0 1200 40" preserveAspectRatio="none" aria-hidden="true"><path d="M0 22 C150 4 300 40 450 22 S750 4 900 22 S1100 40 1200 22" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M0 30 C150 14 300 46 450 30 S750 14 900 30 S1100 46 1200 30" fill="none" stroke="currentColor" stroke-width="1" opacity=".5"/></svg>`;
const KOMPASS = `<svg class="fl-kompass" viewBox="0 0 120 120" aria-hidden="true"><circle cx="60" cy="60" r="54" fill="none" stroke="currentColor" stroke-width="1.5"/><circle cx="60" cy="60" r="44" fill="none" stroke="currentColor" stroke-width=".8" opacity=".6"/><path d="M60 8 L68 60 L60 112 L52 60Z" fill="currentColor" opacity=".9"/><path d="M8 60 L60 52 L112 60 L60 68Z" fill="currentColor" opacity=".45"/><circle cx="60" cy="60" r="5" fill="#0b1630" stroke="currentColor"/></svg>`;

function kopfHtml(einst) {
  return `<section class="fl-kopf">
    ${KOMPASS}
    <p class="fl-ueber">Musik trifft Meer · September 2027</p>
    <h1>Fleetopia <span>2027</span></h1>
    <p class="fl-unter">3 Schiffe · 3 Reisen · 1 Abend in Málaga – mit Helene Fischer</p>
    <div class="fl-countdown" id="fl-cd" data-ziel="${esc(einst.event_am)}" aria-live="polite"></div>
    <p class="fl-cd-text">bis zum großen Finale am <strong>21. September 2027</strong> in Málaga</p>
    ${WELLE}
  </section>`;
}

function helenesAuftritt() {
  return `<section class="fl-block fl-auftritt">
    <div class="fl-text">
      <p class="fl-ueber">Das Finale</p>
      <h2>Helene in Málaga</h2>
      <p>Am <strong>21. September 2027</strong> treffen sich die Mein Schiff 2, die Mein Schiff 3 und die Mein Schiff Flow im Hafen von Málaga. Die Gäste aller drei Reisen feiern dort gemeinsam ein großes Konzert <strong>an Land</strong> – Helene ist der Headliner, außerdem stehen laut Veranstalter Álvaro Soler und El Kanka auf der Bühne.</p>
      <p>Für Helene ist es ein Wiedersehen: 2014 hat sie die Mein Schiff 3 in Hamburg getauft – heute ist es ihr Patenschiff.</p>
    </div>
    <div class="fl-trailer" id="fl-trailer">
      <button type="button" class="fl-trailer-knopf" data-trailer>
        <span class="fl-play" aria-hidden="true">▶</span>
        <span><strong>Trailer ansehen</strong><small>offizielles Video von Mein Schiff · YouTube</small></span>
      </button>
      <p class="fl-klein">Erst mit dem Klick wird der YouTube-Player (datensparsamer Modus) geladen – dabei werden Daten an YouTube übertragen (<a href="datenschutz.html">Datenschutz</a>).</p>
    </div>
  </section>`;
}

function schiffeHtml(schiffe) {
  return `<section class="fl-block">
    <p class="fl-ueber">Drei Wege nach Málaga</p>
    <h2>Die drei Fleetopia-Reisen</h2>
    <div class="fl-schiffe">${schiffe.map(s => `
      <article class="fl-schiff" style="--fl-farbe:${FARBE[s.farbe] || FARBE.gold}" data-schiff="${esc(s.name)}">
        <p class="fl-schiff-name">${esc(s.name)}</p>
        ${s.reise_titel ? `<p class="fl-schiff-titel">„${esc(s.reise_titel)}“</p>` : ''}
        <dl>
          <div><dt>Zeitraum</dt><dd>${kurz(s.start_datum)}–${kurz(s.end_datum)}2027${s.naechte ? ` · ${s.naechte} Nächte` : ''}</dd></div>
          <div><dt>Route</dt><dd>${esc(s.start_hafen)} → ${esc(s.end_hafen)}</dd></div>
          <div><dt>Häfen</dt><dd>${haefenVon(s).map(esc).join(' · ')}</dd></div>
        </dl>
        ${s.besonderheit ? `<p class="fl-schiff-extra">✦ ${esc(s.besonderheit)}</p>` : ''}
        <button type="button" class="fl-schiff-karte" data-route="${esc(s.name)}">Route auf der Karte zeigen</button>
      </article>`).join('')}
    </div>
    <p class="fl-klein">Angaben laut Veranstalter, Stand ${schiffe[0]?.geprueft_am ? fmtDate(schiffe[0].geprueft_am) : '–'}. Maßgeblich sind immer die aktuellen Angaben von Mein Schiff. Preise und Verfügbarkeiten nennen wir bewusst nicht.</p>
  </section>`;
}

function karteHtml(schiffe) {
  const genutzt = new Set(schiffe.flatMap(s => [...haefenVon(s), s.start_hafen, s.end_hafen]));
  const haefen = Object.entries(HAFEN).filter(([n]) => genutzt.has(n));
  const brem = P(W.nord);
  return `<section class="fl-block">
    <p class="fl-ueber">Interaktive Route</p>
    <h2>Alle Häfen auf einen Blick</h2>
    <div class="fl-filter" role="group" aria-label="Route hervorheben">
      <button type="button" class="aktiv" data-route="">Alle Schiffe</button>
      ${schiffe.map(s => `<button type="button" data-route="${esc(s.name)}" style="--fl-farbe:${FARBE[s.farbe] || FARBE.gold}"><i></i>${esc(s.name.replace('Mein Schiff ', 'MS '))}</button>`).join('')}
    </div>
    <div class="fl-karte-rahmen">
      <svg class="fl-karte" viewBox="0 0 760 ${KH}" role="img" aria-label="Karte der drei Fleetopia-Routen mit Treffpunkt Málaga">
        <defs><radialGradient id="fl-meer" cx="40%" cy="60%" r="80%"><stop offset="0" stop-color="#0f2142"/><stop offset="1" stop-color="#060f24"/></radialGradient></defs>
        <rect width="760" height="${KH}" fill="url(#fl-meer)"/>
        ${LAND.map(l => `<path d="${poly(l)}" class="fl-land"/>`).join('')}
        <text x="${P([-5.6, 44.4])[0]}" y="${P([-5.6, 44.4])[1]}" class="fl-meername">Atlantik</text>
        <text x="${P([1.2, 37.6])[0]}" y="${P([1.2, 37.6])[1]}" class="fl-meername">Mittelmeer</text>
        ${schiffe.map((s, i) => ROUTEN[s.name] ? `<path class="fl-route" data-route="${esc(s.name)}" d="${kurve(ROUTEN[s.name], VERSATZ[i % 3])}" stroke="${FARBE[s.farbe] || FARBE.gold}"/>` : '').join('')}
        ${ROUTEN['Mein Schiff 2'] && schiffe.some(s => s.name === 'Mein Schiff 2') ? `<text x="${brem[0] + 8}" y="${brem[1] + 16}" class="fl-hafen-name fl-klein-name">↑ aus Bremerhaven</text>` : ''}
        ${haefen.map(([n, h]) => { const [x, y] = P(h.p); return `<g class="fl-hafen${h.finale ? ' fl-finale' : ''}" data-hafen="${esc(n)}" tabindex="0" role="button" aria-label="${esc(n)}">
          <circle cx="${x}" cy="${y}" r="${h.finale ? 9 : 5.5}" class="fl-punkt"/>${h.finale ? `<circle cx="${x}" cy="${y}" r="16" class="fl-puls"/>` : ''}
          <circle cx="${x}" cy="${y}" r="18" fill="transparent"/>
          <text x="${h.a === 'l' ? x - 12 : x + 12}" y="${y + 4}" text-anchor="${h.a === 'l' ? 'end' : 'start'}" class="fl-hafen-name">${esc(n)}${h.finale ? ' ★' : ''}</text></g>`; }).join('')}
      </svg>
      <div class="fl-hafen-info" id="fl-hafen-info" aria-live="polite"><p>Tippe auf einen Hafen, um zu sehen, welche Schiffe dort anlegen. <strong>★ Málaga</strong> ist der gemeinsame Treffpunkt am 21.09.</p></div>
    </div>
    <p class="fl-klein">Schematische Karte, nicht maßstabsgetreu; die Linien zeigen den ungefähren Kurs zwischen den angefahrenen Häfen.</p>
  </section>`;
}

function newsHtml(news) {
  if (!news.length) return '';
  return `<section class="fl-block">
    <p class="fl-ueber">Neuigkeiten</p>
    <h2>Fleetopia-News</h2>
    <div class="fl-news">${news.map(n => `<a class="fl-news-karte" href="news.html?id=${encodeURIComponent(n.id)}"><span class="meta">${fmtDate(n.created_at)}</span><strong>${esc(n.titel)}</strong><span class="fl-mehr">Lesen →</span></a>`).join('')}</div>
  </section>`;
}

function faqHtml(faq) {
  if (!faq.length) return '';
  return `<section class="fl-block">
    <p class="fl-ueber">Gut zu wissen</p>
    <h2>Häufige Fragen</h2>
    <div class="fl-faq">${faq.map(f => `<details><summary>${esc(f.frage)}</summary><p>${esc(f.antwort)}</p></details>`).join('')}</div>
  </section>`;
}

function buchungHtml(aff) {
  if (!aff) return '';
  return `<section class="fl-block fl-buchung" id="buchung">
    <figure class="fl-bild"><img src="img/fleetopia/mein-schiff-flow-abendlicht.jpg" alt="Die Mein Schiff Flow auf dem Meer im Abendlicht" width="1000" height="591" loading="lazy"><figcaption>Mein Schiff Flow · Foto: TUI Cruises (Werbemittel aus dem Partnerprogramm)</figcaption></figure>
    <p class="fl-ueber">Offizielle Buchung</p>
    <h2>Fleetopia bei Mein Schiff</h2>
    <p>Gebucht wird ausschließlich direkt beim Veranstalter. Hier findest du die offiziellen Reiseseiten:</p>
    ${aff}
  </section>`;
}

function gemeinsamHtml() {
  return `<section class="fl-block fl-gemeinsam">
    <h2>Auch ohne Reise dabei</h2>
    <p>Fleetopia wird auch in der Fanwelt gefeiert – mit Countdown, News und bald einer eigenen maritimen Sammelkarten-Edition. ${user ? 'Alles für dich als Mitglied, ganz ohne Buchung.' : 'Werde kostenlos Mitglied und sei dabei – ganz ohne Buchung.'}</p>
    ${user ? '<a class="btn btn-ghost" href="chat.html">💬 Im Fan-Chat mitfiebern</a>' : '<a class="btn" href="login.html#registrieren">Kostenlos Mitglied werden</a>'}
  </section>`;
}

const FUSS = `<p class="fl-rechtlich">Inoffizielle Fanseite – keine Reise der Fanwelt und keine Aktion von Helene Fischer, ihrem Management oder TUI Cruises. Veranstalter von Fleetopia ist TUI Cruises (Mein Schiff). „Mein Schiff“ und „Fleetopia“ sind Marken ihrer Inhaber.</p>`;

// ---------- Ablauf ----------
async function start() {
  if (!configured) { root.innerHTML = '<p class="meta">Supabase ist noch nicht eingerichtet.</p>'; return; }
  const { einst, schiffe, faq, fehlt } = await laden();
  const vorschau = !einst.aktiv && istAdmin;
  if (!einst.aktiv && !istAdmin) {
    root.innerHTML = `<section class="fl-kopf fl-bald">${KOMPASS}<p class="fl-ueber">Bald an Bord</p><h1>Fleetopia <span>2027</span></h1><p class="fl-unter">Hier entsteht gerade etwas Besonderes für euch. Schaut bald wieder vorbei! ⚓</p>${WELLE}</section>${FUSS}`;
    return;
  }
  if (fehlt) { root.innerHTML = '<p class="meta">Die Fleetopia-Tabellen fehlen noch – bitte update-130 ausführen.</p>'; return; }

  // News mit Stichwort „Fleetopia“ (nur veröffentlichte; für Gäste ggf. leer)
  const { data: news } = await supabase.from('news').select('id,titel,created_at').eq('veroeffentlicht', true)
    .or('titel.ilike.%fleetopia%,inhalt.ilike.%fleetopia%').order('created_at', { ascending: false }).limit(3);

  // Buchungslinks über das Affiliate-System (öffentlich nur, wenn Partner „meinschiff“ aktiv ist)
  let aff = '';
  const [{ data: pz }, { data: pr }] = await Promise.all([
    supabase.from('affiliate_partner').select('schluessel,name,aktiv,partner_id,knopf_text,einstellungen').eq('schluessel', 'meinschiff'),
    supabase.from('affiliate_produkte').select('*').eq('partner', 'meinschiff').eq('aktiv', true).order('reihenfolge'),
  ]);
  const partner = pz?.[0];
  const produkte = (pr || []).filter(p => (p.bereich || 'fleetopia') === 'fleetopia');
  if (partner && produkte.length && (partner.aktiv || istAdmin)) {
    affiliateStil();
    const ref = PARTNER.meinschiff.refs(partner.einstellungen || {})[0];
    // Knopftext je Produkt: Schiff bzw. Übersicht steht im kleinen Etikett
    aff = knoepfeHtml(produkte, [{ ...partner, knopf_text: 'Bei Mein Schiff ansehen' }], ref, { vorschau: !partner.aktiv });
  }

  root.innerHTML = `
    ${vorschau ? '<p class="fl-vorschau">👀 Vorschau – die Themenwelt ist noch <strong>nicht freigeschaltet</strong>. Nur Admins sehen diese Seite. Freischalten: Verwaltung → ⚓ Fleetopia.</p>' : ''}
    ${kopfHtml(einst)}
    ${helenesAuftritt()}
    ${schiffeHtml(schiffe)}
    ${karteHtml(schiffe)}
    ${newsHtml(news || [])}
    ${faqHtml(faq)}
    ${buchungHtml(aff)}
    ${gemeinsamHtml()}
    ${FUSS}`;
  countdown();
  karteVerbinden(schiffe);
  trailerVerbinden();
}

function countdown() {
  const el = document.getElementById('fl-cd'); if (!el) return;
  const ziel = Date.parse(el.dataset.ziel);
  const zeichnen = () => {
    const ms = Math.max(0, ziel - Date.now());
    const t = Math.floor(ms / 864e5), h = Math.floor(ms / 36e5) % 24, m = Math.floor(ms / 6e4) % 60, sek = Math.floor(ms / 1000) % 60;
    if (ms <= 0) { el.innerHTML = '<div><b>Heute</b><small>ist Fleetopia!</small></div>'; return; }
    const werte = [[t, t === 1 ? 'Tag' : 'Tage'], [h, 'Std.'], [m, 'Min.'], [sek, 'Sek.']];
    if (!el.children.length || el.children.length !== 4) el.innerHTML = werte.map(() => '<div><b></b><small></small></div>').join('');
    werte.forEach(([z, l], i) => {
      const b = el.children[i].querySelector('b'), txt = String(z).padStart(2, '0');
      if (b.textContent !== txt) { b.textContent = txt; b.classList.remove('tick'); void b.offsetWidth; b.classList.add('tick'); }
      el.children[i].querySelector('small').textContent = l;
    });
  };
  zeichnen(); setInterval(zeichnen, 1000);
}

function karteVerbinden(schiffe) {
  const info = document.getElementById('fl-hafen-info');
  const markieren = name => {
    document.querySelectorAll('.fl-filter button').forEach(b => b.classList.toggle('aktiv', b.dataset.route === name));
    document.querySelectorAll('.fl-route').forEach(p => p.classList.toggle('blass', !!name && p.dataset.route !== name));
  };
  document.querySelectorAll('[data-route]').forEach(b => b.addEventListener('click', () => {
    markieren(b.dataset.route);
    if (b.classList.contains('fl-schiff-karte')) document.querySelector('.fl-karte-rahmen')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }));
  const zeigen = n => {
    const hier = schiffe.filter(s => [...haefenVon(s), s.start_hafen, s.end_hafen].includes(n));
    const h = HAFEN[n];
    info.innerHTML = `<p class="fl-info-name">${esc(n)} <span>· ${esc(h.land)}</span></p>
      ${h.finale ? '<p><strong>★ Treffpunkt aller drei Schiffe – hier tritt Helene am 21.09.2027 an Land auf.</strong></p>' : ''}
      <p>${hier.map(s => `<span class="fl-info-schiff" style="--fl-farbe:${FARBE[s.farbe] || FARBE.gold}"><i></i>${esc(s.name)}${s.start_hafen === n ? ' (Start)' : s.end_hafen === n ? ' (Ziel)' : ''}</span>`).join(' ')}</p>`;
    document.querySelectorAll('.fl-hafen').forEach(g => g.classList.toggle('gewaehlt', g.dataset.hafen === n));
  };
  document.querySelectorAll('.fl-hafen').forEach(g => {
    g.addEventListener('click', () => zeigen(g.dataset.hafen));
    g.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); zeigen(g.dataset.hafen); } });
  });
}

function trailerVerbinden() {
  const ort = document.getElementById('fl-trailer');
  ort?.querySelector('[data-trailer]')?.addEventListener('click', () => {
    const f = document.createElement('iframe');
    f.src = `https://www.youtube-nocookie.com/embed/${TRAILER}?autoplay=1&rel=0`;
    f.title = 'Helene Fischer ist Headliner der Fleetopia Premiere 2027 – Mein Schiff (YouTube)';
    f.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen';
    f.referrerPolicy = 'strict-origin-when-cross-origin';
    f.allowFullscreen = true;
    ort.replaceChildren(f, Object.assign(document.createElement('p'), { className: 'fl-klein', textContent: 'Video: Mein Schiff / TUI Cruises auf YouTube' }));
  });
}

start();
