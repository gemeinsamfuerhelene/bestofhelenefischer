import { pktWort } from './app.js';
// 📖 Das Sammelalbum als Buch: Einband, Widmung, Inhaltsverzeichnis und Seiten mit Kartenplätzen.
// Bekommt die fertig berechneten Karten aus sammelalbum.js – schaltet selbst nichts frei.
const PRO_SEITE = 6;

export function sammelbuch(host, o) {
  const { karten, kategorien, editionen, daten, esc, zahl, karteHtml, drehkarteHtml, infoHtml, rueckInfo, gesammelt, prozent, pflicht = karten, pflichtHat = gesammelt, bonus = [], fanpass = {}, downloadFrei = false } = o;
  const fpNr = fanpass.nummer ? '#' + String(fanpass.nummer).padStart(4, '0') : '';
  const fpSeit = fanpass.seit ? new Date(fanpass.seit).toLocaleDateString('de-DE', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Europe/Berlin' }) : '';
  const katVon = id => kategorien.find(c => c.id === id) || { name: 'Weitere Karten', icon: '✦' };
  const nr = k => karten.indexOf(k) + 1;

  // ---------- Seiten zusammenstellen ----------
  const inhalt = [];          // Seiten mit Karten
  const verzeichnis = [];     // Zeilen fürs Inhaltsverzeichnis
  const mitKarten = kategorien.filter(c => karten.some(k => k.kategorie_id === c.id));
  const ohneKat = karten.filter(k => !kategorien.some(c => c.id === k.kategorie_id));
  const gruppen = [...mitKarten.map(c => [c, karten.filter(k => k.kategorie_id === c.id)]), ...(ohneKat.length ? [[katVon(null), ohneKat]] : [])];
  for (const [c, liste] of gruppen) {
    const teile = [];
    if (liste.some(k => k.edition_id)) {
      for (const e of editionen) { const l = liste.filter(k => k.edition_id === e.id); if (l.length) teile.push([e.name, l]); }
      const rest = liste.filter(k => !k.edition_id); if (rest.length) teile.push(['', rest]);
    } else teile.push(['', liste]);
    verzeichnis.push({ c, start: inhalt.length, hat: liste.filter(k => k.hat).length, von: liste.length, neu: liste.filter(k => k.neu).length });
    for (const [titel, l] of teile)
      for (let i = 0; i < l.length; i += PRO_SEITE)
        inhalt.push({ typ: 'karten', c, titel, karten: l.slice(i, i + PRO_SEITE), alle: liste });
  }
  // Seite 1 = Widmung, Seite 2 = Inhalt, danach die Kartenseiten
  const seiten = [{ typ: 'einband' }, { typ: 'widmung' }, { typ: 'inhalt' }, ...inhalt];
  if ((seiten.length - 1) % 2) seiten.push({ typ: 'leer' });   // Doppelseiten auffüllen
  seiten.push({ typ: 'rueckseite' });
  const ERSTE = 3;   // Index der ersten Kartenseite
  verzeichnis.forEach(v => { v.seite = v.start + ERSTE; });

  // ---------- Seiten zeichnen ----------
  const sterne = s => '★'.repeat({ 'Gewöhnlich': 1, 'Selten': 2, 'Episch': 3, 'Legendär': 4 }[s] || 1);
  const kipp = k => ((nr(k) * 37) % 7 - 3) * .45;   // jede Karte klebt ein kleines bisschen schief
  const platz = k => k.hat
    ? `<button type="button" class="sb-platz sb-hat${k.neu ? ' sb-neu' : ''}" data-id="${k.id}" style="--kipp:${kipp(k)}deg" aria-label="${esc(k.titel)} – gesammelt">
         <span class="sb-ecke sb-e1"></span><span class="sb-ecke sb-e2"></span><span class="sb-ecke sb-e3"></span><span class="sb-ecke sb-e4"></span>
         ${karteHtml(k)}${k.neu ? '<span class="sb-sticker">NEU</span>' : ''}${k.bonus ? `<span class="sb-bonus">${k.bedingung === 'album_komplett' ? 'Belohnung' : 'Bonus'}</span>` : ''}</button>`
    : `<button type="button" class="sb-platz sb-leer sb-${esc(k.seltenheit).replace('ä', 'ae').replace('ö', 'oe').toLowerCase()}${k.neu ? ' sb-neu' : ''}" data-id="${k.id}" aria-label="Platz ${nr(k)}: ${esc(k.titel)} – noch offen">
         <span class="sb-nr">Nr. ${nr(k)}</span>
         <span class="sb-symbol" aria-hidden="true">${k.bedingung === 'geheim' ? '?' : esc(k.icon === '💿' && katVon(k.kategorie_id).name !== 'Album-Editionen' ? katVon(k.kategorie_id).icon || '✦' : k.icon || '✦')}</span>
         <span class="sb-name">${esc(k.titel)}</span>
         <span class="sb-fuss"><span>${sterne(k.seltenheit)}</span><span>+${Number(k.punkte) || 0}</span></span>
         ${k.neu ? '<span class="sb-sticker">NEU</span>' : ''}${k.bonus ? `<span class="sb-bonus">${k.bedingung === 'album_komplett' ? 'Belohnung' : 'Bonus'}</span>` : ''}</button>`;
  const fuss = i => `<footer class="sb-seitenfuss"><span>helene-fanwelt.de</span><span>${i}</span></footer>`;

  function seiteHtml(i) {
    const s = seiten[i];
    if (!s) return '<div class="sb-seite sb-leerseite"></div>';
    if (s.typ === 'einband') return `<div class="sb-einband">
        <div class="sb-praegung">
          <p class="sb-e-oben">✦ WIR SAMMELN ✦</p>
          <p class="sb-titel">Mein<br>Sammelalbum</p>
          <p class="sb-e-unter">Helene Fischer Fanwelt</p>
          <div class="sb-fanpass" aria-label="Fanpass">
            <span class="sb-ecke sb-e1"></span><span class="sb-ecke sb-e2"></span><span class="sb-ecke sb-e3"></span><span class="sb-ecke sb-e4"></span>
            <div class="sb-fp-kopf"><span>✦ FANPASS</span><span>${esc(fpNr)}</span></div>
            <strong class="sb-fp-name">${esc(fanpass.username || daten.name || 'Fan')}</strong>
            <dl class="sb-fp-daten">
              ${fpSeit ? `<div><dt>Mitglied seit</dt><dd>${esc(fpSeit)}</dd></div>` : ''}
              ${fanpass.fan_seit ? `<div><dt>Helene-Fan seit</dt><dd>${esc(String(fanpass.fan_seit))}</dd></div>` : ''}
              ${fanpass.lieblingssong ? `<div class="sb-fp-breit"><dt>Lieblingssong</dt><dd>„${esc(fanpass.lieblingssong)}“</dd></div>` : ''}
              ${!fanpass.lieblingssong && fanpass.lieblingsalbum ? `<div class="sb-fp-breit"><dt>Lieblingsalbum</dt><dd>„${esc(fanpass.lieblingsalbum)}“</dd></div>` : ''}
            </dl>
            <div class="sb-fp-fuss">HELENE FISCHER FANWELT</div>
          </div>
          <p class="sb-e-jahr">Edition 2026 / 27</p>
        </div>
        <button type="button" class="sb-oeffnen" data-geh="1">Album öffnen ›</button>
      </div>`;
    if (s.typ === 'rueckseite') return `<div class="sb-einband sb-hinten">
        <div class="sb-praegung"><p class="sb-e-oben">✦ ✦ ✦</p><p class="sb-e-unter">Fortsetzung folgt …</p>
          <p class="sb-klein">Es kommen laufend neue Karten dazu.<br>Schau regelmäßig vorbei!</p></div>
        <button type="button" class="sb-oeffnen" data-geh="0">‹ Zum Einband</button>
      </div>`;
    if (s.typ === 'leer') return `<div class="sb-seite sb-leerseite"><p class="sb-notiz">Platz für<br>neue Karten …</p>${fuss(i)}</div>`;
    if (s.typ === 'widmung') return `<div class="sb-seite sb-widmung">
        <p class="sb-klein">Dieses Album gehört</p>
        <p class="sb-schrift">${esc(daten.name || 'dir')}</p>
        <div class="sb-stempel" aria-hidden="true"><span>✦</span><small>FANWELT<br>WIR SAMMELN</small></div>
        <div class="sb-zahlen">
          <div><strong>${zahl(daten.punkte)}</strong><span>${pktWort()}</span></div>
          <div><strong>${pflichtHat.length}<small>/${pflicht.length}</small></strong><span>Album-Karten</span></div>
          <div><strong>${prozent}%</strong><span>${prozent >= 100 ? 'komplett!' : 'geschafft'}</span></div>
        </div>
        ${bonus.length ? `<p class="sb-hinweis">+ ${bonus.filter(k => k.hat).length} von ${bonus.length} Bonuskarten – die zählen nicht mit, sind aber ein schönes Extra.</p>` : ''}
        ${daten.album?.ende ? `<p class="sb-schrift sb-saison">Sammeln bis Sonntag, 4. April 2027</p>` : ''}
        ${downloadFrei ? '<div class="sb-downloads"><button type="button" class="sb-download sb-pdf">📖 Album als PDF herunterladen</button><button type="button" class="sb-download sb-bild">📸 Bild für Instagram</button></div>'
          : '<p class="sb-download-zu">🔒 Ist dein Album komplett, kannst du es hier als Erinnerung herunterladen.</p>'}
        <p class="sb-hinweis">Tippe auf einen Platz, um zu sehen, wie du die Karte bekommst –<br>und auf eine eingeklebte Karte, um sie dir genauer anzusehen.</p>
        ${fuss(i)}</div>`;
    if (s.typ === 'inhalt') return `<div class="sb-seite sb-inhalt">
        <h3 class="sb-ueberschrift">Inhalt</h3>
        <ol class="sb-toc">${verzeichnis.map(v => `<li><button type="button" data-geh="${v.seite}">
          <span class="sb-toc-name">${esc(v.c.icon || '✦')} ${esc(v.c.name)}${v.neu ? ' <em>✨ neu</em>' : ''}</span>
          <span class="sb-toc-punkte" aria-hidden="true"></span>
          <span class="sb-toc-zahl">${v.hat}/${v.von} · S. ${v.seite}</span></button></li>`).join('')}</ol>
        ${fuss(i)}</div>`;
    // Kartenseite
    const ersteSeite = i === ERSTE + verzeichnis.find(v => v.c === s.c).start;
    return `<div class="sb-seite sb-kartenseite" style="--kf:${/^#[0-9a-f]{6}$/i.test(s.c.farbe || '') ? s.c.farbe : '#8f1a24'}">
        <header class="sb-kopf">
          <h3>${esc(s.c.icon || '✦')} ${esc(s.c.name)}${ersteSeite ? '' : ' <small>(Fortsetzung)</small>'}</h3>
          ${s.titel && s.titel !== s.c.name ? `<p class="sb-schrift sb-unter">„${esc(s.titel)}“</p>` : ''}
          <span class="sb-stand">${s.alle.filter(k => k.hat).length} von ${s.alle.length}</span>
        </header>
        <div class="sb-raster">${s.karten.map(platz).join('')}</div>
        ${fuss(i)}</div>`;
  }

  // ---------- Grundgerüst ----------
  host.innerHTML = `
    <div class="sb-buehne">
      <div class="sb-buch" aria-live="polite"></div>
      <nav class="sb-nav" aria-label="Im Album blättern">
        <button type="button" class="sb-pfeil" data-schritt="-1" aria-label="Zurückblättern">‹</button>
        <span class="sb-stelle"></span>
        <button type="button" class="sb-pfeil" data-schritt="1" aria-label="Weiterblättern">›</button>
      </nav>
    </div>
    <dialog class="sb-dialog"><div class="sb-dialog-innen"></div>
      <button type="button" class="btn btn-small sb-zu">Schließen</button></dialog>`;
  const buch = host.querySelector('.sb-buch'), stelle = host.querySelector('.sb-stelle'), dialog = host.querySelector('.sb-dialog');
  const breit = () => matchMedia('(min-width: 900px)').matches;

  // pos = Seitenindex. Breit: Einband/Rückseite allein, sonst Doppelseite (ungerade links, gerade rechts)
  let pos = 0;
  const LETZTE = seiten.length - 1;
  const norm = p => {
    p = Math.max(0, Math.min(LETZTE, p));
    if (breit() && p > 0 && p < LETZTE && p % 2 === 0) p -= 1;
    return p;
  };
  function zeichnen(richtung = 0) {
    const zu = pos === 0 || pos === LETZTE;
    buch.className = 'sb-buch' + (zu ? ' sb-zu-geklappt' : breit() ? ' sb-doppel' : ' sb-einzeln');
    buch.innerHTML = zu || !breit() ? seiteHtml(pos) : seiteHtml(pos) + seiteHtml(pos + 1);
    if (richtung) {
      const ziel = zu || !breit() ? buch.firstElementChild : buch.children[richtung > 0 ? 0 : 1];
      ziel?.classList.add(richtung > 0 ? 'sb-rein-vor' : 'sb-rein-zurueck');
    }
    stelle.textContent = pos === 0 ? 'Einband' : pos === LETZTE ? 'Rückseite'
      : breit() ? `Seite ${pos}–${Math.min(pos + 1, LETZTE - 1)} von ${LETZTE - 1}` : `Seite ${pos} von ${LETZTE - 1}`;
    host.querySelector('[data-schritt="-1"]').disabled = pos === 0;
    host.querySelector('[data-schritt="1"]').disabled = pos === LETZTE;
  }
  let laeuft = false;
  function gehe(ziel) {
    ziel = norm(ziel);
    if (ziel === pos || laeuft) return;
    const richtung = ziel > pos ? 1 : -1;
    const raus = buch.classList.contains('sb-doppel') ? buch.children[richtung > 0 ? 1 : 0] : buch.firstElementChild;
    if (matchMedia('(prefers-reduced-motion: reduce)').matches || !raus) { pos = ziel; zeichnen(); return; }
    laeuft = true;
    raus.classList.add(richtung > 0 ? 'sb-raus-vor' : 'sb-raus-zurueck');
    setTimeout(() => { pos = ziel; zeichnen(richtung); laeuft = false; }, 260);
  }
  const blaettern = n => gehe(breit() && pos > 0 ? pos + 2 * n : pos + n);

  host.addEventListener('click', e => {
    const s = e.target.closest('[data-schritt]'); if (s) return blaettern(Number(s.dataset.schritt));
    const g = e.target.closest('[data-geh]'); if (g) return gehe(Number(g.dataset.geh));
    const p = e.target.closest('.sb-platz'); if (p) return zeigen(karten.find(k => String(k.id) === p.dataset.id));
    if (e.target.closest('.sb-zu') || e.target === dialog) dialog.close();
    const d = e.target.closest('.sb-bild'); if (d) herunterladen(d);
    const pdf = e.target.closest('.sb-pdf'); if (pdf) alsPdf(pdf);
  });
  // Wischen auf dem Handy
  let x0 = null;
  buch.addEventListener('touchstart', e => { x0 = e.touches[0].clientX; }, { passive: true });
  buch.addEventListener('touchend', e => {
    if (x0 == null) return; const dx = e.changedTouches[0].clientX - x0; x0 = null;
    if (Math.abs(dx) > 50) blaettern(dx < 0 ? 1 : -1);
  });
  document.addEventListener('keydown', e => {
    if (host.hidden || dialog.open || /input|select|textarea/i.test(e.target.tagName)) return;
    if (e.key === 'ArrowRight') blaettern(1); else if (e.key === 'ArrowLeft') blaettern(-1);
  });
  let warBreit = breit();
  addEventListener('resize', () => { if (breit() !== warBreit) { warBreit = breit(); pos = norm(pos); zeichnen(); } });

  function zeigen(k) {
    if (!k) return;
    host.querySelector('.sb-dialog-innen').innerHTML = `
      <div class="sb-dialog-karte">${k.hat ? drehkarteHtml(k, { gross: true, drehbar: true, info: rueckInfo(k) }) : karteHtml(k, { gesperrt: true, gross: true })}</div>
      <div class="sb-dialog-text"><p class="sb-klein">Platz Nr. ${nr(k)} · ${esc(katVon(k.kategorie_id).name)}</p>
        <h3>${esc(k.titel)}</h3>${infoHtml(k)}</div>`;
    dialog.showModal();
  }

  // ---------- Download: das ganze Buch als PDF ----------
  async function alsPdf(knopf) {
    const alt = knopf.textContent; knopf.disabled = true; knopf.textContent = 'Album wird gebunden …';
    try {
      const { albumPdf } = await import('./sammelbuch-pdf.js');
      const blob = await albumPdf(o, (i, n) => { knopf.textContent = `Seite ${i} von ${n} …`; });
      const a = document.createElement('a'); a.href = URL.createObjectURL(blob);
      a.download = `Mein Sammelalbum ${(fanpass.username || 'Fanwelt').replace(/[^\p{L}\p{N} _-]/gu, '')}.pdf`;
      document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 10000);
      knopf.textContent = '✓ Heruntergeladen';
    } catch (err) { console.error(err); knopf.textContent = 'Hat nicht geklappt – bitte noch einmal'; }
    setTimeout(() => { knopf.disabled = false; knopf.textContent = alt; }, 3000);
  }

  // ---------- Download: das komplette Album als Bild (Erinnerung) ----------
  async function herunterladen(knopf) {
    const alt = knopf.textContent; knopf.disabled = true; knopf.textContent = 'Album wird gebunden …';
    try {
      const W = 1080, H = 1350, c = document.createElement('canvas'); c.width = W; c.height = H;
      const x = c.getContext('2d');
      const SERIF = 'Georgia, "Times New Roman", serif', SANS = 'system-ui, -apple-system, "Segoe UI", Roboto, Arial, sans-serif';
      const SCRIPT = '"Fanwelt Script", Sacramento, "Segoe Script", cursive';
      try { await document.fonts.load('60px "Fanwelt Script"'); } catch { /* egal */ }
      const g = x.createRadialGradient(W / 2, 420, 50, W / 2, 600, 900); g.addColorStop(0, '#9e1422'); g.addColorStop(.55, '#5c0a12'); g.addColorStop(1, '#22030a');
      x.fillStyle = g; x.fillRect(0, 0, W, H);
      x.strokeStyle = 'rgba(243,220,140,.7)'; x.lineWidth = 3; x.strokeRect(34, 34, W - 68, H - 68);
      x.strokeStyle = 'rgba(243,220,140,.25)'; x.lineWidth = 1; x.strokeRect(46, 46, W - 92, H - 92);
      x.textAlign = 'center'; x.fillStyle = '#f3dc8c';
      x.font = `800 26px ${SANS}`; x.fillText('✦  W I R   S A M M E L N  ✦', W / 2, 112);
      x.font = `700 70px ${SERIF}`; x.fillText(prozent >= 100 ? 'Mein Album ist komplett!' : 'Mein Sammelalbum', W / 2, 196);
      x.fillStyle = '#ffffff'; x.font = `400 76px ${SCRIPT}`; x.fillText(fanpass.username || daten.name || 'Fan', W / 2, 290);
      x.fillStyle = '#ffe7a8'; x.font = `italic 28px ${SERIF}`;
      x.fillText([fpNr && 'Fanpass ' + fpNr, daten.album?.name || 'Edition 2026/27'].filter(Boolean).join('  ·  '), W / 2, 340);
      // Zahlen
      const zahlen = [[zahl(daten.punkte), 'PUNKTE'], [`${pflichtHat.length}/${pflicht.length}`, 'ALBUM-KARTEN'], [`${bonus.filter(k => k.hat).length}`, 'BONUSKARTEN']];
      zahlen.forEach(([z, t], i) => {
        const cx = W / 2 + (i - 1) * 260;
        x.fillStyle = 'rgba(0,0,0,.25)'; x.strokeStyle = 'rgba(243,220,140,.5)'; x.lineWidth = 2;
        x.beginPath(); x.roundRect(cx - 115, 372, 230, 110, 18); x.fill(); x.stroke();
        x.fillStyle = '#f3dc8c'; x.font = `700 46px ${SERIF}`; x.fillText(z, cx, 434);
        x.fillStyle = '#f6dede'; x.font = `800 17px ${SANS}`; x.fillText(t, cx, 464);
      });
      // alle gesammelten Karten als kleine Bilder
      const liste = gesammelt.filter(k => k.bild_url).slice(0, 160);
      // so groß wie möglich, aber alle Karten passen auf das Bild
      let spalten = 4, kw, kh;
      for (; spalten <= 16; spalten++) {
        kw = Math.floor((W - 140 - (spalten - 1) * 8) / spalten); kh = Math.round(kw * 0.6);
        if (Math.ceil(liste.length / spalten) * (kh + 8) <= H - 130 - 520) break;
      }
      const bilder = await Promise.all(liste.map(k => new Promise(res => { const i = new Image(); i.onload = () => res(i); i.onerror = () => res(null); i.src = k.bild_url; })));
      bilder.forEach((img, i) => {
        const sx = 70 + (i % spalten) * (kw + 8), sy = 520 + Math.floor(i / spalten) * (kh + 8);
        if (sy + kh > H - 120) return;
        x.save(); x.beginPath(); x.roundRect(sx, sy, kw, kh, 6); x.clip();
        if (img) x.drawImage(img, sx, sy, kw, kh); else { x.fillStyle = '#8f1a24'; x.fillRect(sx, sy, kw, kh); }
        x.restore();
        x.strokeStyle = 'rgba(255,255,255,.35)'; x.lineWidth = 1; x.beginPath(); x.roundRect(sx, sy, kw, kh, 6); x.stroke();
      });
      x.fillStyle = '#f3dc8c'; x.font = `800 22px ${SANS}`; x.fillText('HELENE-FANWELT.DE', W / 2, H - 78);
      x.fillStyle = 'rgba(255,255,255,.6)'; x.font = `16px ${SANS}`; x.fillText('Inoffizielle Fanseite · Sammelalbum ' + (daten.album?.name || '2026/27'), W / 2, H - 52);
      const blob = await new Promise(r => c.toBlob(r, 'image/png'));
      const a = document.createElement('a'); a.href = URL.createObjectURL(blob);
      a.download = `Mein Sammelalbum ${(fanpass.username || 'Fanwelt').replace(/[^\p{L}\p{N} _-]/gu, '')}.png`;
      document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
      knopf.textContent = '✓ Heruntergeladen';
    } catch (err) { console.error(err); knopf.textContent = 'Hat nicht geklappt – bitte noch einmal'; }
    setTimeout(() => { knopf.disabled = false; knopf.textContent = alt; }, 2500);
  }

  zeichnen();
  return { gehe, zuNeuen: () => { const v = verzeichnis.find(x => x.neu); gehe(v ? v.seite : 1); } };
}
