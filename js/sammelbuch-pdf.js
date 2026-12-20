// 📖 Das Sammelalbum als PDF-Buch zum Herunterladen.
// Jede Seite wird im Browser auf eine Leinwand gezeichnet und als Bild in ein PDF (A5) gelegt.
// Kommt ohne fremde Bibliothek aus: der kleine PDF-Schreiber steht unten in dieser Datei.

const W = 1050, H = 1485;                       // Seitengröße in Pixeln (A5-Format)
const PT_W = 419.53, PT_H = 595.28;             // A5 in PDF-Punkten
const SERIF = 'Georgia, "Times New Roman", serif';
const SANS = 'system-ui, -apple-system, "Segoe UI", Roboto, Arial, sans-serif';
const SCRIPT = '"Fanwelt Script", Sacramento, "Segoe Script", cursive';
const TINTE = '#3b0a10', GOLD = '#f3dc8c', BORDEAUX = '#8f1a24';
const PRO_SEITE = 6;

export async function albumPdf(o, fortschritt = () => {}) {
  const { karten, kategorien, editionen, daten, fanpass = {}, pflicht = karten, pflichtHat = [], bonus = [], prozent = 0 } = o;
  try { await document.fonts.load(`60px ${SCRIPT}`); } catch { /* egal */ }
  const katVon = id => kategorien.find(c => c.id === id) || { name: 'Weitere Karten', icon: '✦' };
  const nr = k => karten.indexOf(k) + 1;
  const fpNr = fanpass.nummer ? '#' + String(fanpass.nummer).padStart(4, '0') : '';
  const fpSeit = fanpass.seit ? new Date(fanpass.seit).toLocaleDateString('de-DE', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Europe/Berlin' }) : '';
  const name = fanpass.username || daten.name || 'Fan';

  // ---------- Bilder der gesammelten Karten laden ----------
  const bilder = new Map();
  await Promise.all(karten.filter(k => k.hat && k.bild_url).map(k => new Promise(res => {
    const i = new Image(); i.onload = () => { bilder.set(k.id, i); res(); }; i.onerror = res; i.src = k.bild_url;
  })));

  // ---------- Seitenplan (wie im Buch) ----------
  const inhalt = [], verzeichnis = [];
  const mitKarten = kategorien.filter(c => karten.some(k => k.kategorie_id === c.id));
  for (const c of mitKarten) {
    const liste = karten.filter(k => k.kategorie_id === c.id), teile = [];
    if (liste.some(k => k.edition_id)) {
      for (const e of editionen) { const l = liste.filter(k => k.edition_id === e.id); if (l.length) teile.push([e.name, l]); }
      const rest = liste.filter(k => !k.edition_id); if (rest.length) teile.push(['', rest]);
    } else teile.push(['', liste]);
    verzeichnis.push({ c, start: inhalt.length, hat: liste.filter(k => k.hat).length, von: liste.length });
    for (const [titel, l] of teile) for (let i = 0; i < l.length; i += PRO_SEITE)
      inhalt.push({ c, titel, karten: l.slice(i, i + PRO_SEITE), alle: liste, erste: i === 0 && titel === teile[0][0] });
  }
  const ERSTE = 4;   // 1 Einband, 2 Widmung, 3 Inhalt, ab 4 Karten
  const seiten = ['einband', 'widmung', 'inhalt', ...inhalt.map(s => s), 'rueckseite'];

  // ---------- Zeichenhilfen ----------
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const x = c.getContext('2d');
  const rr = (px, py, w, h, r) => { x.beginPath(); x.roundRect(px, py, w, h, r); };
  const text = (t, px, py, font, farbe, ausr = 'center') => { x.font = font; x.fillStyle = farbe; x.textAlign = ausr; x.fillText(t, px, py); };
  const umbruch = (t, maxB, font) => {
    x.font = font; const woerter = String(t).split(/\s+/), z = []; let akt = '';
    for (const w of woerter) { const v = akt ? akt + ' ' + w : w; if (x.measureText(v).width > maxB && akt) { z.push(akt); akt = w; } else akt = v; }
    if (akt) z.push(akt); return z;
  };
  const sterne = s => '★'.repeat({ 'Gewöhnlich': 1, 'Selten': 2, 'Episch': 3, 'Legendär': 4 }[s] || 1);
  function papier() {
    x.fillStyle = '#fbf5e8'; x.fillRect(0, 0, W, H);
    const g = x.createRadialGradient(W / 2, H * .4, 100, W / 2, H / 2, H * .75);
    g.addColorStop(0, 'rgba(255,255,255,.6)'); g.addColorStop(1, 'rgba(160,110,50,.16)');
    x.fillStyle = g; x.fillRect(0, 0, W, H);
  }
  function fuss(n) {
    text('helene-fanwelt.de', 70, H - 50, `600 20px ${SANS}`, 'rgba(59,10,16,.5)', 'left');
    text(String(n), W - 70, H - 50, `600 22px ${SANS}`, 'rgba(59,10,16,.5)', 'right');
  }
  function leder() {
    const g = x.createRadialGradient(W * .4, H * .3, 60, W / 2, H / 2, H * .8);
    g.addColorStop(0, '#9e1422'); g.addColorStop(.55, '#6a0a14'); g.addColorStop(1, '#3a0509');
    x.fillStyle = g; x.fillRect(0, 0, W, H);
    x.strokeStyle = 'rgba(243,220,140,.7)'; x.lineWidth = 4; rr(46, 46, W - 92, H - 92, 22); x.stroke();
    x.strokeStyle = 'rgba(243,220,140,.25)'; x.lineWidth = 2; rr(62, 62, W - 124, H - 124, 16); x.stroke();
  }
  function ecken(px, py, w, h) {
    x.fillStyle = 'rgba(40,20,10,.85)'; const s = w * .2;
    [[px - 4, py - 4, 1, 1], [px + w + 4, py - 4, -1, 1], [px + w + 4, py + h + 4, -1, -1], [px - 4, py + h + 4, 1, -1]].forEach(([ex, ey, dx, dy]) => {
      x.beginPath(); x.moveTo(ex, ey); x.lineTo(ex + s * dx, ey); x.lineTo(ex, ey + s * dy); x.closePath(); x.fill();
    });
  }
  // Eine eingeklebte Karte (vereinfachte Vorderseite)
  function karte(k, px, py, w, h) {
    const farbe = /^#[0-9a-f]{6}$/i.test(k.farbe || '') ? k.farbe : '#b8121c';
    x.save(); x.translate(px + w / 2, py + h / 2); x.rotate((((nr(k) * 37) % 7) - 3) * .45 * Math.PI / 180); x.translate(-w / 2, -h / 2);
    x.shadowColor = 'rgba(60,20,10,.35)'; x.shadowBlur = 16; x.shadowOffsetY = 6;
    const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, farbe); g.addColorStop(1, '#2a0408');
    rr(0, 0, w, h, 16); x.fillStyle = g; x.fill(); x.shadowColor = 'transparent';
    x.strokeStyle = k.seltenheit === 'Legendär' ? 'rgba(255,255,255,.9)' : 'rgba(255,255,255,.5)'; x.lineWidth = 2; rr(8, 8, w - 16, h - 16, 10); x.stroke();
    text(sterne(k.seltenheit), 20, 38, `18px ${SANS}`, '#fff', 'left');
    text(k.edition || 'WIR', w - 20, 38, `600 15px ${SERIF}`, '#fff', 'right');
    const bx = 18, by = 52, bw = w - 36, bh = bw * .6, img = bilder.get(k.id);
    x.save(); rr(bx, by, bw, bh, 8); x.clip();
    if (img) x.drawImage(img, bx, by, bw, bh); else { x.fillStyle = 'rgba(0,0,0,.25)'; x.fillRect(bx, by, bw, bh); text(k.icon || '✦', w / 2, by + bh / 2 + 18, `48px ${SANS}`, '#fff'); }
    x.restore(); x.strokeStyle = 'rgba(255,255,255,.6)'; x.lineWidth = 1.5; rr(bx, by, bw, bh, 8); x.stroke();
    const z = umbruch(String(k.titel).toUpperCase(), w - 40, `700 19px ${SERIF}`).slice(0, 3);
    z.forEach((l, i) => text(l, w / 2, by + bh + 34 + i * 23, `700 19px ${SERIF}`, '#fff'));
    if (k.untertitel) umbruch(k.untertitel, w - 40, `14px ${SANS}`).slice(0, 2).forEach((l, i) => text(l, w / 2, by + bh + 40 + z.length * 23 + i * 18, `14px ${SANS}`, 'rgba(255,255,255,.85)'));
    x.fillStyle = 'rgba(255,255,255,.4)'; x.fillRect(18, h - 48, w - 36, 1);
    text(String(k.seltenheit).toUpperCase(), 20, h - 22, `700 13px ${SANS}`, '#fff', 'left');
    text('+' + (Number(k.punkte) || 0), w - 20, h - 22, `700 15px ${SANS}`, '#fff', 'right');
    x.restore();
    ecken(px, py, w, h);
  }
  // Ein leerer Platz
  function platz(k, px, py, w, h) {
    x.save(); x.setLineDash(k.seltenheit === 'Legendär' ? [] : [12, 8]);
    x.strokeStyle = k.seltenheit === 'Legendär' ? '#c99a3c' : 'rgba(59,10,16,.32)'; x.lineWidth = 3;
    rr(px, py, w, h, 16); x.fillStyle = 'rgba(143,26,36,.04)'; x.fill(); x.stroke(); x.restore();
    text('Nr. ' + nr(k), px + w / 2, py + 40, `800 18px ${SANS}`, 'rgba(59,10,16,.5)');
    x.globalAlpha = .45; text(k.bedingung === 'geheim' ? '?' : (k.icon || '✦'), px + w / 2, py + h * .42, `56px ${SANS}`, TINTE); x.globalAlpha = 1;
    umbruch(k.titel, w - 30, `20px ${SERIF}`).slice(0, 3).forEach((l, i) => text(l, px + w / 2, py + h * .62 + i * 25, `20px ${SERIF}`, 'rgba(59,10,16,.8)'));
    text(sterne(k.seltenheit), px + 18, py + h - 20, `16px ${SANS}`, 'rgba(59,10,16,.55)', 'left');
    text('+' + (Number(k.punkte) || 0), px + w - 18, py + h - 20, `700 16px ${SANS}`, 'rgba(59,10,16,.55)', 'right');
  }
  function plakette(t, px, py, farbe, schrift = '#fff') {
    x.font = `900 15px ${SANS}`; const b = x.measureText(t).width + 26;
    rr(px - b / 2, py - 15, b, 28, 14); x.fillStyle = farbe; x.fill(); text(t, px, py + 5, `900 15px ${SANS}`, schrift);
  }

  // ---------- Seiten zeichnen ----------
  function seite(s, n) {
    x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, W, H);
    if (s === 'einband') {
      leder();
      text('✦  W I R   S A M M E L N  ✦', W / 2, 190, `800 30px ${SANS}`, GOLD);
      text('Mein', W / 2, 320, `700 110px ${SERIF}`, GOLD); text('Sammelalbum', W / 2, 440, `700 110px ${SERIF}`, GOLD);
      text('Helene Fischer Fanwelt', W / 2, 510, `italic 38px ${SERIF}`, '#ffe7a8');
      // Fanpass
      x.save(); x.translate(W / 2, 800); x.rotate(-2 * Math.PI / 180);
      const fw = 620, fh = 400; x.translate(-fw / 2, -fh / 2);
      x.shadowColor = 'rgba(0,0,0,.5)'; x.shadowBlur = 30; x.shadowOffsetY = 12;
      const g = x.createLinearGradient(0, 0, 0, fh); g.addColorStop(0, '#fffaf0'); g.addColorStop(1, '#f6e6bd');
      rr(0, 0, fw, fh, 20); x.fillStyle = g; x.fill(); x.shadowColor = 'transparent';
      x.save(); rr(0, 0, fw, 70, 20); x.clip(); x.fillStyle = '#a3101a'; x.fillRect(0, 0, fw, 70); x.restore();
      text('✦ FANPASS', 26, 46, `800 24px ${SANS}`, '#fff', 'left'); text(fpNr, fw - 26, 46, `800 24px ${SANS}`, '#fff', 'right');
      text(name, 26, 160, `400 84px ${SCRIPT}`, BORDEAUX, 'left');
      let zy = 220;
      const feld = (t, v, px) => { text(t.toUpperCase(), px, zy, `800 15px ${SANS}`, 'rgba(59,10,16,.6)', 'left'); text(v, px, zy + 32, `700 26px ${SANS}`, TINTE, 'left'); };
      if (fpSeit) feld('Mitglied seit', fpSeit, 26);
      if (fanpass.fan_seit) feld('Helene-Fan seit', String(fanpass.fan_seit), 340);
      zy += 80;
      const lieb = fanpass.lieblingssong ? ['Lieblingssong', fanpass.lieblingssong] : fanpass.lieblingsalbum ? ['Lieblingsalbum', fanpass.lieblingsalbum] : null;
      if (lieb) feld(lieb[0], '„' + lieb[1] + '“', 26);
      x.strokeStyle = 'rgba(143,26,36,.4)'; x.setLineDash([6, 5]); x.beginPath(); x.moveTo(26, fh - 50); x.lineTo(fw - 26, fh - 50); x.stroke(); x.setLineDash([]);
      text('HELENE FISCHER FANWELT', fw / 2, fh - 20, `800 16px ${SANS}`, '#a3101a');
      x.restore();
      text('EDITION 2026 / 27', W / 2, 1110, `600 28px ${SANS}`, GOLD);
      text('✦', W / 2, 1250, `60px ${SERIF}`, GOLD);
      return;
    }
    if (s === 'rueckseite') {
      leder(); text('✦  ✦  ✦', W / 2, 560, `40px ${SERIF}`, GOLD);
      text('Fortsetzung folgt …', W / 2, 660, `italic 56px ${SERIF}`, '#ffe7a8');
      text('Danke, dass du Teil unseres WIR bist.', W / 2, 740, `26px ${SANS}`, 'rgba(255,255,255,.85)');
      text('HELENE-FANWELT.DE', W / 2, H - 150, `800 26px ${SANS}`, GOLD);
      text('Inoffizielle Fanseite – keine Aktion von Helene Fischer oder ihrem Label', W / 2, H - 112, `18px ${SANS}`, 'rgba(255,255,255,.6)');
      return;
    }
    papier();
    if (s === 'widmung') {
      text('DIESES ALBUM GEHÖRT', W / 2, 300, `600 30px ${SANS}`, 'rgba(59,10,16,.7)');
      text(name, W / 2, 430, `400 120px ${SCRIPT}`, BORDEAUX);
      x.save(); x.translate(W / 2, 620); x.rotate(-12 * Math.PI / 180);
      x.strokeStyle = 'rgba(143,26,36,.55)'; x.lineWidth = 5; x.beginPath(); x.arc(0, 0, 110, 0, Math.PI * 2); x.stroke();
      x.lineWidth = 2; x.beginPath(); x.arc(0, 0, 98, 0, Math.PI * 2); x.stroke();
      text('✦', 0, -10, `48px ${SERIF}`, 'rgba(143,26,36,.6)'); text('FANWELT', 0, 40, `800 22px ${SANS}`, 'rgba(143,26,36,.6)'); text('WIR SAMMELN', 0, 66, `800 16px ${SANS}`, 'rgba(143,26,36,.6)');
      x.restore();
      const z = [[Number(daten.punkte || 0).toLocaleString('de-DE'), 'PUNKTE'], [`${pflichtHat.length}/${pflicht.length}`, 'ALBUM-KARTEN'], [`${prozent} %`, prozent >= 100 ? 'KOMPLETT!' : 'GESCHAFFT']];
      z.forEach(([v, t], i) => {
        const cx = W / 2 + (i - 1) * 270; rr(cx - 120, 820, 240, 140, 20); x.fillStyle = 'rgba(255,255,255,.55)'; x.fill();
        x.strokeStyle = 'rgba(143,26,36,.3)'; x.lineWidth = 2; x.stroke();
        text(v, cx, 900, `700 50px ${SERIF}`, BORDEAUX); text(t, cx, 935, `700 17px ${SANS}`, 'rgba(59,10,16,.7)');
      });
      if (bonus.length) text(`+ ${bonus.filter(k => k.hat).length} von ${bonus.length} Bonuskarten`, W / 2, 1020, `24px ${SANS}`, 'rgba(59,10,16,.7)');
      text(daten.album?.name ? `Sammelalbum ${daten.album.name}` : 'Sammelalbum', W / 2, 1120, `400 62px ${SCRIPT}`, BORDEAUX);
      text('Stand: ' + new Date().toLocaleDateString('de-DE', { day: 'numeric', month: 'long', year: 'numeric' }), W / 2, 1180, `22px ${SANS}`, 'rgba(59,10,16,.55)');
      fuss(n); return;
    }
    if (s === 'inhalt') {
      text('Inhalt', W / 2, 190, `700 64px ${SERIF}`, BORDEAUX);
      verzeichnis.forEach((v, i) => {
        const y = 290 + i * 62;
        text(`${v.c.icon || '✦'}  ${v.c.name}`, 90, y, `30px ${SANS}`, TINTE, 'left');
        const r = `${v.hat}/${v.von} · S. ${v.start + ERSTE}`;
        text(r, W - 90, y, `700 26px ${SANS}`, TINTE, 'right');
        x.font = `30px ${SANS}`; const a = 90 + x.measureText(`${v.c.icon || '✦'}  ${v.c.name}`).width + 14;
        x.font = `700 26px ${SANS}`; const b = W - 90 - x.measureText(r).width - 14;
        x.strokeStyle = 'rgba(59,10,16,.3)'; x.setLineDash([3, 7]); x.lineWidth = 2; x.beginPath(); x.moveTo(a, y - 6); x.lineTo(b, y - 6); x.stroke(); x.setLineDash([]);
      });
      fuss(n); return;
    }
    // Kartenseite
    const farbe = /^#[0-9a-f]{6}$/i.test(s.c.farbe || '') ? s.c.farbe : BORDEAUX;
    text(`${s.c.icon || '✦'} ${s.c.name}`, 70, 120, `700 44px ${SERIF}`, TINTE, 'left');
    text(`${s.alle.filter(k => k.hat).length} von ${s.alle.length}`, W - 70, 120, `800 24px ${SANS}`, farbe, 'right');
    let oben = 150;
    if (s.titel && s.titel !== s.c.name) { text('„' + s.titel + '“', 70, 200, `400 56px ${SCRIPT}`, BORDEAUX, 'left'); oben = 225; }
    x.fillStyle = farbe; x.fillRect(70, oben, W - 140, 4);
    const kw = 270, kh = kw * 1.4, gx = (W - 140 - 3 * kw) / 2, startY = oben + 60;
    s.karten.forEach((k, i) => {
      const px = 70 + (i % 3) * (kw + gx), py = startY + Math.floor(i / 3) * (kh + 70);
      if (k.hat) karte(k, px, py, kw, kh); else platz(k, px, py, kw, kh);
      if (k.bonus) plakette(k.bedingung === 'album_komplett' ? 'BELOHNUNG' : 'BONUS', px + kw / 2, py + kh + 4, '#4b2a6b');
    });
    fuss(n);
  }

  // ---------- PDF bauen ----------
  const jpegs = [];
  for (let i = 0; i < seiten.length; i++) {
    seite(seiten[i], i + 1);
    const blob = await new Promise(r => c.toBlob(r, 'image/jpeg', .86));
    jpegs.push(new Uint8Array(await blob.arrayBuffer()));
    fortschritt(i + 1, seiten.length);
    await new Promise(r => setTimeout(r, 0));   // Browser zwischendurch atmen lassen
  }
  return pdfAusJpegs(jpegs, `Sammelalbum ${name}`);
}

// ---------- Mini-PDF-Schreiber: eine JPEG-Seite pro Blatt ----------
function pdfAusJpegs(jpegs, titel) {
  const enc = new TextEncoder(), teile = [], offs = [];
  let laenge = 0;
  const add = t => { const b = typeof t === 'string' ? enc.encode(t) : t; teile.push(b); laenge += b.length; };
  const obj = (nrObj, kopf, strom) => {
    offs[nrObj] = laenge; add(`${nrObj} 0 obj\n${kopf}\n`);
    if (strom) { add('stream\n'); add(strom); add('\nendstream\n'); }
    add('endobj\n');
  };
  const n = jpegs.length, kids = [];
  for (let i = 0; i < n; i++) kids.push(`${3 + i * 3} 0 R`);
  add('%PDF-1.4\n%\xE2\xE3\xCF\xD3\n');
  obj(1, '<< /Type /Catalog /Pages 2 0 R >>');
  obj(2, `<< /Type /Pages /Kids [${kids.join(' ')}] /Count ${n} >>`);
  jpegs.forEach((j, i) => {
    const p = 3 + i * 3, inh = p + 1, img = p + 2;
    obj(p, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PT_W} ${PT_H}] /Resources << /XObject << /Im${i} ${img} 0 R >> >> /Contents ${inh} 0 R >>`);
    const s = enc.encode(`q ${PT_W} 0 0 ${PT_H} 0 0 cm /Im${i} Do Q`);
    obj(inh, `<< /Length ${s.length} >>`, s);
    obj(img, `<< /Type /XObject /Subtype /Image /Width ${W} /Height ${H} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${j.length} >>`, j);
  });
  const info = 3 + n * 3;
  const pdfText = t => '(' + String(t).replace(/[^\x20-\x7e]/g, c => ({ 'ä': 'ae', 'ö': 'oe', 'ü': 'ue', 'Ä': 'Ae', 'Ö': 'Oe', 'Ü': 'Ue', 'ß': 'ss' }[c] || '')).replace(/[()\\]/g, '\\$&') + ')';
  obj(info, `<< /Title ${pdfText(titel)} /Producer (Helene Fischer Fanwelt) >>`);
  const xref = laenge;
  let t = `xref\n0 ${info + 1}\n0000000000 65535 f \n`;
  for (let i = 1; i <= info; i++) t += String(offs[i]).padStart(10, '0') + ' 00000 n \n';
  add(t + `trailer\n<< /Size ${info + 1} /Root 1 0 R /Info ${info} 0 R >>\nstartxref\n${xref}\n%%EOF\n`);
  return new Blob(teile, { type: 'application/pdf' });
}
