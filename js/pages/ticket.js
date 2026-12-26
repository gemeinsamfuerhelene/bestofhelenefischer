// 🎟️ ticket.html (update-135)
//   ?t=PRÜFCODE  → Echtheitsprüfung (QR-Code auf dem Ticket) – für alle, auch ohne Anmeldung
//   ?g=GUTSCHEIN → „Für dich wartet ein Fanticket!“ – anmelden und abholen
import { supabase, initLayout, esc, msgHtml } from '../app.js';
import { ticketCanvas, schriftLaden, ticketDatum } from '../fanticket.js';

const root = document.getElementById('ticket');
const { user } = await initLayout();
const q = new URLSearchParams(location.search);
const pruef = (q.get('t') || '').trim(), gutschein = (q.get('g') || '').trim().toUpperCase();
const GUTSCHEIN_KEY = 'fanwelt-ticket-gutschein';

const rahmen = inhalt => `<section class="tk-seite">${inhalt}</section>`;

if (pruef) {
  root.innerHTML = rahmen('<p class="meta">Ticket wird geprüft …</p>');
  const { data, error } = await supabase.rpc('ticket_pruefen', { p_code: pruef });
  if (error || !data?.gueltig) {
    root.innerHTML = rahmen(`<div class="tk-siegel tk-falsch" aria-hidden="true">✕</div>
      <h1>Dieses Ticket gibt es nicht</h1>
      <p>Zu diesem QR-Code finden wir kein Fanticket der Helene Fischer Fanwelt. Vielleicht wurde das Bild verändert oder der Code ist unvollständig.</p>
      <p class="meta">Echte Fantickets gibt es nur für Mitglieder, die bei einem Fanwelt-Event dabei waren.</p>
      <a class="btn" href="index.html">Zur Fanwelt</a>`);
  } else {
    await schriftLaden();
    const bild = ticketCanvas(data).toDataURL('image/png');
    root.innerHTML = rahmen(`<div class="tk-siegel" aria-hidden="true">✓</div>
      <p class="eyebrow">Echtheitsprüfung</p>
      <h1>Echtes Fanticket ✨</h1>
      <p><strong>${esc(data.name)}</strong> war bei <strong>${esc(data.titel)}</strong> dabei – ${esc(ticketDatum(data.datum))}, Reihe ${Number(data.reihe)}, Platz ${Number(data.platz)}.</p>
      <img class="tk-bild" src="${bild}" alt="Fanticket ${esc(data.titel)} von ${esc(data.name)}">
      <p class="meta">Ticket-Nr. ${esc(data.ticket_nr)} · ausgestellt von der Helene Fischer Fanwelt (inoffizielle Fanseite)</p>
      ${user ? '<a class="btn btn-ghost" href="fanpass.html#tickets">Meine Tickets</a>' : '<a class="btn" href="login.html#registrieren">Auch dabei sein – kostenlos Mitglied werden</a>'}`);
  }
} else if (gutschein) {
  root.innerHTML = rahmen('<p class="meta">Einen Moment …</p>');
  const { data: g } = await supabase.rpc('gutschein_pruefen', { p_code: gutschein });
  if (!g?.gueltig) {
    root.innerHTML = rahmen(`<h1>Dieser Ticket-Link ist ungültig</h1><p>Bitte prüfe, ob der Link vollständig ist, oder schreib uns kurz auf Instagram.</p><a class="btn" href="index.html">Zur Fanwelt</a>`);
  } else if (g.eingeloest && !g.mein) {
    root.innerHTML = rahmen(`<h1>Dieses Ticket wurde schon abgeholt</h1><p>Der Ticket-Link für <strong>${esc(g.titel)}</strong> wurde bereits eingelöst.</p><a class="btn" href="index.html">Zur Fanwelt</a>`);
  } else if (g.mein) {
    root.innerHTML = rahmen(`<div class="tk-siegel" aria-hidden="true">✓</div><h1>Dein Ticket hast du schon 🎟️</h1><p>Du findest es jederzeit unter „Mein Fanpass“.</p><a class="btn" href="fanpass.html#tickets">Zu meinen Tickets</a>`);
  } else {
    const teaser = `<div class="tk-umschlag" aria-hidden="true">✉️</div>
      <p class="eyebrow">Eine kleine Überraschung</p>
      <h1>Für dich wartet ein Fanticket! 🎟️</h1>
      <p>Danke, dass du bei <strong>${esc(g.titel)}</strong> (${esc(ticketDatum(g.datum))}) mitgemacht hast! 💛 Als Dankeschön haben wir dir eine persönliche Eintrittskarte als Erinnerung zurückgelegt – mit deinem Namen, deiner Reihe und deinem Platz.</p>`;
    if (!user) {
      try { localStorage.setItem(GUTSCHEIN_KEY, gutschein); } catch {}
      const weiter = encodeURIComponent('ticket.html?g=' + gutschein);
      root.innerHTML = rahmen(`${teaser}
        <p>Um es abzuholen, brauchst du ein kostenloses Konto in der Helene Fischer Fanwelt – das dauert nur eine Minute.</p>
        <div class="actions" style="justify-content:center"><a class="btn" href="login.html?next=${weiter}#registrieren">Kostenlos registrieren</a>
          <a class="btn btn-ghost" href="login.html?next=${weiter}">Ich bin schon Mitglied</a></div>
        <p class="meta">Dein Ticket bleibt für dich reserviert. Nach der Anmeldung liegt es automatisch für dich bereit.</p>`);
    } else {
      root.innerHTML = rahmen(`${teaser}<button class="btn" type="button" id="tk-abholen">Ticket jetzt abholen ✨</button><div id="tk-msg" aria-live="polite"></div>`);
      document.getElementById('tk-abholen').addEventListener('click', async e => {
        e.currentTarget.disabled = true;
        const { data: r, error } = await supabase.rpc('gutschein_einloesen', { p_code: gutschein });
        if (error || !r?.ok) { document.getElementById('tk-msg').innerHTML = msgHtml(r?.grund === 'vergeben' ? 'Dieses Ticket wurde schon abgeholt.' : 'Das hat leider nicht geklappt – bitte versuch es gleich noch einmal.', 'error'); e.currentTarget.disabled = false; return; }
        try { localStorage.removeItem(GUTSCHEIN_KEY); } catch {}
        root.innerHTML = rahmen('<p class="meta">Dein Ticket wird eingepackt … ✉️</p>');
        const m = await import('../fanticket-popup.js');
        await m.starten();
        root.innerHTML = rahmen(`<div class="tk-siegel" aria-hidden="true">✓</div><h1>Willkommen in der Fanwelt! 💛</h1><p>Dein Ticket liegt jetzt unter „Mein Fanpass → Meine Tickets“.</p>
          <div class="actions" style="justify-content:center"><a class="btn" href="fanpass.html#tickets">Zu meinen Tickets</a><a class="btn btn-ghost" href="index.html">Fanwelt entdecken</a></div>`);
      });
    }
  }
} else {
  root.innerHTML = rahmen(`<h1>Fantickets</h1><p>Hier lassen sich Fantickets der Helene Fischer Fanwelt prüfen – einfach den QR-Code auf dem Ticket scannen.</p><a class="btn" href="index.html">Zur Fanwelt</a>`);
}
