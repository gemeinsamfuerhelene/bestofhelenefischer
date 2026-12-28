// „Mein Sammelalbum“ – WIR SAMMELN.
// Alle Zahlen kommen fertig berechnet aus der Datenbank (mein_sammelalbum):
// Der Browser zeigt nur an, er kann nichts freischalten.
import { supabase, initLayout, esc, msgHtml, SAMMELALBUM_FUER_ALLE, pktWort } from '../app.js';
import { karteHtml, drehkarteHtml, sternenstaub } from '../sammelkarte.js';
import { sammelbuch } from '../sammelbuch.js';

const root = document.getElementById('sammelalbum');
const { profile } = await initLayout({ requireLogin: true });
if (!SAMMELALBUM_FUER_ALLE && !profile?.is_admin) {   // noch in Arbeit: nur für Admins
  location.replace('mein-bereich.html');
  await new Promise(() => {});
}

const datum = d => new Date(d).toLocaleDateString('de-DE', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Europe/Berlin' });
const tagMonat = d => new Date(d + 'T12:00:00').toLocaleDateString('de-DE', { day: 'numeric', month: 'long' });
const zahl = n => Number(n || 0).toLocaleString('de-DE');

// Wie der Fortschritt einer Bedingung heißt
const EINHEIT = {
  mitglied_tage: 'Tagen Mitgliedschaft', besuchstage: 'Besuchstagen', besuch_serie: 'Tagen in Folge (dein Rekord)',
  toplisten: 'vollständigen Top-Listen', voting: 'Fan-Votings', erlebnisse: 'gewerteten Konzerterlebnissen',
  touren: 'Tourneen', chat: 'Chat-Nachrichten', gaestebuch: 'Gästebuch-Einträgen',
  seiten: 'Bereichen entdeckt', news: 'gelesenen News', artikel: 'gelesenen Beiträgen', steckbriefe: 'Steckbriefen angeschaut',
  chattage: 'Chat-Tagen', lieblingssongs: 'Lieblingssongs gewählt',
  karten: 'gesammelten Karten', get punkte_gesamt() { return pktWort(true); }, erwaehnungen: '@-Erwähnungen', geburtstagsgruss: 'Geburtstagsgrüßen',
  hfsc_stimmen: 'Stimmzetteln', hfsc_vorrunden: 'Vorrunden abgestimmt', hfsc_halbfinale: 'Halbfinalen abgestimmt', hfsc_alle: 'Runden abgestimmt',
};
const LINK = {
  toplisten: ['ranking.html', 'Zu den Top-Listen'], voting: ['voting.html', 'Zum Voting-Archiv'], erlebnisse: ['erlebnisse.html', 'Erlebnis teilen'],
  touren: ['erlebnisse.html', 'Erlebnis teilen'], chat: ['chat.html', 'Zum Fan-Chat'], gaestebuch: ['gaestebuch.html', 'Zum Gästebuch'],
  profil: ['profil.html', 'Profil ergänzen'], lieblingssong_album: ['profil.html#steckbrief', 'Im Steckbrief wählen'],
  voting_album: ['voting.html', 'Zum Voting-Archiv'], tour: ['erlebnisse.html', 'Erlebnis teilen'],
  news: ['news.html', 'Zu den News'], artikel: ['hinter-den-zeilen.html', 'Hinter den Zeilen lesen'], steckbriefe: ['mitglieder.html', 'Zu den Mitgliedern'],
  fanpass: ['fanpass.html', 'Zum Fanpass'], chattage: ['chat.html', 'Zum Fan-Chat'], steckbrief_komplett: ['profil.html#steckbrief', 'Steckbrief ausfüllen'],
  lieblingssongs: ['profil.html#steckbrief', 'Lieblingssongs wählen'], hof_platz: ['hall-of-fame.html', 'Zur Hall of Fame'],
  erwaehnungen: ['chat.html', 'Zum Fan-Chat'], geburtstagsgruss: ['chat.html', 'Zum Fan-Chat'], chat_zeitfenster: ['chat.html', 'Zum Fan-Chat'],
  hfsc_region: ['song-contest.html', 'Zum Song Contest'], hfsc_stimmen: ['song-contest.html', 'Zum Song Contest'],
  hfsc_vorrunden: ['song-contest.html', 'Zum Song Contest'], hfsc_halbfinale: ['song-contest.html', 'Zum Song Contest'],
  hfsc_finale: ['song-contest.html', 'Zum Song Contest'], hfsc_alle: ['song-contest.html', 'Zum Song Contest'], hfsc_douze: ['song-contest.html', 'Zum Song Contest'],
};
const linkVon = k => ['topliste_album', 'topliste_geteilt_album'].includes(k.bedingung) && k.bedingung_text
  ? [`ranking.html?album=${encodeURIComponent(k.bedingung_text)}`, k.bedingung === 'topliste_album' ? 'Top-Liste puzzeln' : 'Zur Top-Liste']
  : LINK[k.bedingung];

// Fanpass-Daten für den Einband des Buch-Albums
let fanpass = { username: profile?.username || '', seit: profile?.created_at || null, nummer: null };
try { const r = await supabase.rpc('mein_fanpass'); if (!r.error && r.data) fanpass = { ...fanpass, ...r.data }; } catch { /* ohne Nummer */ }
fanpass.lieblingssong = profile?.lieblingssong || ''; fanpass.lieblingsalbum = profile?.lieblingsalbum || ''; fanpass.fan_seit = profile?.fan_seit || null;

let daten;
try {
  const { data, error } = await supabase.rpc('mein_sammelalbum');
  if (error) throw error;
  daten = data;
} catch (err) {
  root.innerHTML = `<h1>Mein Sammelalbum</h1>${msgHtml('Das Sammelalbum ist gleich für dich da – bitte versuche es in einem Moment noch einmal.', 'warn')}`;
  throw err;
}

const kategorien = daten.kategorien || [];
const katVon = id => kategorien.find(c => c.id === id) || { name: 'Weitere Karten', icon: '✦' };
const editionen = daten.editionen || [];
const edVon = id => editionen.find(e => e.id === id);
const karten = (daten.karten || []).map(k => {
  const ed = edVon(k.edition_id);
  return { ...k, icon: ed ? '💿' : katVon(k.kategorie_id).icon, farbe: ed?.farbe || katVon(k.kategorie_id).farbe, edition: ed?.kurz, hat: !!k.am };
});
// Fortschritt der goldenen Abschlusskarte: wie viele Karten der Edition schon da sind
for (const k of karten) if (k.bedingung === 'edition_komplett') {
  const rest = karten.filter(x => x.edition_id === k.edition_id && x.id !== k.id);
  k.aktuell = rest.filter(x => x.hat).length; k.ziel = rest.length; k.einheit = 'Karten der Edition';
}
const gesammelt = karten.filter(k => k.hat);
const neue = karten.filter(k => k.neu);
// Album komplett = alle Pflichtkarten; Bonuskarten (zeitlich begrenzt, Glück, nur für wenige) zählen nicht mit
const pflicht = karten.filter(k => !k.bonus);
const pflichtHat = pflicht.filter(k => k.hat);
const bonus = karten.filter(k => k.bonus);
const prozent = pflicht.length ? Math.round(pflichtHat.length / pflicht.length * 100) : 0;
const albumEnde = daten.album?.ende ? new Date(daten.album.ende + 'T23:59:59+02:00') : null;
const restTage = albumEnde ? Math.max(0, Math.ceil((albumEnde - Date.now()) / 864e5)) : null;

// Nächster Meilenstein: die offene Karte, der du am nächsten bist
const anteil = k => k.aktuell == null || !k.ziel || k.ziel <= 1 ? -1 : Math.min(1, k.aktuell / k.ziel);
const naechste = karten.filter(k => !k.hat && anteil(k) >= 0 && (!k.gueltig_von || new Date(k.gueltig_von) <= new Date()))
  .sort((a, b) => anteil(b) - anteil(a) || a.punkte - b.punkte)[0];

function balken(k) {
  if (k.aktuell == null || !k.ziel || k.ziel <= 1) return '';   // „ja/nein“-Karten brauchen keinen Balken
  const p = Math.round(anteil(k) * 100);
  return `<div class="sa-balken" role="progressbar" aria-valuemin="0" aria-valuemax="${k.ziel}" aria-valuenow="${Math.min(k.aktuell, k.ziel)}"
      aria-label="${esc(EINHEIT[k.bedingung] || 'Fortschritt')}"><span style="width:${p}%"></span></div>
    <p class="sa-zahl">${zahl(Math.min(k.aktuell, k.ziel))} von ${zahl(k.ziel)} ${esc(k.einheit || EINHEIT[k.bedingung] || '')}</p>`;
}

function infoHtml(k) {
  if (k.hat) return `<p class="sa-erhalten">✓ Erhalten am ${datum(k.am)}${k.rueckwirkend ? ' <span class="sa-rueck">(rückwirkend)</span>' : ''}</p>
    ${k.beschreibung ? `<p class="sa-beschr">${esc(k.beschreibung)}</p>` : ''}`;
  const zeitraum = k.gueltig_von || k.gueltig_bis
    ? `<p class="sa-aktion">⏳ Aktion${k.gueltig_von ? ` vom ${tagMonat(k.gueltig_von)}` : ''}${k.gueltig_bis ? ` bis ${tagMonat(k.gueltig_bis)}` : ''}</p>` : '';
  const link = linkVon(k);
  return `${zeitraum}${k.beschreibung ? `<p class="sa-beschr">${esc(k.beschreibung)}</p>` : ''}
    ${k.bedingung === 'manuell' && !k.beschreibung ? '<p class="sa-beschr sa-klein">Diese Karte wird von der Fanwelt persönlich verliehen.</p>' : ''}
    ${balken(k)}${link ? `<a class="sa-los" href="${link[0]}">${link[1]} →</a>` : ''}`;
}

const kurzDatum = d => new Date(d).toLocaleDateString('de-DE', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Europe/Berlin' });
// Rückseite gesammelter Karten: wann erhalten, welche Nummer, wie selten
const rueckInfo = k => `<small>Erhalten am</small><strong>${kurzDatum(k.am)}</strong><hr>
  <small>Karte</small><strong>Nr. ${karten.indexOf(k) + 1} von ${karten.length}</strong><hr>
  <small>Seltenheit</small><strong>${esc(k.seltenheit)}</strong>`;
const eintrag = k => `<li class="sa-eintrag${k.hat ? ' sa-hat' : ''}${k.neu ? ' sa-neu' : ''}" data-kat="${k.kategorie_id ?? ''}" data-selt="${esc(k.seltenheit)}" data-hat="${k.hat ? 1 : 0}" data-neu="${k.neu ? 1 : 0}">
    ${k.neu ? '<span class="sa-neu-badge">✨ NEU</span>' : ''}${k.bonus ? `<span class="sa-bonus-badge">${k.bedingung === 'album_komplett' ? 'Belohnung' : 'Bonus'}</span>` : ''}
    ${k.hat ? drehkarteHtml(k, { drehbar: true, info: rueckInfo(k) }) : karteHtml(k, { gesperrt: true })}
    <div class="sa-info">${infoHtml(k)}</div>
  </li>`;

// Kategorien mit Karten (in fester Reihenfolge) und die, die noch kommen
const mitKarten = kategorien.filter(c => karten.some(k => k.kategorie_id === c.id));
const ohneKat = karten.filter(k => !kategorien.some(c => c.id === k.kategorie_id));
const bald = kategorien.filter(c => !karten.some(k => k.kategorie_id === c.id));

// Album-Editionen: jede Edition mit eigenem Fortschritt
function editionenHtml(liste) {
  return editionen.map(e => {
    const l = liste.filter(k => k.edition_id === e.id);
    if (!l.length) return '';
    const n = l.filter(k => k.hat).length, p = Math.round(n / l.length * 100);
    return `<details class="sa-edition" open style="--kf:${/^#[0-9a-f]{6}$/i.test(e.farbe || '') ? e.farbe : '#b8121c'}">
      <summary class="sa-edition-kopf"><h3>„${esc(e.name)}“</h3><span>${n} von ${l.length}${n === l.length ? ' · komplett ✓' : ''}</span>
        <div class="sa-balken" aria-hidden="true"><span style="width:${p}%"></span></div></summary>
      <ul class="sa-raster">${l.map(eintrag).join('')}</ul></details>`;
  }).join('');
}

root.innerHTML = `
  <header class="sa-kopf">
    <p class="eyebrow">✦ WIR SAMMELN ✦</p>
    <h1>Mein Sammelalbum</h1>
    <p class="sa-lead">${daten.name ? esc(daten.name) + ', h' : 'H'}ier sammelst du Karten und ${pktWort()} für alles, was du in der Fanwelt erlebst – von deiner ersten Top-Liste bis zum Konzertabend.</p>
  </header>

  <section class="sa-stats" aria-label="Dein Stand">
    <div class="sa-stat"><strong>${zahl(daten.punkte)}</strong><span>${pktWort()}</span></div>
    <div class="sa-stat"><strong>${pflichtHat.length}<small> / ${pflicht.length}</small></strong><span>Album-Karten${bonus.length ? ` · dazu ${bonus.filter(k => k.hat).length} von ${bonus.length} Bonuskarten` : ''}</span></div>
    <div class="sa-stat sa-stat-fortschritt"><strong>${prozent} %</strong><span>${prozent >= 100 ? 'Album komplett! 🎉' : 'Album komplett'}</span>
      <div class="sa-balken" aria-hidden="true"><span style="width:${prozent}%"></span></div></div>
  </section>
  ${albumEnde ? `<p class="sa-saison">📖 <strong>${esc(daten.album.name || 'Edition')}</strong> · Sammeln bis Sonntag, 4. April 2027${restTage ? ` – noch ${restTage} Tage` : ''}.
    Bonuskarten zählen nicht mit – so kann jeder sein Album vollbekommen. Danach startet ein neues Album!</p>` : ''}

  ${naechste ? `<section class="sa-naechste card" aria-label="Nächster Meilenstein">
    <div class="sa-naechste-karte">${karteHtml(naechste, { gesperrt: true })}</div>
    <div><p class="eyebrow">Dein nächster Meilenstein</p>
      <h2>${esc(naechste.titel)}</h2>${infoHtml(naechste)}</div>
  </section>` : ''}
  <div id="sa-geruechte"></div>

  ${neue.length ? `<div class="sa-neu-hinweis card"><span>✨ <strong>${neue.length} neue Karte${neue.length === 1 ? '' : 'n'}</strong> ${neue.length === 1 ? 'ist' : 'sind'} ins Album gekommen!</span>
    <button type="button" class="btn btn-small" id="sa-nur-neu">Nur neue zeigen</button></div>` : ''}
  ${gesammelt.length ? '<p class="sa-tipp">✦ Tippe auf eine gesammelte Karte, um sie umzudrehen – und auf eine offene, um zu sehen, was du dafür tun musst.</p>' : ''}
  <div class="sa-filter" role="group" aria-label="Karten filtern">
    <div class="sa-chips">
      <button type="button" class="sa-chip aktiv" data-kat="">Alle</button>
      ${mitKarten.map(c => `<button type="button" class="sa-chip" data-kat="${c.id}">${esc(c.icon || '')} ${esc(c.name)}</button>`).join('')}
    </div>
    <div class="sa-selects">
      <label>Seltenheit <select id="sa-selt"><option value="">Alle</option>${['Gewöhnlich', 'Selten', 'Episch', 'Legendär'].map(s => `<option>${s}</option>`).join('')}</select></label>
      <label>Status <select id="sa-status"><option value="">Alle Karten</option><option value="1">Gesammelt</option><option value="0">Noch offen</option>${neue.length ? '<option value="neu">✨ Neu</option>' : ''}</select></label>
    </div>
  </div>

  <div id="sa-album">
    ${[...mitKarten.map(c => [c, karten.filter(k => k.kategorie_id === c.id)]), ...(ohneKat.length ? [[katVon(null), ohneKat]] : [])].map(([c, liste]) => `
      <details class="sa-gruppe" open data-gruppe="${c.id ?? ''}">
        <summary class="sa-gruppe-titel"><span aria-hidden="true">${esc(c.icon || '✦')}</span> ${esc(c.name)}
          ${liste.some(k => k.neu) ? `<span class="sa-neu-zahl">✨ ${liste.filter(k => k.neu).length} neu</span>` : ''}
          <small>${liste.filter(k => k.hat).length} / ${liste.length}</small></summary>
        ${liste.some(k => k.edition_id) ? editionenHtml(liste) : `<ul class="sa-raster">${liste.map(eintrag).join('')}</ul>`}
      </details>`).join('')}
    <p class="meta sa-leer" hidden>Keine Karten für diese Auswahl.</p>
  </div>

  ${bald.length ? `<aside class="sa-bald card">
    <p class="eyebrow">Demnächst im Sammelalbum</p>
    <p>${bald.map(c => `<span class="sa-bald-kat">${esc(c.icon || '')} ${esc(c.name)}</span>`).join('')}</p>
    <p class="meta">Es kommen laufend neue Karten dazu – auch wöchentliche und monatliche Herausforderungen. Schau regelmäßig vorbei!</p>
  </aside>` : ''}`;

// ---------- Ansicht: als Buch oder als Liste ----------
const buchCss = document.createElement('link');
buchCss.rel = 'stylesheet'; buchCss.href = 'css/sammelbuch.css';
document.head.append(buchCss);
const filterEl = root.querySelector('.sa-filter');
filterEl.insertAdjacentHTML('beforebegin', `<div class="sa-ansicht" role="group" aria-label="Ansicht wählen">
    <button type="button" data-ansicht="buch">📖 Als Album</button><button type="button" data-ansicht="liste">☰ Als Liste</button></div>
  <section id="sa-buch" aria-label="Sammelalbum als Buch"></section>`);
const buchHost = document.getElementById('sa-buch');
let buch = null;
const listenTeile = () => [filterEl, root.querySelector('.sa-tipp'), document.getElementById('sa-album'), root.querySelector('.sa-bald')].filter(Boolean);
function ansicht(a) {
  try { localStorage.setItem('sa-ansicht', a); } catch { /* egal */ }
  buchHost.hidden = a !== 'buch';
  listenTeile().forEach(el => { el.hidden = a === 'buch'; });
  root.querySelectorAll('[data-ansicht]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.ansicht === a)));
  if (a === 'buch' && !buch) buch = sammelbuch(buchHost, { karten, kategorien, editionen, daten, esc, zahl, karteHtml, drehkarteHtml, infoHtml, rueckInfo, gesammelt, prozent, pflicht, pflichtHat, bonus, fanpass, downloadFrei: prozent >= 100 || !!profile?.is_admin });
}
let startAnsicht = 'buch';
try { startAnsicht = localStorage.getItem('sa-ansicht') === 'liste' ? 'liste' : 'buch'; } catch { /* egal */ }
root.querySelector('.sa-ansicht').addEventListener('click', e => { const b = e.target.closest('[data-ansicht]'); if (b) ansicht(b.dataset.ansicht); });

// ---------- Filter ----------
let kat = '';
const filtern = () => {
  const selt = document.getElementById('sa-selt').value, status = document.getElementById('sa-status').value;
  let sichtbar = 0;
  root.querySelectorAll('.sa-gruppe').forEach(g => {
    let inGruppe = 0;
    g.querySelectorAll('.sa-eintrag').forEach(li => {
      const ok = (!kat || li.dataset.kat === kat) && (!selt || li.dataset.selt === selt)
        && (!status || (status === 'neu' ? li.dataset.neu === '1' : li.dataset.hat === status));
      li.hidden = !ok;
      if (ok) inGruppe++;
    });
    g.querySelectorAll('.sa-edition').forEach(ed => { ed.hidden = ![...ed.querySelectorAll('.sa-eintrag')].some(li => !li.hidden); });
    g.hidden = !inGruppe;
    sichtbar += inGruppe;
  });
  root.querySelector('.sa-leer').hidden = sichtbar > 0;
};
root.querySelector('.sa-chips').addEventListener('click', e => {
  const b = e.target.closest('[data-kat]');
  if (!b) return;
  kat = b.dataset.kat;
  root.querySelectorAll('.sa-chip').forEach(x => x.classList.toggle('aktiv', x === b));
  filtern();
  if (kat) root.querySelectorAll('.sa-gruppe:not([hidden])').forEach(g => { g.open = true; });   // gewählte Kategorie gleich aufklappen
});

// ---------- Handy: zugeklappt starten – antippen statt endlos scrollen ----------
if (matchMedia('(max-width: 640px)').matches) {
  root.querySelectorAll('.sa-gruppe, .sa-edition').forEach(d => { d.open = false; });
}
// Offene Karte antippen = Beschreibung ein-/ausblenden (auf dem Handy standardmäßig versteckt)
root.addEventListener('click', e => {
  const li = e.target.closest('.sa-eintrag:not(.sa-hat)');
  if (li && !e.target.closest('a')) li.classList.toggle('info-offen');
});
document.getElementById('sa-selt').addEventListener('change', filtern);
document.getElementById('sa-status').addEventListener('change', filtern);
document.getElementById('sa-nur-neu')?.addEventListener('click', () => {
  if (!buchHost.hidden && buch) { buch.zuNeuen(); buchHost.scrollIntoView({ behavior: 'smooth', block: 'start' }); return; }
  const st = document.getElementById('sa-status');
  st.value = st.value === 'neu' ? '' : 'neu';
  document.getElementById('sa-nur-neu').textContent = st.value === 'neu' ? 'Alle Karten zeigen' : 'Nur neue zeigen';
  filtern();
  if (st.value === 'neu') root.querySelectorAll('.sa-gruppe:not([hidden]), .sa-edition:not([hidden])').forEach(d => { d.open = true; });
});

// ---------- Karten umdrehen ----------
const drehen = d => {
  const zu = !d.classList.contains('ist-verdeckt');
  d.classList.toggle('ist-verdeckt', zu);
  if (!zu) setTimeout(() => sternenstaub(d, 14), 250);   // beim Zurückdrehen ein Hauch Sternenstaub
};
root.addEventListener('click', e => { const d = e.target.closest('.sk-dreh.ist-drehbar'); if (d) drehen(d); });
root.addEventListener('keydown', e => {
  const d = e.target.closest?.('.sk-dreh.ist-drehbar');
  if (d && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); drehen(d); }
});

ansicht(startAnsicht);

// 🤫 Gerüchte: geheimnisvolle Hinweise auf bald erreichbare geheime Karten (update-133) – ohne Namen, ohne Bedingung
supabase.rpc('geheime_geruechte').then(({ data, error }) => {
  if (error || !Array.isArray(data) || !data.length) return;
  document.getElementById('sa-geruechte').innerHTML = `<section class="card pad sa-geruechte" aria-label="Gerüchte">
    <h2>🤫 Gerüchte in der Fanwelt …</h2>
    ${data.map(g => `<p>„${esc(g.text)}“</p>`).join('')}
  </section>`;
}, () => {});
