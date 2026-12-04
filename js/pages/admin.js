import { supabase, initLayout, getProfile, esc, fmtDate, uploadImage, msgHtml, deleteBerichtBilder } from '../app.js';

await initLayout({ requireLogin: true });

const root = document.getElementById('admin');
const jahr = d => d ? new Date(d).getFullYear() : '';
const kurz = (t, n = 120) => esc(t && t.length > n ? t.slice(0, n) + '…' : t);

// ---------------------------------------------------------------------
//  Welche Tabellen gibt es, welche Felder haben sie?
//  t: text (Standard) | textarea | date | number | url | checkbox | select | ref | image
// ---------------------------------------------------------------------
const TABLES = {
  news: {
    label: 'News', order: 'created_at', desc: true,
    fields: [
      { n: 'titel', l: 'Titel', req: 1 },
      { n: 'inhalt', l: 'Text', t: 'textarea', req: 1 },
      { n: 'bild_url', l: 'Bild', t: 'image' },
      { n: 'veroeffentlicht', l: 'Veröffentlicht', t: 'checkbox', def: true },
    ],
    row: r => `<strong>${esc(r.titel)}</strong> <span class="meta">${fmtDate(r.created_at)}${r.veroeffentlicht ? '' : ' · <span class="badge-off">Entwurf</span>'}</span>`,
  },
  konzerte: {
    label: 'Live-Termine', order: 'datum', desc: true,
    fields: [
      { n: 'datum', l: 'Datum', t: 'date', req: 1 },
      { n: 'uhrzeit', l: 'Uhrzeit', hint: 'z. B. 20:00' },
      { n: 'stadt', l: 'Stadt', req: 1 },
      { n: 'location', l: 'Location / Halle' },
      { n: 'land', l: 'Land', def: 'Deutschland' },
      { n: 'tour', l: 'Tour / Anlass', hint: 'z. B. 360° Stadion Tour, Festival, Gala' },
      { n: 'ticket_url', l: 'Ticket-Link', t: 'url' },
      { n: 'hinweis', l: 'Hinweis', t: 'textarea' },
    ],
    row: r => `<span class="art-badge live">LIVE</span> <strong>${fmtDate(r.datum)} – ${esc(r.stadt)}</strong> <span class="meta">${esc(r.location || '')} ${esc(r.tour || '')}</span>`,
  },
  tv_termine: {
    label: 'TV-Termine', order: 'datum', desc: true,
    fields: [
      { n: 'datum', l: 'Datum', t: 'date', req: 1 },
      { n: 'uhrzeit', l: 'Uhrzeit', hint: 'z. B. 20:15' },
      { n: 'sender', l: 'Sender', req: 1, hint: 'z. B. ZDF, ARD, ORF 2, SRF 1' },
      { n: 'sendung', l: 'Show / Sendung', req: 1, hint: 'z. B. Die Helene Fischer Show' },
      { n: 'art', l: 'Art (freiwillig)', t: 'select', opts: ['Auftritt', 'Eigene Show', 'Interview', 'Dokumentation', 'Wiederholung', 'Sonstiges'] },
      { n: 'hinweis', l: 'Hinweis (freiwillig)', t: 'textarea' },
      { n: 'mediathek_url', l: 'Mediathek-Link (freiwillig)', t: 'url' },
    ],
    row: r => `<span class="art-badge tv">TV</span> <strong>${fmtDate(r.datum)}${r.uhrzeit ? ', ' + esc(r.uhrzeit) + ' Uhr' : ''} – ${esc(r.sendung)}</strong> <span class="meta">${esc(r.sender)}${r.art ? ' · ' + esc(r.art) : ''}</span>`,
  },
  releases: {
    label: 'Diskografie', order: 'erscheinungsdatum', desc: true,
    fields: [
      { n: 'titel', l: 'Titel', req: 1 },
      { n: 'typ', l: 'Kategorie', t: 'select', req: 1, opts: ['Standard-Album', 'Live-Album', 'Kompilation', 'Besondere Ausgabe', 'Single/Maxi-CD'] },
      { n: 'erscheinungsdatum', l: 'Erscheinungsdatum', t: 'date' },
      { n: 'label', l: 'Plattenlabel' },
      { n: 'cover_url', l: 'Cover', t: 'image', hint: 'quadratisch, z. B. 1000 × 1000 Pixel' },
      { n: 'beschreibung', l: 'Beschreibung', t: 'textarea' },
      { n: 'trackliste', l: 'Titelliste', t: 'textarea', hint: 'ein Titel pro Zeile, z. B. „Atemlos durch die Nacht (3:39)“' },
      { n: 'mitwirkende', l: 'Mitwirkende', t: 'textarea', hint: 'eine Person pro Zeile: Name – Rolle, z. B. „Jean Frankfurter – Produktion“' },
      { n: 'credits', l: '© Credits', t: 'textarea', hint: 'z. B. „℗ 2013 Polydor, a division of Universal Music GmbH“' },
    ],
    row: r => `<strong>${esc(r.titel)}</strong> <span class="meta">${esc(r.typ)} · ${jahr(r.erscheinungsdatum)}</span>`,
  },
  chartplatzierungen: {
    label: 'Charts', order: 'datum', desc: true,
    fields: [
      { n: 'release_id', l: 'Veröffentlichung', t: 'ref', hint: 'optional – verknüpft mit der Diskografie' },
      { n: 'titel', l: 'Titel', req: 1 },
      { n: 'typ', l: 'Typ', t: 'select', req: 1, opts: ['Album', 'Single'] },
      { n: 'land', l: 'Land', req: 1, def: 'DE', hint: 'z. B. DE, AT, CH' },
      { n: 'chart', l: 'Chart', def: 'Offizielle Deutsche Charts' },
      { n: 'position', l: 'Platzierung', t: 'number', req: 1 },
      { n: 'datum', l: 'Chartwoche', t: 'date', req: 1 },
      { n: 'wochen', l: 'Wochen in den Charts', t: 'number' },
      { n: 'hinweis', l: 'Hinweis' },
    ],
    row: r => `<strong>#${r.position} – ${esc(r.titel)}</strong> <span class="meta">${esc(r.typ)} · ${esc(r.land)} · ${fmtDate(r.datum)}</span>`,
  },
  auszeichnungen: {
    label: 'Gold & Platin', order: 'datum', desc: true, select: '*, releases(titel)',
    fields: [
      { n: 'release_id', l: 'Veröffentlichung', t: 'ref', req: 1 },
      { n: 'stufe', l: 'Stufe', t: 'select', req: 1, opts: ['Gold', 'Platin', 'Diamant'] },
      { n: 'anzahl', l: 'Anzahl', t: 'number', def: 1, hint: 'z. B. 3 für 3× Platin' },
      { n: 'land', l: 'Land', req: 1, def: 'DE' },
      { n: 'verband', l: 'Verband', def: 'BVMI', hint: 'z. B. BVMI, IFPI Austria, IFPI Schweiz' },
      { n: 'datum', l: 'Verleihungsdatum', t: 'date' },
      { n: 'einheiten', l: 'Verkaufte Einheiten', t: 'number' },
      { n: 'quelle_url', l: 'Quelle (Link)', t: 'url' },
    ],
    row: r => `<strong>${r.anzahl > 1 ? r.anzahl + '× ' : ''}${esc(r.stufe)} – ${esc(r.releases?.titel || '?')}</strong> <span class="meta">${esc(r.land)} · ${esc(r.verband || '')} ${r.datum ? '· ' + fmtDate(r.datum) : ''}</span>`,
  },
  werbung: {
    label: 'Werbung', order: 'created_at', desc: true,
    fields: [
      { n: 'titel', l: 'Titel / Alternativtext', req: 1 },
      { n: 'bild_url', l: 'Banner-Bild', t: 'image', hint: 'ohne Bild wird der Titel als Text-Anzeige gezeigt' },
      { n: 'ziel_url', l: 'Ziel-Link', t: 'url', req: 1 },
      { n: 'platz', l: 'Platzierung', t: 'select', req: 1, opts: ['oben', 'unten'] },
      { n: 'aktiv', l: 'Aktiv', t: 'checkbox', def: true },
    ],
    row: r => `<strong>${esc(r.titel)}</strong> <span class="meta">${esc(r.platz)} · ${r.aktiv ? 'aktiv' : '<span class="badge-off">inaktiv</span>'} · ${r.klicks} Klicks</span>`,
  },
  konzert_berichte: {
    label: 'Fan-Erlebnisse', order: 'created_at', desc: true, moderate: 'freigegeben', select: '*, profiles(username)',
    row: r => `<strong>${esc(r.titel)}</strong> <span class="meta">${r.konzert_stadt ? esc(r.konzert_stadt) + ', ' + fmtDate(r.konzert_datum) + ' · ' : ''}von ${esc(r.profiles?.username || '?')} · ${fmtDate(r.created_at)}${r.freigegeben ? '' : ' · <span class="badge-off">ausgeblendet</span>'}</span><p>${kurz(r.text)}</p>`,
  },
  gaestebuch: {
    label: 'Gästebuch', order: 'created_at', desc: true, moderate: 'sichtbar', select: '*, profiles(username)',
    row: r => `<strong>${esc(r.profiles?.username || '?')}</strong> <span class="meta">${fmtDate(r.created_at)}${r.sichtbar ? '' : ' · <span class="badge-off">ausgeblendet</span>'}</span><p>${kurz(r.nachricht)}</p>`,
  },
};

// ---------------------------------------------------------------------
let releaseOptions = null;
async function getReleaseOptions() {
  if (!releaseOptions) {
    const { data } = await supabase.from('releases').select('id,titel,erscheinungsdatum').order('erscheinungsdatum', { ascending: false });
    releaseOptions = data || [];
  }
  return releaseOptions;
}

async function feldHtml(f) {
  const id = 'f_' + f.n, req = f.req ? 'required' : '';
  const label = `<label for="${id}">${esc(f.l)}${f.req ? ' *' : ''}${f.hint ? ` <small>(${esc(f.hint)})</small>` : ''}</label>`;
  switch (f.t) {
    case 'checkbox':
      return `<label class="check"><input type="checkbox" id="${id}" name="${f.n}"${f.def ? ' checked' : ''}> ${esc(f.l)}</label>`;
    case 'textarea':
      return `<div class="field">${label}<textarea id="${id}" name="${f.n}" rows="5" ${req}></textarea></div>`;
    case 'select':
      return `<div class="field">${label}<select id="${id}" name="${f.n}" ${req}><option value="">– bitte wählen –</option>${f.opts.map(o => `<option>${esc(o)}</option>`).join('')}</select></div>`;
    case 'ref': {
      const opts = await getReleaseOptions();
      return `<div class="field">${label}<select id="${id}" name="${f.n}" ${req}><option value="">– keine –</option>${opts.map(o => `<option value="${o.id}">${esc(o.titel)}${o.erscheinungsdatum ? ` (${jahr(o.erscheinungsdatum)})` : ''}</option>`).join('')}</select></div>`;
    }
    case 'image':
      return `<div class="field">${label}<div class="image-field">
        <input id="${id}" type="url" name="${f.n}" placeholder="https://… oder unten eine Datei hochladen">
        <input type="file" accept="image/jpeg,image/png,image/webp,image/gif" data-upload="${f.n}" aria-label="Bild hochladen"></div></div>`;
    default:
      return `<div class="field">${label}<input id="${id}" name="${f.n}" type="${f.t || 'text'}" ${f.t === 'number' ? 'step="1"' : ''} value="${esc(f.def ?? '')}" ${req}></div>`;
  }
}

function sammeln(form, cfg) {
  const o = {};
  for (const f of cfg.fields) {
    const el = form.elements[f.n];
    if (f.t === 'checkbox') { o[f.n] = el.checked; continue; }
    const v = el.value.trim();
    o[f.n] = v === '' ? null : (f.t === 'number' || f.t === 'ref') ? Number(v) : v;
  }
  return o;
}

function fuellen(form, cfg, r) {
  for (const f of cfg.fields) {
    const el = form.elements[f.n];
    if (f.t === 'checkbox') el.checked = !!r[f.n];
    else el.value = r[f.n] ?? '';
  }
}

async function tabOeffnen(key) {
  const cfg = TABLES[key];
  root.querySelectorAll('.tab').forEach(b => b.classList.toggle('active', b.dataset.tab === key));
  history.replaceState(null, '', `?tab=${key}`);

  const body = root.querySelector('.admin-body');
  body.innerHTML = (cfg.fields
    ? `<form class="card form"><h2 class="form-title">Neu: ${esc(cfg.label)}</h2>
        ${(await Promise.all(cfg.fields.map(feldHtml))).join('')}
        <div class="actions"><button class="btn" type="submit">Speichern</button><button class="btn btn-ghost" type="reset">Abbrechen / Neu</button></div>
        <div class="msg"></div></form>`
    : `<p class="meta">Beiträge von Fans: freigeben, ausblenden oder löschen.</p>`)
    + `<div class="admin-list"></div>`;

  const form = body.querySelector('form');
  const list = body.querySelector('.admin-list');
  let rows = [], editId = null;

  async function laden() {
    list.innerHTML = '<p class="meta">Lade …</p>';
    const { data, error } = await supabase.from(key).select(cfg.select || '*')
      .order(cfg.order, { ascending: !cfg.desc, nullsFirst: false }).limit(300);
    if (error) { list.innerHTML = msgHtml(error.message, 'error'); return; }
    rows = data;
    list.innerHTML = rows.length ? rows.map((r, i) => `<div class="admin-row" data-i="${i}">
        <div class="admin-row-main">${cfg.row(r)}</div>
        <div class="actions">
          ${cfg.fields ? '<button class="btn btn-small btn-ghost" data-act="edit">Bearbeiten</button>' : ''}
          ${cfg.moderate ? `<button class="btn btn-small btn-ghost" data-act="toggle">${r[cfg.moderate] ? 'Ausblenden' : 'Freigeben'}</button>` : ''}
          <button class="btn btn-small btn-danger" data-act="del">Löschen</button>
        </div></div>`).join('')
      : '<p class="meta">Noch keine Einträge.</p>';
  }

  list.addEventListener('click', async e => {
    const btn = e.target.closest('[data-act]');
    if (!btn) return;
    const r = rows[btn.closest('.admin-row').dataset.i];
    if (btn.dataset.act === 'edit') {
      editId = r.id;
      fuellen(form, cfg, r);
      form.querySelector('.form-title').textContent = `Bearbeiten: ${cfg.label}`;
      form.querySelector('.msg').innerHTML = '';
      form.scrollIntoView({ behavior: 'smooth' });
    } else if (btn.dataset.act === 'toggle') {
      const { error } = await supabase.from(key).update({ [cfg.moderate]: !r[cfg.moderate] }).eq('id', r.id);
      if (error) alert(error.message);
      laden();
    } else if (btn.dataset.act === 'del') {
      if (!confirm('Wirklich löschen?')) return;
      if (key === 'konzert_berichte') await deleteBerichtBilder(r.id);
      const { error } = await supabase.from(key).delete().eq('id', r.id);
      if (error) alert(error.message);
      if (key === 'releases') releaseOptions = null;
      laden();
    }
  });

  if (form) {
    form.addEventListener('reset', () => {
      editId = null;
      form.querySelector('.form-title').textContent = `Neu: ${cfg.label}`;
    });

    form.addEventListener('change', async e => {
      const inp = e.target.closest('[data-upload]');
      if (!inp?.files?.[0]) return;
      const msg = form.querySelector('.msg');
      msg.innerHTML = '<p class="meta">Bild wird hochgeladen …</p>';
      try {
        const pfad = await uploadImage('medien', inp.files[0], key);
        form.elements[inp.dataset.upload].value = supabase.storage.from('medien').getPublicUrl(pfad).data.publicUrl;
        msg.innerHTML = msgHtml('Bild hochgeladen – jetzt noch speichern.', 'ok');
      } catch (err) {
        msg.innerHTML = msgHtml(err.message, 'error');
      }
      inp.value = '';
    });

    form.addEventListener('submit', async e => {
      e.preventDefault();
      const msg = form.querySelector('.msg');
      const werte = sammeln(form, cfg);
      const { error } = editId
        ? await supabase.from(key).update(werte).eq('id', editId)
        : await supabase.from(key).insert(werte);
      if (error) { msg.innerHTML = msgHtml(error.message, 'error'); return; }
      const warEdit = !!editId;
      form.reset();
      msg.innerHTML = msgHtml(warEdit ? 'Änderungen gespeichert.' : 'Eintrag angelegt.', 'ok');
      if (key === 'releases') releaseOptions = null;
      laden();
    });
  }

  laden();
}

// ---------------------------------------------------------------------
const profile = await getProfile();
if (!profile?.is_admin) {
  // Wer kein Admin ist, wird ohne Hinweis zur Startseite geschickt
  location.replace('index.html');
} else {
  root.innerHTML = `<div class="tabs">${Object.entries(TABLES).map(([k, c]) => `<button class="tab" data-tab="${k}">${esc(c.label)}</button>`).join('')}</div>
    <div class="admin-body"></div>`;
  root.querySelector('.tabs').addEventListener('click', e => {
    const b = e.target.closest('[data-tab]');
    if (b) tabOeffnen(b.dataset.tab);
  });
  const start = new URLSearchParams(location.search).get('tab');
  tabOeffnen(start in TABLES ? start : 'news');
}
