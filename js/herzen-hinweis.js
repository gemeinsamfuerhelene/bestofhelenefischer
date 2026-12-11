// Hinweis beim nächsten Besuch: „Deine Konzerterlebnisse haben neue Herzen bekommen ❤️“
// Erscheint erst, wenn kein Sammelalbum-Fenster mehr offen ist, und nur einmal pro neuem Herz.
import { supabase, esc } from './app.js';

const namenText = n => !n?.length ? '' : n.length === 1 ? n[0] : n.slice(0, -1).join(', ') + ' und ' + n.at(-1);

export async function starten() {
  const { data, error } = await supabase.rpc('meine_neuen_herzen');
  if (error || !Array.isArray(data) || !data.length) return;

  // Warten, bis andere Fenster (Sammelkarten) zu sind – höchstens eine Minute
  for (let i = 0; i < 60 && document.querySelector('.sp-hintergrund'); i++) await new Promise(r => setTimeout(r, 1000));
  if (document.querySelector('.sp-hintergrund')) return;

  const summe = data.reduce((a, b) => a + Number(b.anzahl || 0), 0);
  const zeilen = data.slice(0, 4).map(b => {
    const n = Number(b.anzahl), weitere = n - (b.namen?.length || 0);
    const von = b.namen?.length ? `von ${esc(namenText(b.namen))}${weitere > 0 ? ` und ${weitere} ${weitere === 1 ? 'weiterem Fan' : 'weiteren Fans'}` : ''}` : '';
    return `<li><a href="erlebnisse.html#bericht-${Number(b.id)}"><strong>„${esc(b.titel)}“</strong></a>
      <span>❤️ ${n} ${n === 1 ? 'neues Herz' : 'neue Herzen'} ${von}</span></li>`;
  }).join('');

  const vorher = document.activeElement;
  const el = document.createElement('div');
  el.className = 'sp-hintergrund hz-hinweis';
  el.innerHTML = `<div class="sp-fenster" role="dialog" aria-modal="true" aria-labelledby="hz-titel">
      <button class="sp-zu" type="button" aria-label="Schließen">×</button>
      <div class="sp-inhalt">
        <p class="sp-eyebrow">✦ Deine Konzerterlebnisse ✦</p>
        <p class="hz-herz" aria-hidden="true">❤️</p>
        <h2 id="hz-titel">${summe === 1 ? 'Ein neues Herz für dich!' : `${summe} neue Herzen für dich!`}</h2>
        <p class="sp-text">Andere Fans hat dein Erlebnis berührt:</p>
        <ul class="hz-liste">${zeilen}</ul>
        ${data.length > 4 ? `<p class="sp-text sp-klein">… und ${data.length - 4} weitere Erlebnisse</p>` : ''}
        <div class="sp-knoepfe">
          <a class="btn" href="erlebnisse.html#bericht-${Number(data[0].id)}">Ansehen</a>
          <button class="btn btn-ghost" type="button" data-zu>Schließen</button>
        </div>
      </div>
    </div>`;
  document.body.append(el);
  document.body.classList.add('sp-offen');
  requestAnimationFrame(() => el.classList.add('sp-sichtbar'));
  supabase.rpc('herzen_gesehen').then(() => {}, () => {});   // nur einmal zeigen

  const zu = () => {
    document.removeEventListener('keydown', taste);
    el.classList.remove('sp-sichtbar');
    setTimeout(() => { el.remove(); document.body.classList.remove('sp-offen'); vorher?.focus?.(); }, 250);
  };
  const taste = e => { if (e.key === 'Escape') zu(); };
  document.addEventListener('keydown', taste);
  el.addEventListener('click', e => { if (e.target === el || e.target.closest('.sp-zu,[data-zu]')) zu(); });
  el.querySelector('[data-zu]').focus();
}
