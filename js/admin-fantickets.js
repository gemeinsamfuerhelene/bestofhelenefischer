// 🎟️ Verwaltung: Fanwelt-Events & Fantickets (update-133)
// Event anlegen → nach dem Event „Vorschau“ ansehen → „Tickets vergeben“. Nichts passiert automatisch.
import { supabase, esc, msgHtml, deFehler } from './app.js';
import { ticketCanvas, schriftLaden } from './fanticket.js';

const box = 'border:1px solid var(--border);border-radius:14px;padding:1rem 1.1rem;background:var(--surface)';
const zeit = d => d ? new Date(d).toLocaleString('de-DE', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Berlin' }) : '–';
// Datum/Uhrzeit für <input type="datetime-local"> in deutscher Zeit
const lokal = d => { if (!d) return ''; const p = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Berlin', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' }).format(new Date(d)); return p.replace(' ', 'T'); };
const ausLokal = v => { if (!v) return null; const d = new Date(v + ':00'); return d.toISOString(); };   // Browser steht bei Mike auf deutscher Zeit

export async function zeigen(body) {
  body.innerHTML = '<p class="meta">Lade …</p>';
  const { data: events, error } = await supabase.from('fanwelt_events').select('*').order('event_datum', { ascending: false });
  if (error) { body.innerHTML = msgHtml(/fanwelt_events|schema cache|does not exist/i.test(error.message) ? 'Bitte zuerst update-133-fantickets.sql im Supabase-Editor ausführen.' : deFehler(error), 'warn'); return; }
  body.innerHTML = `<div style="display:grid;gap:1rem">
    <div style="${box}">
      <h3 style="margin:0 0 .4rem">🎟️ Fantickets</h3>
      <p class="meta" style="margin:0">So geht's: Event anlegen (Zeitfenster = wann im Fan-Chat mitgeschrieben werden muss). Nach dem Event erst <strong>Vorschau</strong> ansehen, dann <strong>Tickets vergeben</strong>.
        Die Fans sehen ihr Ticket beim nächsten Besuch als Überraschung und dauerhaft unter „Mein Fanpass → Meine Tickets“. Reihe 1/2/3 richtet sich nach der Zahl der Nachrichten, der Platz nach der Reihenfolge, in der man in den Chat kam.</p>
    </div>
    <div id="ev-liste" style="display:grid;gap:1rem">${events.map(eventHtml).join('') || '<p class="meta">Noch keine Events.</p>'}</div>
    <details style="${box}"><summary><strong>➕ Neues Event anlegen</strong></summary>${formHtml({})}</details>
  </div>`;

  body.querySelectorAll('form[data-ev]').forEach(f => f.addEventListener('submit', e => speichern(e, body)));
  body.querySelectorAll('[data-vorschau]').forEach(b => b.addEventListener('click', () => vorschau(b)));
  body.querySelectorAll('[data-vergeben]').forEach(b => b.addEventListener('click', () => vergeben(b, body)));
  body.querySelectorAll('[data-gs]').forEach(f => f.addEventListener('submit', gutscheinNeu));
  body.querySelectorAll('[data-gs-box]').forEach(d => d.addEventListener('toggle', () => { if (d.open) gutscheinListe(d.dataset.gsBox); }));
  body.querySelectorAll('[data-liste]').forEach(b => b.addEventListener('click', () => liste(b)));
  body.querySelectorAll('[data-muster]').forEach(b => b.addEventListener('click', () => muster(b, events.find(x => x.id === Number(b.dataset.muster)))));
}

function eventHtml(e) {
  return `<div style="${box}" data-event="${e.id}">
    <h3 style="margin:0 0 .3rem">${esc(e.titel)} <small class="meta">· ${esc(e.code)} · ${esc(e.untertitel || '')}</small></h3>
    <p class="meta" style="margin:0 0 .6rem">Zeitfenster: ${zeit(e.von)} – ${zeit(e.bis)} · ab ${e.min_nachrichten} Nachricht(en) · Reihe 1 ab ${e.reihe1_ab}, Reihe 2 ab ${e.reihe2_ab}
      ${e.bonus_karte ? ` · Bonuskarte „${esc(e.bonus_karte)}“ ab ${e.bonus_ab ?? '–'} Nachrichten` : ''}<br>
      ${e.vergeben_am ? `✓ Tickets vergeben am ${zeit(e.vergeben_am)}` : '⏳ Noch keine Tickets vergeben'}${e.aktiv ? '' : ' · ⏸ inaktiv'}</p>
    <div style="display:flex;flex-wrap:wrap;gap:.5rem">
      <button class="btn btn-small btn-ghost" type="button" data-vorschau="${e.id}">👀 Vorschau</button>
      <button class="btn btn-small" type="button" data-vergeben="${e.id}">🎟️ Tickets vergeben</button>
      <button class="btn btn-small btn-ghost" type="button" data-muster="${e.id}">Muster-Ticket</button>
      <button class="btn btn-small btn-ghost" type="button" data-liste="${e.id}">👥 Wer hat ein Ticket?</button>
    </div>
    <div data-ausgabe="${e.id}" style="margin-top:.6rem"></div>
    <details style="margin-top:.6rem" data-gs-box="${e.id}"><summary class="meta">🎁 Ticket-Gutscheine (z. B. für Fans, die ihr Bingo auf Instagram geteilt haben)</summary>
      <p class="meta" style="margin:.5rem 0">Pro Fan einen Gutschein erstellen und den Link per Instagram-Nachricht schicken. Wer noch kein Mitglied ist, meldet sich kostenlos an – danach liegt das Ticket automatisch bereit${e.bonus_karte ? ' (inkl. Bonuskarte)' : ''}. Jeder Link funktioniert nur einmal.</p>
      <form data-gs="${e.id}" style="display:flex;flex-wrap:wrap;gap:.5rem;align-items:end">
        <label style="display:grid;gap:.2rem;flex:1;min-width:200px">Notiz (nur für dich)<input name="notiz" maxlength="80" placeholder="z. B. Bingo-Story von @…"></label>
        <button class="btn btn-small" type="submit">Gutschein erstellen</button>
      </form>
      <div data-gs-neu="${e.id}"></div>
      <div data-gs-liste="${e.id}" style="margin-top:.5rem"></div>
    </details>
    <details style="margin-top:.6rem"><summary class="meta">Bearbeiten</summary>${formHtml(e)}</details>
  </div>`;
}

function formHtml(e) {
  const f = (n, l, wert, typ = 'text', extra = '') => `<label style="display:grid;gap:.2rem">${l}<input name="${n}" type="${typ}" value="${esc(wert ?? '')}" ${extra}></label>`;
  return `<form data-ev="${e.id || ''}" style="display:grid;gap:.6rem;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));margin-top:.6rem">
    ${f('titel', 'Titel', e.titel, 'text', 'required maxlength="80" placeholder="z. B. Silvester in der Fanwelt 2026"')}
    ${f('code', 'Kürzel (Ticketnummer)', e.code, 'text', 'required pattern="[A-Z0-9]{2,12}" placeholder="z. B. SIL26"')}
    ${f('untertitel', 'Art', e.untertitel ?? 'Watch-Party', 'text', 'maxlength="60"')}
    ${f('event_datum', 'Datum', e.event_datum, 'date', 'required')}
    ${f('einlass', 'Einlass', e.einlass ?? '20:00 Uhr', 'text', 'maxlength="20"')}
    ${f('ort', 'Ort', e.ort ?? 'Fan-Chat · helene-fanwelt.de', 'text', 'maxlength="60"')}
    ${f('von', 'Mitschreiben ab', lokal(e.von), 'datetime-local', 'required')}
    ${f('bis', 'Mitschreiben bis', lokal(e.bis), 'datetime-local', 'required')}
    ${f('min_nachrichten', 'Mindestens Nachrichten', e.min_nachrichten ?? 1, 'number', 'min="1" required')}
    ${f('reihe1_ab', 'Reihe 1 ab Nachrichten', e.reihe1_ab ?? 20, 'number', 'min="1" required')}
    ${f('reihe2_ab', 'Reihe 2 ab Nachrichten', e.reihe2_ab ?? 10, 'number', 'min="1" required')}
    ${f('bonus_karte', 'Bonuskarte (Code, optional)', e.bonus_karte, 'text')}
    ${f('bonus_ab', 'Bonuskarte ab Nachrichten', e.bonus_ab, 'number', 'min="1"')}
    <label style="display:grid;gap:.2rem">Farbe<select name="farbe">${[['bordeaux', 'Bordeaux'], ['nacht', 'Nachtblau (Silvester)'], ['navy', 'Navy (Fleetopia)'], ['rose', 'Rosé']].map(([w, l]) => `<option value="${w}" ${e.farbe === w ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
    ${f('spruch', 'Spruch', e.spruch ?? 'Ich war dabei!', 'text', 'maxlength="40"')}
    <label style="display:grid;gap:.2rem;grid-column:1/-1">Dankeschön im Brief (optional – beginnt nach „Hallo Vorname,“)<textarea name="dankeschoen" rows="3" maxlength="400" placeholder="leer = Standardtext">${esc(e.dankeschoen ?? '')}</textarea></label>
    <label style="display:flex;gap:.4rem;align-items:center"><input type="checkbox" name="aktiv" ${e.aktiv === false ? '' : 'checked'}> Aktiv</label>
    <div style="grid-column:1/-1;display:flex;gap:.6rem;align-items:center"><button class="btn btn-small" type="submit">Speichern</button><span class="meta" data-msg></span></div>
  </form>`;
}

async function speichern(ev, body) {
  ev.preventDefault();
  const f = ev.currentTarget, d = Object.fromEntries(new FormData(f));
  const zahl = v => v === '' || v == null ? null : Number(v);
  const row = {
    titel: d.titel.trim(), code: d.code.trim().toUpperCase(), untertitel: d.untertitel.trim() || null, event_datum: d.event_datum,
    einlass: d.einlass.trim() || null, ort: d.ort.trim() || 'Fan-Chat · helene-fanwelt.de', von: ausLokal(d.von), bis: ausLokal(d.bis),
    min_nachrichten: zahl(d.min_nachrichten), reihe1_ab: zahl(d.reihe1_ab), reihe2_ab: zahl(d.reihe2_ab),
    bonus_karte: d.bonus_karte.trim() || null, bonus_ab: zahl(d.bonus_ab), farbe: d.farbe, spruch: d.spruch.trim() || 'Ich war dabei!', aktiv: !!d.aktiv, dankeschoen: (d.dankeschoen || '').trim() || null,
  };
  const id = f.dataset.ev;
  const { error } = id ? await supabase.from('fanwelt_events').update(row).eq('id', id) : await supabase.from('fanwelt_events').insert(row);
  if (error) { f.querySelector('[data-msg]').textContent = deFehler(error); return; }
  zeigen(body);
}

async function vorschau(b) {
  const aus = document.querySelector(`[data-ausgabe="${b.dataset.vorschau}"]`);
  aus.innerHTML = '<p class="meta">Zähle …</p>';
  const { data: v, error } = await supabase.rpc('admin_event_vorschau', { p_event: Number(b.dataset.vorschau) });
  if (error) { aus.innerHTML = msgHtml(deFehler(error), 'error'); return; }
  aus.innerHTML = `<div class="notice info">👥 <strong>${v.teilnehmer}</strong> Fans bekämen ein Ticket (${v.nachrichten} Nachrichten insgesamt):
    Reihe 1: ${v.reihe1} · Reihe 2: ${v.reihe2} · Reihe 3: ${v.reihe3}${v.bonus ? ` · Bonuskarte: ${v.bonus}` : ''}${v.schon_vergeben ? ` · schon vergeben: ${v.schon_vergeben}` : ''}<br>
    <small>Verteilung (Nachrichten → Fans): ${(v.verteilung || []).map(x => `${x.nachrichten} → ${x.fans}`).join(' · ') || '–'}</small></div>`;
}

async function vergeben(b, body) {
  if (!confirm('Tickets jetzt ausstellen? Wer schon eines hat, behält es. Die Fans sehen ihr Ticket beim nächsten Besuch.')) return;
  b.disabled = true;
  const aus = document.querySelector(`[data-ausgabe="${b.dataset.vergeben}"]`);
  const { data: r, error } = await supabase.rpc('admin_event_vergeben', { p_event: Number(b.dataset.vergeben) });
  b.disabled = false;
  if (error) { aus.innerHTML = msgHtml(deFehler(error), 'error'); return; }
  aus.innerHTML = `<div class="notice success">🎟️ ${r.tickets_neu} neue Tickets ausgestellt (insgesamt ${r.tickets_gesamt})${r.karten_neu ? ` · ${r.karten_neu} Bonuskarten vergeben` : ''}.</div>`;
}

async function liste(b) {
  const aus = document.querySelector(`[data-ausgabe="${b.dataset.liste}"]`);
  const { data, error } = await supabase.from('fantickets').select('name,fanpass_nr,reihe,platz,nachrichten,ticket_nr,gesehen')
    .eq('event_id', Number(b.dataset.liste)).order('reihe').order('platz');
  if (error) { aus.innerHTML = msgHtml(deFehler(error), 'error'); return; }
  if (!data.length) { aus.innerHTML = '<p class="meta">Noch keine Tickets vergeben.</p>'; return; }
  const ev = document.querySelector(`[data-event="${b.dataset.liste}"]`);
  aus.innerHTML = `<p class="meta">${data.length} Tickets · 👀 = hat die Überraschung schon gesehen</p>
    <div style="overflow-x:auto"><table class="admin-tabelle" style="width:100%;border-collapse:collapse;font-size:.92rem">
      <thead><tr style="text-align:left"><th>Fan</th><th>Fanpass</th><th>Reihe</th><th>Platz</th><th>Nachrichten</th><th>Ticket</th><th></th></tr></thead>
      <tbody>${data.map(t => `<tr style="border-top:1px solid var(--border)"><td><strong>${esc(t.name)}</strong></td><td>${t.fanpass_nr ? '#' + String(t.fanpass_nr).padStart(4, '0') : '–'}</td>
        <td>${t.reihe}</td><td>${t.platz}</td><td>${t.nachrichten}</td><td>${esc(t.ticket_nr)}</td><td>${t.gesehen ? '👀' : ''}</td></tr>`).join('')}</tbody>
    </table></div>`;
}

const gutscheinLink = c => 'https://helene-fanwelt.de/ticket.html?g=' + c;
async function gutscheinNeu(ev) {
  ev.preventDefault();
  const f = ev.currentTarget, id = Number(f.dataset.gs), aus = document.querySelector(`[data-gs-neu="${id}"]`);
  const { data: code, error } = await supabase.rpc('admin_gutschein_erstellen', { p_event: id, p_notiz: f.elements.notiz.value });
  if (error) { aus.innerHTML = msgHtml(/admin_gutschein|schema cache|does not exist/i.test(error.message) ? 'Bitte zuerst update-135 im Supabase-Editor ausführen.' : deFehler(error), 'error'); return; }
  const titel = document.querySelector(`[data-event="${id}"] h3`)?.firstChild?.textContent?.trim() || 'unserem Event';
  const text = `Hey du 💛 Danke, dass du bei ${titel} mitgemacht und dein Bingo geteilt hast! Als kleines Dankeschön haben wir dir ein persönliches Fanticket der Helene Fischer Fanwelt zurückgelegt 🎟️✨ Hier kannst du es abholen (kostenlos): ${gutscheinLink(code)}`;
  aus.innerHTML = `<div class="notice success" style="margin-top:.6rem">🎁 Gutschein <strong>${esc(code)}</strong> erstellt.<br>
    <small>Nachricht für Instagram:</small><textarea readonly rows="4" style="width:100%;margin-top:.3rem">${esc(text)}</textarea>
    <button class="btn btn-small" type="button" data-kopie>Nachricht kopieren</button></div>`;
  aus.querySelector('[data-kopie]').addEventListener('click', async b => {
    try { await navigator.clipboard.writeText(text); b.target.textContent = 'Kopiert ✓'; } catch { aus.querySelector('textarea').select(); }
  });
  f.reset(); gutscheinListe(id);
}
async function gutscheinListe(id) {
  const aus = document.querySelector(`[data-gs-liste="${id}"]`);
  const { data, error } = await supabase.from('fanticket_gutscheine').select('code,notiz,erstellt_am,eingeloest_am').eq('event_id', Number(id)).order('erstellt_am', { ascending: false });
  if (error) { aus.innerHTML = ''; return; }
  aus.innerHTML = data.length ? `<ul style="margin:0;padding-left:1.1rem">${data.map(g => `<li><code>${esc(g.code)}</code> ${g.notiz ? '· ' + esc(g.notiz) : ''} · ${g.eingeloest_am ? `✓ abgeholt am ${zeit(g.eingeloest_am)}` : '⏳ noch nicht abgeholt'}</li>`).join('')}</ul>` : '<p class="meta">Noch keine Gutscheine.</p>';
}

async function muster(b, e) {
  await schriftLaden();
  const aus = document.querySelector(`[data-ausgabe="${b.dataset.muster}"]`);
  const t = { ...e, datum: e.event_datum, ticket_nr: e.code + '-001', reihe: 1, platz: 1, nachrichten: 27, name: 'Dein Name', fanpass_nr: 0, pruef_code: 'muster0000000000' };
  aus.innerHTML = `<img src="${ticketCanvas(t).toDataURL('image/png')}" alt="Muster-Ticket" style="width:100%;max-width:760px;height:auto;display:block">`;
}

// 🤫 Kasten für die Übersicht: geheime Karten, die bald erreichbar sind
export async function geheimeKarten(body) {
  const heute = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Berlin' }).format(new Date());
  const { data, error } = await supabase.from('sammelkarten').select('titel,gueltig_von,gueltig_bis,geruecht').eq('geheim', true).eq('aktiv', true)
    .not('gueltig_von', 'is', null).gte('gueltig_bis', heute).order('gueltig_von').limit(4);
  if (error || !data?.length) return;
  const tage = d => Math.round((new Date(d + 'T12:00:00') - new Date(heute + 'T12:00:00')) / 864e5);
  const el = document.createElement('section');
  el.className = 'stat-liste';
  el.innerHTML = `<h3>🤫 Geheime Karten demnächst</h3>
    <ul style="margin:.3rem 0 0;padding-left:1.1rem">${data.map(k => {
      const n = tage(k.gueltig_von);
      return `<li><strong>${esc(k.titel)}</strong> – ${n <= 0 ? '<strong>heute erreichbar!</strong>' : n === 1 ? 'morgen' : `in ${n} Tagen`} (${new Date(k.gueltig_von + 'T12:00:00').toLocaleDateString('de-DE', { day: 'numeric', month: 'long' })})
        ${k.geruecht ? `<br><small class="meta">Gerücht im Sammelalbum: „${esc(k.geruecht)}“</small>` : ''}</li>`;
    }).join('')}</ul>
    <p class="meta" style="margin:.4rem 0 0">💡 Tipp: Ein paar Tage vorher einen kleinen Teaser auf Insta/WhatsApp posten – ohne die Karte zu verraten.</p>`;
  body.prepend(el);
}
