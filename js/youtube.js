// 📺 Offizielle YouTube-Videos datenschutzfreundlich einbetten (update-136)
// Erst nach einem Klick wird der Player von youtube-nocookie.com geladen – vorher geht nichts an YouTube.
import { esc } from './app.js';

// Video-ID aus allen üblichen Link-Formen (watch?v=, youtu.be/, shorts/, embed/, live/)
export function youtubeId(url) {
  try {
    const u = new URL(String(url).trim());
    if (!/(^|\.)youtube(-nocookie)?\.com$|(^|\.)youtu\.be$/.test(u.hostname)) return null;
    let id = u.hostname.endsWith('youtu.be') ? u.pathname.slice(1) : u.searchParams.get('v');
    if (!id) { const m = u.pathname.match(/\/(?:shorts|embed|live)\/([\w-]{11})/); id = m?.[1]; }
    return /^[\w-]{11}$/.test(id || '') ? id : null;
  } catch { return null; }
}
// Playlist-ID (list=PL…/OL…/UU…) aus einem Link
export function playlistId(text) {
  for (const teil of String(text || '').split(/\s+/)) {
    try { const l = new URL(teil).searchParams.get('list'); if (/^(PL|OL|UU|FL|RD)[\w-]{10,60}$/.test(l || '')) return l; } catch { /* kein Link */ }
  }
  return null;
}
export const youtubeIds = text => [...new Set(String(text || '').split(/\s+/).map(youtubeId).filter(Boolean))];

// Kanal-ID (UC…) → Playlist „alle Uploads“ (UU…)
export const uploadsListe = kanal => /^UC[\w-]{22}$/.test(kanal || '') ? 'UU' + kanal.slice(2) : null;

// Platzhalter mit Vorschaubild-freiem Design (auch das Vorschaubild käme sonst von YouTube)
export function ytPlatzhalter({ id = null, liste = null, titel = 'Video', quelle = 'Offizielles Video · YouTube' }) {
  const daten = id ? `data-yt-id="${esc(id)}"` : `data-yt-liste="${esc(liste)}"`;
  return `<div class="yt-box" ${daten} data-yt-titel="${esc(titel)}">
    <button type="button" class="yt-start" aria-label="${esc(titel)} abspielen">
      <span class="yt-play" aria-hidden="true">▶</span>
      <strong>${esc(titel)}</strong>
      <small>Mit Klick lädst du das offizielle Video von YouTube – dabei werden Daten an YouTube (Google) übertragen. <a href="datenschutz.html#youtube">Mehr dazu</a></small>
    </button>
    <p class="yt-quelle">${esc(quelle)}</p>
  </div>`;
}

// Alle Platzhalter in einem Bereich klickbar machen
export function ytAktivieren(bereich = document) {
  bereich.querySelectorAll('.yt-box:not([data-yt-an])').forEach(box => {
    box.dataset.ytAn = '1';
    box.querySelector('.yt-start').addEventListener('click', e => {
      if (e.target.closest('a')) return;
      const f = document.createElement('iframe');
      const p = 'autoplay=1&rel=0&modestbranding=1';
      f.src = box.dataset.ytId ? `https://www.youtube-nocookie.com/embed/${box.dataset.ytId}?${p}` : `https://www.youtube-nocookie.com/embed/videoseries?list=${box.dataset.ytListe}&${p}`;
      f.title = box.dataset.ytTitel + ' (YouTube)';
      f.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen';
      f.referrerPolicy = 'strict-origin-when-cross-origin';
      f.allowFullscreen = true;
      box.querySelector('.yt-start').replaceWith(f);
    });
  });
}
