// 🎟️ Überraschung: Ein Brief fliegt herein, öffnet sich, ein Dankeschön kommt heraus –
// und darin liegt das persönliche Fanticket (update-133/134). Einmal pro neuem Ticket.
// Wartet, bis andere Fenster (Sammelkarten, Herzen) zu sind. Tippen überspringt die Animation.
import { supabase, esc } from './app.js';
import { ticketCanvas, ticketStory, bildSpeichern, ticketDateiname, schriftLaden } from './fanticket.js';

const ruhig = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const warte = ms => new Promise(r => setTimeout(r, ms));

let laeuft = false;
export async function starten() {
  if (laeuft) return; laeuft = true;
  // Gutschein von ticket.html?g=… gemerkt (vor der Anmeldung)? Jetzt automatisch einlösen.
  let gemerkt = null; try { gemerkt = localStorage.getItem('fanwelt-ticket-gutschein'); } catch {}
  if (gemerkt) {
    const { error: fehler } = await supabase.rpc('gutschein_einloesen', { p_code: gemerkt });
    if (!fehler) try { localStorage.removeItem('fanwelt-ticket-gutschein'); } catch {}
  }
  try { await zeigen(); } finally { laeuft = false; }
}

async function zeigen() {
  const { data, error } = await supabase.rpc('meine_tickets');
  if (error || !Array.isArray(data)) return;
  const neu = data.filter(t => !t.gesehen);
  if (!neu.length) return;

  for (let i = 0; i < 90 && document.querySelector('.sp-hintergrund'); i++) await warte(1000);
  if (document.querySelector('.sp-hintergrund')) return;
  await schriftLaden();

  const t = neu[0];
  const bild = ticketCanvas(t).toDataURL('image/png');
  const vorname = esc(String(t.name || '').split(/[\s_–-]/)[0] || 'du');
  const danke = t.dankeschoen
    ? esc(t.dankeschoen).replace(/\n/g, '<br>')
    : `danke, dass du bei <strong>${esc(t.titel)}</strong> mit uns mitgefiebert hast! Solche Abende machen unsere Fanwelt zu etwas ganz Besonderem. 💛<br>Als kleine Erinnerung haben wir dir etwas eingepackt …`;
  let funken = '';
  for (let i = 0; i < 28; i++) funken += `<i style="left:${(Math.random() * 100).toFixed(1)}%;top:${(Math.random() * 100).toFixed(1)}%;animation-delay:${(Math.random() * 2.5).toFixed(2)}s"></i>`;

  const vorher = document.activeElement;
  const el = document.createElement('div');
  el.className = 'sp-hintergrund ft-hinweis';
  el.innerHTML = `
    <div class="ft-buehne" aria-hidden="true">
      <div class="ft-funken">${funken}</div>
      <div class="ft-umschlag">
        <div class="ft-rueck"></div>
        <div class="ft-brief"><div class="ft-anrede">Hallo ${vorname},</div><i></i><i></i><i></i><i class="kurz"></i></div>
        <div class="ft-front"></div>
        <div class="ft-klappe"><span class="ft-siegel">✦</span></div>
      </div>
      <div class="ft-gross" role="document">
        <div class="ft-anrede">Hallo ${vorname},</div>
        <p class="ft-dank">${danke}</p>
        <div class="ft-gruss">Dein Mike – Kogario</div>
        <button class="btn" type="button" data-weiter>Zu deinem Fanticket 🎟️</button>
      </div>
      <p class="ft-tipp">Tippen zum Überspringen</p>
    </div>
    <div class="sp-fenster ft-fenster" role="dialog" aria-modal="true" aria-labelledby="ft-titel">
      <button class="sp-zu" type="button" aria-label="Schließen">×</button>
      <div class="sp-inhalt">
        <p class="sp-eyebrow">✦ Eine kleine Überraschung ✦</p>
        <h2 id="ft-titel">Dein Fanticket ist da! 🎟️</h2>
        <p class="ft-dank-kurz">Danke, dass du dabei warst, ${vorname}! 💛</p>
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

  // Ablauf: hereinfliegen → Siegel glüht → Klappe auf → Brief steigt heraus → Ticket
  let fertig = false;
  const zumTicket = () => {
    if (fertig) return; fertig = true;
    el.classList.add('ft-zeig-ticket');
    setTimeout(() => el.querySelector('[data-story]')?.focus(), 500);
  };
  if (ruhig()) zumTicket();
  else {
    el.classList.add('ft-anim');
    (async () => {
      await warte(1300); if (fertig) return; el.classList.add('ft-offen');      // Klappe öffnet sich
      await warte(800);  if (fertig) return; el.classList.add('ft-brief-raus'); // Brief steigt heraus
      await warte(1700); if (fertig) return; el.classList.add('ft-lesen');      // großer Brief zum Lesen
      el.querySelector('.ft-tipp').textContent = '';
      setTimeout(() => el.querySelector('[data-weiter]')?.focus(), 600);
    })();
    // Tippen: während der Animation überspringen, beim Lesen nur über den Knopf weiter
    el.querySelector('.ft-buehne').addEventListener('click', e => { if (!el.classList.contains('ft-lesen') || e.target.closest('[data-weiter]')) zumTicket(); });
  }

  el.querySelector('[data-story]').addEventListener('click', () => bildSpeichern(ticketStory(t), ticketDateiname(t, 'Story'), true));
  el.querySelector('[data-png]').addEventListener('click', () => bildSpeichern(ticketCanvas(t), ticketDateiname(t), false));
  const zu = () => {
    document.removeEventListener('keydown', taste);
    el.classList.remove('sp-sichtbar');
    setTimeout(() => { el.remove(); document.body.classList.remove('sp-offen'); vorher?.focus?.(); }, 250);
  };
  const taste = e => { if (e.key === 'Escape') { if (!fertig) zumTicket(); else zu(); } };
  document.addEventListener('keydown', taste);
  el.addEventListener('click', e => { if (fertig && (e.target === el || e.target.closest('.sp-zu'))) zu(); });
}
