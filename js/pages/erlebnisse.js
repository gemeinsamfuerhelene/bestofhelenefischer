import { supabase, initLayout, configured, getUser, esc, fmtDate, stars, nl2p, fanbildUrls, uploadImage, msgHtml, deFehler } from '../app.js';

await initLayout({ requireLogin: true });

const MAX_FOTOS = 6;
let konzertId = new URLSearchParams(location.search).get('konzert') || '';
const filter = document.getElementById('filter');
const formWrap = document.getElementById('form-wrap');
const liste = document.getElementById('liste');

const konzerte = configured
  ? (await supabase.from('konzerte').select('id,datum,stadt,location').order('datum', { ascending: false })).data || []
  : [];
const kLabel = k => `${fmtDate(k.datum)} – ${k.stadt}${k.location ? ` (${k.location})` : ''}`;
const optionen = konzerte.map(k => `<option value="${k.id}">${esc(kLabel(k))}</option>`).join('');

filter.innerHTML = `<option value="">Alle Konzerte</option>${optionen}`;
filter.value = konzertId;
filter.onchange = () => {
  konzertId = filter.value;
  history.replaceState(null, '', konzertId ? `?konzert=${konzertId}` : location.pathname);
  laden();
};

function berichtCard(b, urls) {
  const bilder = b.berichte_bilder || [];
  return `<article class="card bericht">
    <header><h3>${esc(b.titel)}</h3><span class="stars" aria-label="${b.bewertung} von 5 Sternen">${stars(b.bewertung)}</span></header>
    <p class="meta">von ${esc(b.profiles?.username || 'Fan')} · ${fmtDate(b.created_at)}${b.konzerte ? ` · Konzert: ${esc(b.konzerte.stadt)}, ${fmtDate(b.konzerte.datum)}` : ''}</p>
    ${nl2p(b.text)}
    ${bilder.length ? `<div class="galerie">${bilder.map(i => {
      const u = esc(urls[i.pfad] || '');
      if (!u) return '';
      return `<a href="${u}" target="_blank" rel="noopener"><img src="${u}" alt="Fanfoto" loading="lazy"></a>`;
    }).join('')}</div>` : ''}
  </article>`;
}

async function laden() {
  if (!configured) return;
  liste.innerHTML = '<p class="meta">Lade Erlebnisse …</p>';
  let q = supabase.from('konzert_berichte')
    .select('id,titel,text,bewertung,created_at,profiles(username),konzerte(datum,stadt),berichte_bilder(pfad)')
    .eq('freigegeben', true).order('created_at', { ascending: false }).limit(50);
  if (konzertId) q = q.eq('konzert_id', konzertId);
  const { data, error } = await q;
  if (error) { liste.innerHTML = msgHtml(deFehler(error), 'error'); return; }
  const urls = await fanbildUrls(data.flatMap(b => (b.berichte_bilder || []).map(i => i.pfad)));
  liste.innerHTML = data.length ? data.map(b => berichtCard(b, urls)).join('')
    : '<p class="meta">Hierzu gibt es noch keine Erlebnisse – teile als Erste/r deins!</p>';
}

const user = await getUser();
if (!user) {
  formWrap.innerHTML = `<div class="card cta"><p style="margin:0">Du warst auf einem Konzert? <a href="login.html?next=erlebnisse.html">Melde dich an</a>, um dein Erlebnis, deine Bewertung und deine Fotos zu teilen.</p></div>`;
} else {
  formWrap.innerHTML = `<form class="card form" id="bericht-form">
    <h2>Dein Konzerterlebnis teilen</h2>
    <div class="field"><label for="b_konzert">Konzert</label>
      <select id="b_konzert" name="konzert_id"><option value="">– nicht in der Liste –</option>${optionen}</select></div>
    <div class="field"><label for="b_titel">Überschrift *</label>
      <input id="b_titel" name="titel" required minlength="3" maxlength="120" placeholder="z. B. Gänsehaut pur in Hamburg!"></div>
    <div class="field"><label>Deine Bewertung *</label>
      <div class="rating">${[5, 4, 3, 2, 1].map(n => `<input type="radio" name="bewertung" id="r${n}" value="${n}" required><label for="r${n}" title="${n} Sterne">★</label>`).join('')}</div></div>
    <div class="field"><label for="b_text">Dein Erlebnis &amp; Feedback *</label>
      <textarea id="b_text" name="text" rows="7" required minlength="10" maxlength="5000" placeholder="Wie war die Stimmung? Was war dein Highlight? Wie waren Sound, Show und Organisation?"></textarea></div>
    <div class="field"><label for="b_bilder">Fotos <small>(max. ${MAX_FOTOS}, je max. 5 MB, JPG/PNG/WebP)</small></label>
      <input id="b_bilder" name="bilder" type="file" accept="image/jpeg,image/png,image/webp" multiple></div>
    <label class="check"><input type="checkbox" required> Ich habe die Fotos selbst gemacht und bin einverstanden, dass sie hier veröffentlicht werden. Andere erkennbare Personen haben zugestimmt.</label>
    <div class="actions"><button class="btn" type="submit">Veröffentlichen</button></div>
    <div class="msg"></div>
  </form>`;

  const form = document.getElementById('bericht-form');
  const f = form.elements;
  if (konzertId) f['konzert_id'].value = konzertId;

  form.addEventListener('submit', async e => {
    e.preventDefault();
    const msg = form.querySelector('.msg');
    const btn = form.querySelector('button[type=submit]');
    const files = [...f['bilder'].files];
    if (files.length > MAX_FOTOS) { msg.innerHTML = msgHtml(`Bitte maximal ${MAX_FOTOS} Fotos auswählen.`, 'error'); return; }

    btn.disabled = true;
    msg.innerHTML = '<p class="meta">Wird gespeichert …</p>';
    try {
      const { data: bericht, error } = await supabase.from('konzert_berichte').insert({
        konzert_id: f['konzert_id'].value ? Number(f['konzert_id'].value) : null,
        titel: f['titel'].value.trim(),
        text: f['text'].value.trim(),
        bewertung: Number(f['bewertung'].value),
      }).select('id').single();
      if (error) throw error;

      for (const [i, file] of files.entries()) {
        msg.innerHTML = `<p class="meta">Lade Foto ${i + 1} von ${files.length} hoch …</p>`;
        const pfad = await uploadImage('fanbilder', file, `${user.id}/${bericht.id}`);
        const { error: e2 } = await supabase.from('berichte_bilder').insert({ bericht_id: bericht.id, pfad });
        if (e2) throw e2;
      }
      form.reset();
      msg.innerHTML = msgHtml('Danke! Dein Erlebnis ist jetzt online. 💖', 'ok');
      laden();
    } catch (err) {
      msg.innerHTML = msgHtml(err.message?.startsWith('"') ? err.message : deFehler(err), 'error');
    } finally {
      btn.disabled = false;
    }
  });
}

laden();
