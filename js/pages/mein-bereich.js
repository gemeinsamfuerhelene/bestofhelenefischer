// „Mein Bereich“ – alles Persönliche auf einen Blick:
// Fanpass, Top-Listen (mit Häkchen für die Sichtbarkeit), Fan-Voting und Profil.
import { supabase, initLayout, getProfile, esc, msgHtml, SAMMELALBUM_FUER_ALLE, pktWort } from '../app.js';

const root = document.getElementById('mein-bereich');
const { user } = await initLayout({ requireLogin: true });
const profile = (await getProfile()) || {};

const datum = d => new Date(d).toLocaleDateString('de-DE', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Europe/Berlin' });
const KOPFZEILE = /^(cd|disc|disk|dvd|blu-?ray|bonus|bonustitel|bonustracks?|seite\s*[ab12])\s*[0-9]*\s*:?$/i;
const hatSongs = t => String(t || '').split('\n').map(s => s.replace(/^\s*\d+[.)]?\s*/, '').trim()).some(s => s && !KOPFZEILE.test(s));

// Alles parallel laden – jede Abfrage darf einzeln scheitern
const [pass, listen, alben, votings] = await Promise.all([
  supabase.rpc('mein_fanpass').then(r => r.data || {}, () => ({})),
  supabase.from('rankings').select('album,songs,oeffentlich,updated_at').order('updated_at', { ascending: false }).then(r => r.data || [], () => []),
  supabase.from('releases').select('titel,typ,erscheinungsdatum,trackliste').eq('typ', 'Standard-Album').not('trackliste', 'is', null)
    .order('erscheinungsdatum', { ascending: false }).then(r => (r.data || []).filter(a => hatSongs(a.trackliste)), () => []),
  supabase.from('votings').select('id,titel,start_am,ende_am').order('start_am', { ascending: false }).limit(1).then(r => r.data || [], () => []),
]);

const name = pass.username || profile.username || 'Fan';
const nummer = pass.nummer ? '#' + String(pass.nummer).padStart(4, '0') : '';
const ersteStunde = pass.nummer && pass.nummer <= 100;
const seit = pass.seit || profile.created_at || user.created_at;

// Fan-Voting: läuft gerade eins, und hast du schon abgestimmt?
const v = votings[0];
const jetzt = Date.now();
const vStatus = !v ? 'keins' : jetzt < new Date(v.start_am) ? 'bald' : jetzt <= new Date(v.ende_am) ? 'laeuft' : 'vorbei';
let stimme = null;
if (v) stimme = (await supabase.from('voting_stimmen').select('platz1,platz2,platz3').eq('voting_id', v.id).maybeSingle()).data;

const gefuellt = l => Array.isArray(l.songs?.plaetze) && l.songs.plaetze.some(Boolean);
const meine = listen.filter(r => r.album !== 'Alle Studioalben').filter(gefuellt);
const fertigeAlben = new Set(meine.map(l => l.album));
const offen = alben.filter(a => !fertigeAlben.has(a.titel));
const albumLink = a => `ranking.html?album=${encodeURIComponent(a)}`;

// 🎤 Song Contest 2027: aktuelle Runde und eigener Stand
let hfsc = null;
try {
  const { data: runden } = await supabase.from('hfsc_runden').select('id,nr,art,titel,start_am,ende_am,show_am').order('nr');
  if (runden?.length) {
    const jetztMs = Date.now();
    const offen = runden.filter(r => ['vorrunde', 'halbfinale', 'finale'].includes(r.art) && r.start_am && r.ende_am);
    const laeuft = offen.find(r => new Date(r.start_am) <= jetztMs && jetztMs <= new Date(r.ende_am));
    const naechste = offen.find(r => new Date(r.start_am) > jetztMs);
    const st = (await supabase.rpc('hfsc_mein_status', { p_runde: laeuft?.id ?? 0 })).data || {};
    hfsc = { laeuft, naechste, region: st.region, stimme: st.stimme };
  }
} catch { hfsc = null; }
const tagZeit = d => new Date(d).toLocaleString('de-DE', { weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Berlin' });
function contestHtml() {
  if (!hfsc) return '';
  const region = hfsc.region ? `<p class="meta">Deine Jury: <strong>${esc(hfsc.region)}</strong></p>` : '';
  if (hfsc.laeuft) {
    const r = hfsc.laeuft;
    return hfsc.stimme
      ? `<p class="mb-ok">✓ Dein Stimmzettel für „${esc(r.titel)}“ ist abgegeben</p>${region}
         <p class="meta">Die Ergebnis-Show: ${tagZeit(r.show_am || r.ende_am)} Uhr.</p><a class="btn btn-ghost" href="song-contest.html">Zum Song Contest</a>`
      : `<p><strong>„${esc(r.titel)}“</strong> läuft – du hast noch nicht abgestimmt. Abstimmen bis ${tagZeit(r.ende_am)} Uhr.</p>${region}
         <a class="btn" href="song-contest.html">Jetzt Punkte vergeben</a>`;
  }
  if (hfsc.naechste) return `<p>Die nächste Runde <strong>„${esc(hfsc.naechste.titel)}“</strong> startet am ${tagZeit(hfsc.naechste.start_am)} Uhr.</p>
      ${region || '<p class="meta">Tipp: Wähle schon jetzt dein Bundesland – dann zählen deine Punkte auch für seine Jury.</p>'}
      <a class="btn ${hfsc.region ? 'btn-ghost' : ''}" href="song-contest.html">${hfsc.region ? 'Zum Song Contest' : 'Bundesland wählen'}</a>`;
  return `<p>🏆 Der Song Contest ist entschieden!</p><a class="btn btn-ghost" href="song-contest.html#ergebnisse">Zu den Ergebnissen</a>`;
}

function votingHtml() {
  if (vStatus === 'keins') return '';
  if (vStatus === 'bald') return `<p class="meta">${esc(v.titel)} startet am ${datum(v.start_am)}.</p><a class="btn btn-ghost" href="voting.html">Zum Fan-Voting</a>`;
  if (stimme) return `<p class="mb-ok">✓ Deine Stimme ist abgegeben</p>
    <ol class="mb-top3">${[stimme.platz1, stimme.platz2, stimme.platz3].map(s => `<li>${esc(s)}</li>`).join('')}</ol>
    <p class="meta">${vStatus === 'laeuft' ? `Ergebnis nach dem ${datum(v.ende_am)}.` : '🏆 Das Ergebnis ist da – wo sind deine Songs gelandet?'}</p>
    <a class="btn btn-ghost" href="voting.html">${vStatus === 'laeuft' ? 'Zum Fan-Voting' : '🎬 Zum Ergebnis'}</a>`;
  if (vStatus === 'laeuft') return `<p><strong>${esc(v.titel)}</strong> läuft noch bis ${datum(v.ende_am)} – du hast noch nicht abgestimmt.</p>
    <a class="btn" href="voting.html">Jetzt abstimmen</a>`;
  return `<p><strong>🏆 Das Ergebnis ist da!</strong></p><p class="meta">${esc(v.titel)}: die Top 20 der Fans – mit großer Ergebnis-Show.</p><a class="btn" href="voting.html">🎬 Zum Ergebnis</a>`;
}

function listenHtml() {
  const zeilen = meine.map(l => `
    <li class="mb-liste">
      <a class="mb-liste-titel" href="${albumLink(l.album)}">${esc(l.album)}</a>
      <span class="meta">${l.songs.plaetze.filter(Boolean).length} Plätze · Platz 1: ${esc(l.songs.plaetze[0] || '–')}</span>
      <label class="mb-haken"><input type="checkbox" data-album="${esc(l.album)}"${l.oeffentlich ? ' checked' : ''}>
        <span>Für andere Mitglieder sichtbar</span></label>
    </li>`).join('');
  return `
    <p class="mb-zahl">${alben.length
      ? `<strong>${alben.length - offen.length}</strong> von ${alben.length} Studioalben gerankt`
      : `<strong>${meine.length}</strong> ${meine.length === 1 ? 'Liste' : 'Listen'} gepuzzelt`}</p>
    ${meine.length ? `<ul class="mb-listen">${zeilen}</ul>
      <p class="meta">Mit dem Häkchen entscheidest du selbst, ob andere Mitglieder die Liste in deinem Profil sehen. Ohne Häkchen bleibt sie nur für dich.</p>`
      : `<p class="meta">Du hast noch keine Top-Liste. Puzzle deine Lieblingssongs zu jedem Album – und teile sie als Bild!</p>`}
    ${offen.length ? `<p class="mb-offen-titel">${meine.length ? 'Noch offen:' : 'Fang an mit:'}</p>
      <div class="mb-chips">${offen.slice(0, 8).map(a => `<a class="mb-chip" href="${albumLink(a.titel)}">${esc(a.titel)}</a>`).join('')}</div>` : ''}
    <a class="btn" href="ranking.html">Zu meinen Top-Listen</a>
    <span class="mb-status meta" role="status"></span>`;
}

root.innerHTML = `
  <header class="mb-kopf">
    <p class="eyebrow">Mein Bereich</p>
    <h1>Hallo, ${esc(name)}!</h1>
    <p class="meta">${nummer ? `Mitglied ${nummer} · ` : ''}dabei seit ${datum(seit)}</p>
    ${ersteStunde ? '<p class="mb-band">★ Mitglied der ersten Stunde ★</p>' : ''}
    ${profile?.ist_autor ? '<p class="mb-band mb-autor">✒️ Autor/in bei „Hinter den Zeilen“ · <a href="autoren-bereich.html">Zum Autorenbereich</a></p>' : ''}
  </header>
  <div class="mb-raster">
    <section class="card mb-karte mb-breit">
      <p class="eyebrow">Meine Top-Listen</p>
      ${listenHtml()}
    </section>
    <section class="card mb-karte">
      <p class="eyebrow">Mein Fanpass</p>
      <p>Dein persönlicher Ausweis mit Namen${nummer ? ` und Mitgliedsnummer <strong>${nummer}</strong>` : ''} – zum Ausdrucken (9 × 13 cm) oder als Story-Bild.</p>
      <a class="btn" href="fanpass.html">Zum Fanpass</a>
    </section>
    ${hfsc ? `<section class="card mb-karte">
      <p class="eyebrow">🎤 Song Contest 2027</p>
      ${contestHtml()}
    </section>` : vStatus === 'keins' ? '' : `<section class="card mb-karte">
      <p class="eyebrow">Fan-Voting</p>
      ${votingHtml()}
    </section>`}
    <section class="card mb-karte mb-einladen">
      <p class="eyebrow">💌 Freunde einladen</p>
      <p>Hol deine Freunde ins WIR – für jeden Fan, der wirklich dabei ist, gibt's Karten aus der Reihe „Gemeinsam WIR“ mit bis zu 1.000 ${pktWort(true)}.</p>
      <a class="btn" href="einladen.html">Zum Einladungslink</a>
    </section>
    <section class="card mb-karte">
      <p class="eyebrow">Mein Profil</p>
      <p>Name, Instagram und was andere Mitglieder im Fan-Chat von dir sehen – das stellst du in deinem Profil ein.</p>
      <a class="btn btn-ghost" href="profil.html">Profil & Einstellungen</a>
    </section>
  </div>`;

// Häkchen: Sichtbarkeit einer Liste direkt hier umschalten
const status = root.querySelector('.mb-status');
root.querySelectorAll('.mb-haken input').forEach(box => box.addEventListener('change', async () => {
  box.disabled = true;
  const { error } = await supabase.from('rankings').update({ oeffentlich: box.checked }).eq('album', box.dataset.album).eq('user_id', user.id);
  box.disabled = false;
  if (error) { box.checked = !box.checked; status.textContent = 'Das hat leider nicht geklappt – bitte versuch es noch einmal.'; return; }
  status.textContent = box.checked ? `„${box.dataset.album}“ ist jetzt in deinem Profil sichtbar ✓` : `„${box.dataset.album}“ ist jetzt nur für dich sichtbar ✓`;
}));

// Selbst eingeladen und noch nicht bestätigt? Dann oben zeigen, was noch fehlt (update-87)
supabase.rpc('meine_einladungen').then(({ data }) => {
  const ich = data?.ich;
  if (!ich || ich.status !== 'wartet' || !ich.fortschritt) return;
  const f = ich.fortschritt;
  const fehlt = [!f.email && 'E-Mail bestätigen', f.tage < 3 && `noch ${3 - f.tage} ${3 - f.tage === 1 ? 'Tag' : 'Tage'} dabei sein`,
    f.besuchstage < 3 && `noch ${3 - f.besuchstage}× vorbeischauen`, f.erledigt < 3 && `noch ${3 - f.erledigt} ${3 - f.erledigt === 1 ? 'Aktivität' : 'Aktivitäten'} (z. B. Fanpass, Top-Liste, News lesen)`].filter(Boolean);
  root.insertAdjacentHTML('afterbegin', `<div class="ei-banner">💌 <span><strong>${esc(ich.von || 'Ein Fan')}</strong> hat dich eingeladen! Wenn du richtig angekommen bist, bekommt ihr beide eine Sammelkarte. Fehlt noch: ${esc(fehlt.join(' · '))}. <a href="einladen.html">Details</a></span></div>`);
}, () => {});
