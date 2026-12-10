import { sammelEreignis, wennGelesen, supabase, initLayout, configured, esc, fmtDate, nl2p, safeUrl, newsCard, newsKnoepfe, msgHtml, getProfile } from '../app.js';

// Admins: Instagram-Bild zur News (Modul wird nur bei Bedarf geladen)
async function instagramFuerAdmin(n, ziel) {
  if (!n || !(await getProfile())?.is_admin) return;
  const { instagramKasten } = await import('../news-instagram.js');
  instagramKasten(n, ziel);
}

const { user } = await initLayout({ requireLogin: false });

const id = new URLSearchParams(location.search).get('id');
const inhalt = document.getElementById('inhalt');

const werbung = `<aside class="card leseprobe-werbung">
    <p class="eyebrow">Nur für Mitglieder</p>
    <h2>Lies die ganze Geschichte</h2>
    <p>Als Mitglied der Fanwelt liest du alle News komplett – dazu bekommst du deinen persönlichen Fanpass, Fan-Chat, Fan-Voting, Termine, Diskografie und vieles mehr.</p>
    <div class="actions"><a class="btn" href="login.html#registrieren">Kostenlos registrieren</a><a class="btn btn-ghost" href="login.html">Anmelden</a></div>
    <p class="meta">Kostenlos · in 1 Minute · keine Werbung · deine Daten bleiben bei uns</p>
  </aside>`;

if (configured && !user) {
  // Gäste: nur Leseproben (Überschrift + Anfang des ersten Absatzes)
  const { data, error } = await supabase.rpc('gast_leseproben', id ? { p_id: Number(id) } : {});
  const liste = error ? [] : (data || []);
  if (id) {
    const n = liste[0];
    inhalt.innerHTML = !n
      ? msgHtml('Diese News gibt es nur für Mitglieder oder sie wurde nicht gefunden.', 'warn') + werbung
      : `<article class="article">
          <a href="news.html">← Alle News</a>
          <p class="meta" style="margin-top:1rem">${fmtDate(n.created_at)}</p>
          <h1>${esc(n.titel)}</h1>
          ${safeUrl(n.bild_url) ? `<img class="card-img" src="${esc(safeUrl(n.bild_url))}" alt="" onerror="this.remove()">` : ''}
          <p class="news-leseprobe gross">${esc(n.auszug)}</p>
        </article>${werbung}`;
    if (n) document.title = `${n.titel} · Helene Fischer Fanwelt`;
  } else {
    document.getElementById('liste').innerHTML = liste.length
      ? newsCard(liste[0], { gross: true, gast: true }) + liste.slice(1).map(n => newsCard(n, { gast: true })).join('')
      : '<p class="meta">Noch keine News veröffentlicht.</p>';
    document.getElementById('liste').insertAdjacentHTML('afterend', werbung);
  }
} else if (configured && id) {
  const { data: n } = await supabase.from('news').select('*').eq('id', id).maybeSingle();
  if (!n) {
    inhalt.innerHTML = msgHtml('Diese News wurde nicht gefunden.', 'warn') + '<a href="news.html">← Alle News</a>';
  } else {
    document.title = `${n.titel} · Helene Fischer Fanwelt`;
    const bild = safeUrl(n.bild_url);
    inhalt.innerHTML = `<article class="article">
      <a href="news.html">← Alle News</a>
      <p class="meta" style="margin-top:1rem">${fmtDate(n.created_at)}</p>
      <h1>${esc(n.titel)}</h1>
      ${bild ? `<img class="card-img" src="${esc(bild)}" alt="" onerror="this.remove()">` : ''}
      ${nl2p(n.inhalt)}
      ${newsKnoepfe(n)}
    </article>`;
    instagramFuerAdmin(n, inhalt);
    wennGelesen(inhalt.querySelector('.article > :last-child'), () => sammelEreignis('news', n.id));   // Sammelalbum: News gelesen
  }
} else if (configured) {
  const { data } = await supabase.from('news').select('*')
    .eq('veroeffentlicht', true).order('created_at', { ascending: false }).limit(60);
  // Die neueste News groß als Aufmacher, die übrigen im Raster darunter
  document.getElementById('liste').innerHTML = data?.length
    ? newsCard(data[0], { gross: true }) + data.slice(1).map(n => newsCard(n)).join('')
    : '<p class="meta">Noch keine News veröffentlicht.</p>';
  if (data?.length) {
    const box = document.createElement('div'); box.className = 'ig-liste';
    document.getElementById('liste').before(box);
    instagramFuerAdmin(data[0], box);
  }
}
