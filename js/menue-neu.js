/**
 * 🔔 Zahlen im Menü: Wo gibt es seit deinem letzten Besuch etwas Neues?
 *  - Seiten (Erfolge/Charts, Termine, Diskografie, Hinter den Zeilen, …): die Datenbank merkt sich
 *    jede Aktualisierung (update-103), der Browser merkt sich, wann du die Seite zuletzt besucht hast.
 *  - News: ungelesene News der letzten 30 Tage (nur für Mitglieder, wie auf der Startseite).
 * Die Zahl steht am Menüpunkt, an der Menügruppe und (zusammengezählt) am Menü-Knopf.
 */
import { supabase, newsGelesenLaden, newsIstNeu, NEU_TAGE } from './app.js';

const KEY = 'fanwelt-seiten-besucht';
const lesen = () => { try { return JSON.parse(localStorage.getItem(KEY) || 'null'); } catch { return null; } };
const merken = v => { try { localStorage.setItem(KEY, JSON.stringify(v)); } catch {} };

function stil() {
  if (document.getElementById('menue-neu-stil')) return;
  const s = document.createElement('style');
  s.id = 'menue-neu-stil';
  s.textContent = `.menue-knopf:has(.chat-zahl) .neu-zahl,.menue-knopf:has(.gb-zahl) .neu-zahl,.menue-knopf:has(.menue-punkt:not(.neu-zahl)) .neu-zahl{display:none!important}
.menue-gruppe > summary .neu-zahl{margin-left:.45em;margin-right:auto;vertical-align:.12em}
.menue-gruppe[open] > summary .neu-zahl{display:none}`;
  document.head.append(s);
}

function abzeichen(ziel, n, titel, extra = '') {
  if (!ziel) return;
  let b = ziel.querySelector(':scope > .neu-zahl');
  if (!n) { b?.remove(); return; }
  if (!b) { b = document.createElement('span'); b.className = 'nav-badge neu-zahl' + extra; ziel.append(b); }
  b.textContent = n > 99 ? '99+' : n;
  b.title = titel;
  b.setAttribute('aria-label', `${n} ${titel}`);
}

export async function starten(user, seite) {
  stil();
  const jetzt = new Date().toISOString();
  let besucht = lesen();
  if (!besucht) besucht = { _start: new Date(Date.now() - 3 * 864e5).toISOString() };   // beim ersten Mal: die letzten 3 Tage zählen
  if (seite) besucht[seite] = jetzt;
  merken(besucht);

  const zahlen = {};
  const seit = new Date(Date.now() - 30 * 864e5).toISOString();
  const { data, error } = await supabase.from('seiten_neuigkeiten').select('seite,zeitpunkt').gt('zeitpunkt', seit).limit(500);
  if (!error) for (const r of data || []) {
    if (r.seite === seite) continue;
    if (r.zeitpunkt > (besucht[r.seite] || besucht._start)) zahlen[r.seite] = (zahlen[r.seite] || 0) + 1;
  }

  // News (nur angemeldet): ungelesene der letzten 30 Tage
  if (user && seite !== 'news.html') {
    const gelesen = await newsGelesenLaden();
    if (gelesen) {
      const { data: news } = await supabase.from('news').select('id,created_at').eq('veroeffentlicht', true)
        .gt('created_at', new Date(Date.now() - NEU_TAGE * 864e5).toISOString()).limit(200);
      const n = (news || []).filter(x => newsIstNeu(x, gelesen)).length;
      if (n) zahlen['news.html'] = n;
    }
  }

  let summe = 0;
  for (const [s, n] of Object.entries(zahlen)) {
    const titel = s === 'news.html' ? 'ungelesene News' : n === 1 ? 'neue Aktualisierung' : 'neue Aktualisierungen';
    const links = document.querySelectorAll(`.menue-panel a[href="${s}"] .menue-name, .nav-schnell a[href="${s}"]`);
    if (!links.length) continue;   // Seite steht (für diese Person) nicht im Menü
    links.forEach(a => abzeichen(a, n, titel));
    summe += n;
  }
  // Menügruppen: Summe der Gruppe, solange sie zugeklappt ist
  document.querySelectorAll('.menue-gruppe').forEach(g => {
    const n = [...g.querySelectorAll('.neu-zahl')].reduce((a, b) => a + (parseInt(b.textContent) || 0), 0);
    abzeichen(g.querySelector('summary'), n, 'Neuigkeiten in diesem Bereich');
  });
  abzeichen(document.querySelector('.menue-knopf'), summe, 'Neuigkeiten im Menü', ' menue-punkt');
}
