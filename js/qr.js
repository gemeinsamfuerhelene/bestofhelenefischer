// Kleiner QR-Code-Generator (Byte-Modus, Fehlerkorrektur M, Version 1–10), ohne fremde Bibliothek.
// Nach dem bekannten Verfahren von Project Nayuki (MIT) vereinfacht nachgebaut.
// qrMatrix(text) → Array von Zeilen mit true (dunkel) / false (hell)

const ECC_PRO_BLOCK = [-1, 10, 16, 26, 18, 24, 16, 18, 22, 22, 26];
const BLOECKE = [-1, 1, 1, 1, 2, 2, 4, 4, 4, 5, 5];

function rohModule(v) {
  let r = (16 * v + 128) * v + 64;
  if (v >= 2) { const n = Math.floor(v / 7) + 2; r -= (25 * n - 10) * n - 55; if (v >= 7) r -= 36; }
  return r;
}
const datenCodewoerter = v => Math.floor(rohModule(v) / 8) - ECC_PRO_BLOCK[v] * BLOECKE[v];

// Galoisfeld GF(256)
function mal(x, y) { let z = 0; for (let i = 7; i >= 0; i--) { z = (z << 1) ^ ((z >>> 7) * 0x11D); z ^= ((y >>> i) & 1) * x; } return z & 0xFF; }
function rsDivisor(grad) {
  const r = new Array(grad).fill(0); r[grad - 1] = 1; let root = 1;
  for (let i = 0; i < grad; i++) {
    for (let j = 0; j < r.length; j++) { r[j] = mal(r[j], root); if (j + 1 < r.length) r[j] ^= r[j + 1]; }
    root = mal(root, 0x02);
  }
  return r;
}
function rsRest(daten, div) {
  const r = div.map(() => 0);
  for (const b of daten) { const f = b ^ r.shift(); r.push(0); div.forEach((c, i) => { r[i] ^= mal(c, f); }); }
  return r;
}

export function qrMatrix(text) {
  const bytes = [...new TextEncoder().encode(text)];
  let v = 1;
  for (; v <= 10; v++) if (4 + (v < 10 ? 8 : 16) + bytes.length * 8 <= datenCodewoerter(v) * 8) break;
  if (v > 10) throw new Error('Text zu lang für den QR-Code');
  // Bitstrom
  const bits = []; const push = (val, n) => { for (let i = n - 1; i >= 0; i--) bits.push((val >>> i) & 1); };
  push(4, 4); push(bytes.length, v < 10 ? 8 : 16); bytes.forEach(b => push(b, 8));
  const kap = datenCodewoerter(v) * 8;
  push(0, Math.min(4, kap - bits.length)); push(0, (8 - bits.length % 8) % 8);
  for (let pad = 0xEC; bits.length < kap; pad ^= 0xEC ^ 0x11) push(pad, 8);
  const daten = []; for (let i = 0; i < bits.length; i += 8) daten.push(bits.slice(i, i + 8).reduce((a, b) => (a << 1) | b, 0));
  // Blöcke + Fehlerkorrektur, verschränkt
  const nb = BLOECKE[v], ecl = ECC_PRO_BLOCK[v], roh = Math.floor(rohModule(v) / 8);
  const kurz = nb - roh % nb, kurzLen = Math.floor(roh / nb);
  const div = rsDivisor(ecl), bl = [];
  for (let i = 0, k = 0; i < nb; i++) {
    const d = daten.slice(k, k + kurzLen - ecl + (i < kurz ? 0 : 1)); k += d.length;
    const e = rsRest(d, div); if (i < kurz) d.push(0); bl.push(d.concat(e));
  }
  const alle = [];
  for (let i = 0; i < bl[0].length; i++) bl.forEach((b, j) => { if (i !== kurzLen - ecl || j >= kurz) alle.push(b[i]); });

  const n = v * 4 + 17;
  const m = Array.from({ length: n }, () => new Array(n).fill(false));
  const fest = Array.from({ length: n }, () => new Array(n).fill(false));
  const setz = (x, y, d) => { m[y][x] = d; fest[y][x] = true; };
  for (let i = 0; i < n; i++) { setz(6, i, i % 2 === 0); setz(i, 6, i % 2 === 0); }
  const finder = (x, y) => { for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) {
    const d = Math.max(Math.abs(dx), Math.abs(dy)), xx = x + dx, yy = y + dy;
    if (xx >= 0 && xx < n && yy >= 0 && yy < n) setz(xx, yy, d !== 2 && d !== 4); } };
  finder(3, 3); finder(n - 4, 3); finder(3, n - 4);
  // Ausrichtungsmuster
  const pos = v === 1 ? [] : (() => { const z = Math.floor(v / 7) + 2, s = Math.ceil((v * 4 + 4) / (z * 2 - 2)) * 2, r = [6];
    for (let p = n - 7; r.length < z; p -= s) r.splice(1, 0, p); return r; })();
  pos.forEach((a, i) => pos.forEach((b, j) => {
    if ((i === 0 && j === 0) || (i === 0 && j === pos.length - 1) || (i === pos.length - 1 && j === 0)) return;
    for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) setz(a + dx, b + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1);
  }));
  // Platz für Formatinfo reservieren
  const format = maske => {
    const d = (0 << 3) | maske; let r = d;            // Fehlerkorrektur M = 00
    for (let i = 0; i < 10; i++) r = (r << 1) ^ ((r >>> 9) * 0x537);
    const b = ((d << 10) | r) ^ 0x5412, bit = i => ((b >>> i) & 1) === 1;
    for (let i = 0; i <= 5; i++) setz(8, i, bit(i));
    setz(8, 7, bit(6)); setz(8, 8, bit(7)); setz(7, 8, bit(8));
    for (let i = 9; i < 15; i++) setz(14 - i, 8, bit(i));
    for (let i = 0; i < 8; i++) setz(n - 1 - i, 8, bit(i));
    for (let i = 8; i < 15; i++) setz(8, n - 15 + i, bit(i));
    setz(8, n - 8, true);
  };
  format(0);
  if (v >= 7) {
    let r = v; for (let i = 0; i < 12; i++) r = (r << 1) ^ ((r >>> 11) * 0x1F25);
    const b = (v << 12) | r;
    for (let i = 0; i < 18; i++) { const d = ((b >>> i) & 1) === 1, a = n - 11 + i % 3, c = Math.floor(i / 3); setz(a, c, d); setz(c, a, d); }
  }
  // Daten im Zickzack
  let i = 0;
  for (let rechts = n - 1; rechts >= 1; rechts -= 2) {
    if (rechts === 6) rechts = 5;
    for (let vert = 0; vert < n; vert++) for (let j = 0; j < 2; j++) {
      const x = rechts - j, hoch = ((rechts + 1) & 2) === 0, y = hoch ? n - 1 - vert : vert;
      if (!fest[y][x] && i < alle.length * 8) { m[y][x] = ((alle[i >>> 3] >>> (7 - (i & 7))) & 1) === 1; i++; }
    }
  }
  // Maske 0: (x + y) % 2 == 0
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (!fest[y][x] && (x + y) % 2 === 0) m[y][x] = !m[y][x];
  format(0);
  return m;
}

// QR-Code auf ein Canvas zeichnen (x, y = linke obere Ecke, groesse = Kantenlänge inkl. Rand)
export function qrZeichnen(ctx, text, x, y, groesse, dunkel = '#3a0409', hell = '#fffaf0') {
  const m = qrMatrix(text), n = m.length, rand = 2, z = groesse / (n + rand * 2);
  ctx.fillStyle = hell; ctx.beginPath(); ctx.roundRect(x, y, groesse, groesse, z * 1.5); ctx.fill();
  ctx.fillStyle = dunkel;
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (m[r][c]) ctx.fillRect(x + (c + rand) * z, y + (r + rand) * z, Math.ceil(z), Math.ceil(z));
}
