// Hall of Fame – Monats-, Jahres- und ewige Bestenliste des Sammelalbums.
// Alles wird in der Datenbank berechnet (hall_of_fame), der Browser zeigt nur an.
import { supabase, initLayout, esc, msgHtml, pktWort } from '../app.js';

const root = document.getElementById('hall-of-fame');
await initLayout({ requireLogin: true });

const START = new Date(2026, 11, 1);          // Dezember 2026: der erste Monat der Hall of Fame
const heute = new Date();
const monate = [];
for (let d = new Date(heute.getFullYear(), heute.getMonth(), 1); d >= START; d = new Date(d.getFullYear(), d.getMonth() - 1, 1)) monate.push(d);
const jahre = [...new Set(monate.map(d => d.getFullYear()))];
const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-01`;
const monatName = d => d.toLocaleDateString('de-DE', { month: 'long', year: 'numeric' });
const nr = n => n ? '#' + String(n).padStart(4, '0') : '';
const zahl = n => Number(n || 0).toLocaleString('de-DE');

let art = 'monat', stichtag = iso(monate[0] || heute);

// Urkunden sind vorbereitet, aber noch geheim: erst auf true stellen, wenn sie angekündigt werden.
const URKUNDE_AKTIV = false;

root.innerHTML = `
  <header class="hof-kopf">
    <p class="eyebrow">✦ Fanwelt ✦</p>
    <h1>Hall of Fame</h1>
    <p class="hof-lead">Wer sammelt am fleißigsten? Jeden Monat startet die Rangliste neu – ${URKUNDE_AKTIV ? '<strong>die Top 3 bekommen eine Urkunde</strong> zum Speichern und Ausdrucken!' : 'wer landet ganz oben auf dem Treppchen?'} 🏆</p>
  </header>
  <div class="hof-wahl">
    <div class="sa-chips" role="tablist">
      <button type="button" class="sa-chip aktiv" data-art="monat">Monat</button>
      <button type="button" class="sa-chip" data-art="jahr">Jahr</button>
      <button type="button" class="sa-chip" data-art="ewig">Ewige Bestenliste</button>
    </div>
    <select id="hof-zeit" aria-label="Zeitraum wählen"></select>
  </div>
  <div id="hof-inhalt"><p class="meta">Lädt …</p></div>
  <details class="hof-regeln card" open>
    <summary><strong>So funktioniert's</strong></summary>
    <p>Für jede Sammelkarte bekommst du ${pktWort()}. Die Monatsrangliste startet am 1. jedes Monats bei null, die Jahresrangliste am 1. Januar. In der ewigen Bestenliste zählt alles.</p>
    <p class="meta">Jede Karte zählt in dem Monat, in dem sie in dein Album kam – auch geschenkte und rückwirkend vergebene. In der ewigen Bestenliste steht dein gesamter ${pktWort() === 'Sternenstaub' ? 'Sternenstaub' : 'Punktestand'}, genau wie im Sammelalbum. Das Team der Fanwelt läuft außer Konkurrenz. Du möchtest nicht in der Hall of Fame stehen? Das kannst du in deinem <a href="profil.html#steckbrief">Profil</a> ausschalten.</p>
  </details>`;
if (matchMedia('(max-width: 640px)').matches) root.querySelector('.hof-regeln').open = false;

const zeitWahl = document.getElementById('hof-zeit');
function zeitOptionen() {
  zeitWahl.hidden = art === 'ewig';
  zeitWahl.innerHTML = art === 'monat'
    ? monate.map(d => `<option value="${iso(d)}">${monatName(d)}</option>`).join('')
    : jahre.map(j => `<option value="${j}-01-01">${j}</option>`).join('');
  stichtag = zeitWahl.value || iso(heute);
}

function podest(l) {
  const [p1, p2, p3] = l;
  const platz = (e, n) => e ? `<a class="hof-pod hof-pod-${n}${e.eigenes ? ' hof-ich' : ''}" href="mitglied.html?nr=${e.nummer}">
      ${n === 1 ? '<span class="hof-krone" aria-hidden="true">👑</span>' : ''}
      <span class="ml-avatar" aria-hidden="true">${esc((e.username || '?').slice(0, 1).toUpperCase())}</span>
      <strong>${esc(e.username)}</strong><span class="ml-nr">${nr(e.nummer)}</span>
      <span class="hof-punkte">${zahl(e.punkte)} <small>${pktWort()}</small></span>
      <span class="hof-stufe">${e.platz}</span></a>` : `<div class="hof-pod hof-pod-${n} hof-frei"><span class="hof-stufe">${n}</span></div>`;
  return `<div class="hof-podest">${platz(p2, 2)}${platz(p1, 1)}${platz(p3, 3)}</div>`;
}

async function laden() {
  const box = document.getElementById('hof-inhalt');
  box.innerHTML = '<p class="meta">Lädt …</p>';
  const { data, error } = await supabase.rpc('hall_of_fame', { p_art: art, p_stichtag: art === 'ewig' ? null : stichtag });
  if (error || !data) { box.innerHTML = msgHtml('Die Hall of Fame ist gleich für dich da – bitte versuche es in einem Moment noch einmal.', 'warn'); return; }
  const l = data.liste || [];
  const titel = art === 'monat' ? monatName(new Date(stichtag)) : art === 'jahr' ? `Jahr ${stichtag.slice(0, 4)}` : 'Ewige Bestenliste';
  const vorbei = art === 'monat' && new Date(stichtag) < new Date(heute.getFullYear(), heute.getMonth(), 1);
  const ich = data.ich;
  let meins;
  const joker = data.joker || [];
  const meinJoker = joker.find(j => j.eigenes);
  if (data.ich_joker) meins = meinJoker ? `Du bist der Joker 🃏 – du stehst mit <strong>${zahl(meinJoker.punkte)} ${pktWort(true)}</strong> in der Liste, aber die Plätze gehen an die Fans. Wer hinter dir steht, rückt nach.` : 'Du bist der Joker 🃏 – sobald du in diesem Zeitraum Punkte hast, stehst du in der Liste.';
  else if (data.team) meins = 'Als Team läufst du außer Konkurrenz. 😊 <a href="urkunde.html?monat=' + stichtag.slice(0, 7) + '">Urkunde ansehen (Vorschau) →</a>';
  else if (data.ausgetragen) meins = 'Du hast dich aus der Hall of Fame ausgetragen. <a href="profil.html#steckbrief">Wieder mitmachen →</a>';
  else if (ich) meins = `Dein Platz: <strong>${ich.platz}.</strong> mit <strong>${zahl(ich.punkte)} ${pktWort(true)}</strong>`
    + (URKUNDE_AKTIV && vorbei && ich.platz <= 3 ? ` <a class="btn btn-small" href="urkunde.html?monat=${stichtag.slice(0, 7)}">🏆 Meine Urkunde</a>` : '');
  else meins = art === 'ewig' ? 'Sammle Karten, um in die Bestenliste zu kommen!' : `Du hast in diesem Zeitraum noch keine ${pktWort()} – <a href="sammelalbum.html">jetzt Karten sammeln →</a>`;

  // Fans ab Platz 4 und der Joker – nach Punkten einsortiert
  const rest = [...l.slice(3), ...joker].sort((a, b) => b.punkte - a.punkte);
  box.innerHTML = `
    <h2 class="hof-titel">${esc(titel)} <small>${data.teilnehmer} ${data.teilnehmer === 1 ? 'Sammler' : 'Sammler:innen'}</small></h2>
    <p class="hof-ich">${meins}</p>
    ${l.length ? podest(l) : `<p class="meta hof-leer">${art === 'monat' && !vorbei ? 'Der Monat hat gerade erst begonnen – wer holt sich Platz 1? ✨' : 'Hier ist noch niemand.'}</p>`}
    ${rest.length ? `<ol class="hof-liste">${rest.map(e => `<li class="${e.joker ? 'hof-joker' : ''}${e.eigenes ? ' hof-ich' : ''}">
        <span class="hof-platz">${e.joker ? '<span title="Joker – läuft außer Konkurrenz">🃏</span>' : e.platz + '.'}</span>
        <a href="mitglied.html?nr=${e.nummer}">${esc(e.username)}</a> <span class="ml-nr">${nr(e.nummer)}</span>${e.joker ? ' <span class="hof-joker-label">Joker</span>' : ''}
        <span class="hof-pkt">${zahl(e.punkte)} ${pktWort()}</span></li>`).join('')}</ol>` : ''}
    ${joker.length ? `<p class="meta hof-joker-info">🃏 Der Joker steht mit ${pktWort() === 'Sternenstaub' ? 'seinem Sternenstaub' : 'seinen Punkten'} in der Liste, läuft aber außer Konkurrenz – die Plätze gehen an die Fans.</p>` : ''}
    ${art === 'monat' && !vorbei ? `<p class="meta hof-hinweis">🏆 Am 1. des nächsten Monats stehen die Gewinner fest${URKUNDE_AKTIV ? ' – die Top 3 finden dann hier ihre Urkunde.' : '. <br>✨ Für die Top 3 ist gerade eine kleine Überraschung <strong>im Aufbau</strong> – bleib gespannt!'}</p>` : ''}`;
}

root.querySelector('.sa-chips').addEventListener('click', e => {
  const b = e.target.closest('[data-art]'); if (!b) return;
  art = b.dataset.art;
  root.querySelectorAll('[data-art]').forEach(x => x.classList.toggle('aktiv', x === b));
  zeitOptionen(); laden();
});
zeitWahl.addEventListener('change', () => { stichtag = zeitWahl.value; laden(); });
zeitOptionen();
laden();
