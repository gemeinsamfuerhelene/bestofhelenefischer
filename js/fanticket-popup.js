// 🎟️ Überraschung: „Dein Fanticket ist da!“ – erscheint einmal pro neuem Ticket (update-133).
// Wartet, bis andere Fenster (Sammelkarten, Herzen) zu sind.
import { supabase, esc } from './app.js';
import { ticketCanvas, ticketStory, bildSpeichern, ticketDateiname, schriftLaden } from './fanticket.js';

export async function starten() {
  const { data, error } = await supabase.rpc('meine_tickets');
  if (error || !Array.isArray(data)) return;
  const neu = data.filter(t => !t.gesehen);
  if (!neu.length) return;

  for (let i = 0; i < 90 && document.querySelector('.sp-hintergrund'); i++) await new Promise(r => setTimeout(r, 1000));
  if (document.querySelector('.sp-hintergrund')) return;
  await schriftLaden();

  const t = neu[0];
  const bild = ticketCanvas(t).toDataURL('image/png');
  const vorher = document.activeElement;
  const el = document.createElement('div');
  el.className = 'sp-hintergrund ft-hinweis';
  el.innerHTML = `<div class="sp-fenster ft-fenster" role="dialog" aria-modal="true" aria-labelledby="ft-titel">
      <button class="sp-zu" type="button" aria-label="Schließen">×</button>
      <div class="sp-inhalt">
        <p class="sp-eyebrow">✦ Eine kleine Überraschung ✦</p>
        <h2 id="ft-titel">Dein Fanticket ist da! 🎟️</h2>
        <p class="sp-text">Danke, dass du bei <strong>${esc(t.titel)}</strong> dabei warst – hier ist deine persönliche Eintrittskarte als Erinnerung. 💛</p>
        <img class="ft-bild" src="${bild}" alt="Dein Fanticket für ${esc(t.titel)}, Reihe ${Number(t.reihe)}, Platz ${Number(t.platz)}">
        <div class="sp-knoepfe">
          <button class="btn" type="button" data-story>Story-Bild teilen</button>
          <button class="btn btn-ghost" type="button" data-png>Ticket speichern</button>
        </div>
        <p class="sp-text sp-klein">Alle deine Tickets findest du jederzeit unter <a href="fanpass.html#tickets">Mein Fanpass → Meine Tickets</a>.</p>
      </div>
    </div>`;
  document.body.append(el);
  document.body.classList.add('sp-offen');
  requestAnimationFrame(() => el.classList.add('sp-sichtbar'));
  supabase.rpc('tickets_gesehen', { p_ids: neu.map(x => x.id) }).then(() => {}, () => {});   // nur einmal zeigen

  el.querySelector('[data-story]').addEventListener('click', () => bildSpeichern(ticketStory(t), ticketDateiname(t, 'Story'), true));
  el.querySelector('[data-png]').addEventListener('click', () => bildSpeichern(ticketCanvas(t), ticketDateiname(t), false));
  const zu = () => {
    document.removeEventListener('keydown', taste);
    el.classList.remove('sp-sichtbar');
    setTimeout(() => { el.remove(); document.body.classList.remove('sp-offen'); vorher?.focus?.(); }, 250);
  };
  const taste = e => { if (e.key === 'Escape') zu(); };
  document.addEventListener('keydown', taste);
  el.addEventListener('click', e => { if (e.target === el || e.target.closest('.sp-zu')) zu(); });
  el.querySelector('[data-story]').focus();
}
