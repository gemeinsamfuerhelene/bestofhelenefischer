// 📖 Das Sammelalbum als Buch: Einband, Widmung, Inhaltsverzeichnis und Seiten mit Kartenplätzen.
// Bekommt die fertig berechneten Karten aus sammelalbum.js – schaltet selbst nichts frei.
const PRO_SEITE = 6;

export function sammelbuch(host, o) {
  const { karten, kategorien, editionen, daten, esc, zahl, karteHtml, drehkarteHtml, infoHtml, rueckInfo, gesammelt, prozent } = o;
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
         ${karteHtml(k)}${k.neu ? '<span class="sb-sticker">NEU</span>' : ''}</button>`
    : `<button type="button" class="sb-platz sb-leer sb-${esc(k.seltenheit).replace('ä', 'ae').replace('ö', 'oe').toLowerCase()}${k.neu ? ' sb-neu' : ''}" data-id="${k.id}" aria-label="Platz ${nr(k)}: ${esc(k.titel)} – noch offen">
         <span class="sb-nr">Nr. ${nr(k)}</span>
         <span class="sb-symbol" aria-hidden="true">${k.bedingung === 'geheim' ? '?' : esc(k.icon === '💿' && katVon(k.kategorie_id).name !== 'Album-Editionen' ? katVon(k.kategorie_id).icon || '✦' : k.icon || '✦')}</span>
         <span class="sb-name">${esc(k.titel)}</span>
         <span class="sb-fuss"><span>${sterne(k.seltenheit)}</span><span>+${Number(k.punkte) || 0}</span></span>
         ${k.neu ? '<span class="sb-sticker">NEU</span>' : ''}</button>`;
  const fuss = i => `<footer class="sb-seitenfuss"><span>helene-fanwelt.de</span><span>${i}</span></footer>`;

  function seiteHtml(i) {
    const s = seiten[i];
    if (!s) return '<div class="sb-seite sb-leerseite"></div>';
    if (s.typ === 'einband') return `<div class="sb-einband">
        <div class="sb-praegung">
          <p class="sb-e-oben">✦ WIR SAMMELN ✦</p>
          <p class="sb-titel">Mein<br>Sammelalbum</p>
          <p class="sb-e-unter">Helene Fischer Fanwelt</p>
          <div class="sb-schild"><small>gehört</small><strong>${esc(daten.name || 'dir')}</strong></div>
          <p class="sb-e-jahr">Edition 2026 / 27</p>
          <div class="sb-ornament" aria-hidden="true"><span></span>✦<span></span></div>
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
          <div><strong>${zahl(daten.punkte)}</strong><span>Punkte</span></div>
          <div><strong>${gesammelt.length}<small>/${karten.length}</small></strong><span>Karten</span></div>
          <div><strong>${prozent}%</strong><span>geschafft</span></div>
        </div>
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

  zeichnen();
  return { gehe, zuNeuen: () => { const v = verzeichnis.find(x => x.neu); gehe(v ? v.seite : 1); } };
}
