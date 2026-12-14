// 💌 Freunde einladen – persönlicher Link, Fortschritt der Eingeladenen und die Kartenreihe „Gemeinsam WIR“.
// Ob eine Einladung zählt, entscheidet allein die Datenbank (meine_einladungen / einladung_tick).
import { supabase, initLayout, esc, msgHtml } from '../app.js';
import { karteHtml } from '../sammelkarte.js';

const root = document.getElementById('einladen');
const { user } = await initLayout({ requireLogin: true });

await supabase.rpc('einladung_tick').then(() => {}, () => {});
const [{ data: d, error }, karten, meine] = await Promise.all([
  supabase.rpc('meine_einladungen'),
  supabase.from('sammelkarten').select('id,code,titel,untertitel,seltenheit,punkte,bild_url,bedingung,bedingung_wert,reihenfolge')
    .like('code', 'einlad%').eq('aktiv', true).order('reihenfolge').then(r => r.data || [], () => []),
  supabase.from('sammel_freischaltungen').select('karte_id').eq('user_id', user.id).then(r => new Set((r.data || []).map(x => x.karte_id)), () => new Set()),
]);

if (error || !d) {
  root.innerHTML = `<h1>Freunde einladen</h1>${msgHtml('Dein Einladungsbereich konnte nicht geladen werden – bitte versuche es gleich noch einmal.', 'info')}`;
  throw error || new Error('keine Daten');
}

const link = new URL(`login.html?einladung=${encodeURIComponent(d.code)}#registrieren`, location.href).href;
const TEXT = `Hey, ich bin in der Helene Fischer Fanwelt – einer liebevollen Fanseite mit News, Fan-Chat, Sammelalbum & mehr 💛 Komm dazu, die Anmeldung ist kostenlos: ${link}`;
const bestaetigt = Number(d.bestaetigt || 0);
const reihe = karten.filter(k => k.bedingung === 'eingeladen');
const naechste = reihe.find(k => bestaetigt < k.bedingung_wert);
const willkommen = karten.find(k => k.bedingung === 'eingeladen_worden');

const STATUS = {
  wartet:     ['⏳', 'Wird gerade aktiv', 'vt-wartet'],
  pruefung:   ['🔍', 'Wird von uns geprüft', 'ei-pruefung'],
  bestaetigt: ['✅', 'Zählt!', 'ei-ok'],
  abgelehnt:  ['✗', 'Zählt leider nicht', 'ei-nein'],
};

function checkliste(f) {
  if (!f) return '';
  const punkt = (ok, t) => `<li class="${ok ? 'ok' : ''}"><span aria-hidden="true">${ok ? '✓' : '○'}</span> ${esc(t)}</li>`;
  return `<ul class="ei-check">
    ${punkt(f.email, 'E-Mail-Adresse bestätigt')}
    ${punkt(f.tage >= 3, `Seit 3 Tagen dabei (${f.tage}/3)`)}
    ${punkt(f.besuchstage >= 3, `An 3 verschiedenen Tagen in der Fanwelt (${f.besuchstage}/3)`)}
    ${punkt(f.erledigt >= 3, `3 von 6 Aktivitäten erledigt (${f.erledigt}/3)`)}
  </ul>
  <ul class="ei-aktiv">${(f.aktivitaeten || []).map(a => `<li class="${a.ok ? 'ok' : ''}"><span aria-hidden="true">${a.ok ? '✓' : '○'}</span> ${esc(a.text)}</li>`).join('')}</ul>`;
}

const ich = d.ich;
root.innerHTML = `
  <section class="ei-kopf">
    <p class="eyebrow">💌 Gemeinsam WIR</p>
    <h1>Freunde einladen</h1>
    <p class="ei-lead">Du kennst jemanden, der Helene genauso liebt wie du? Hol deine Freunde in die Fanwelt – für jeden Fan, der wirklich dabei ist, bekommst du Karten aus der neuen Reihe <strong>„Gemeinsam WIR“</strong> mit richtig vielen Punkten.</p>
  </section>

  ${ich && ich.status === 'wartet' ? `<section class="card ei-ich">
    <h2>💛 Du wurdest von ${esc(ich.von || 'einem Fan')} eingeladen!</h2>
    <p>Sobald du richtig angekommen bist, zählt die Einladung – und ihr bekommt <strong>beide</strong> eine Sammelkarte. Das fehlt noch:</p>
    ${checkliste(ich.fortschritt)}
  </section>` : ''}

  <section class="card ei-link">
    <h2>Dein persönlicher Einladungslink</h2>
    <div class="ei-feld"><input type="text" readonly value="${esc(link)}" aria-label="Dein Einladungslink" id="ei-link"><button type="button" class="btn" id="ei-kopieren">Link kopieren</button></div>
    <div class="actions">
      ${navigator.share ? '<button type="button" class="btn btn-ghost" id="ei-teilen">📤 Teilen</button>' : ''}
      <a class="btn btn-ghost" href="https://wa.me/?text=${encodeURIComponent(TEXT)}" target="_blank" rel="noopener">💬 Per WhatsApp</a>
      <button type="button" class="btn btn-ghost" id="ei-text">✉️ Text mit Link kopieren</button>
    </div>
    <p class="meta">Dein Code: <strong>${esc(d.code)}</strong> – den können Freunde auch bei der Registrierung eintragen.</p>
  </section>

  <section class="ei-stand">
    <div class="ei-zahl"><strong>${bestaetigt}</strong><span>${bestaetigt === 1 ? 'Fan' : 'Fans'} in die Fanwelt geholt</span></div>
    ${naechste ? `<div class="ei-ziel"><p>Nächste Karte: <strong>„${esc(naechste.titel)}“</strong> bei ${naechste.bedingung_wert} ${naechste.bedingung_wert === 1 ? 'Fan' : 'Fans'} · <strong>${naechste.punkte} Punkte</strong></p>
      <div class="gr-balken" role="progressbar" aria-valuemin="0" aria-valuemax="${naechste.bedingung_wert}" aria-valuenow="${bestaetigt}"><span style="width:${Math.min(100, bestaetigt / naechste.bedingung_wert * 100)}%"></span></div></div>`
      : '<div class="ei-ziel"><p>👑 Du hast die komplette Reihe – du bist das Herz der Fanwelt!</p></div>'}
  </section>

  <section>
    <h2>Die Kartenreihe „Gemeinsam WIR“</h2>
    <div class="ei-karten">${[...reihe, ...(willkommen ? [willkommen] : [])].map(k => `<figure class="ei-karte">
      ${karteHtml({ ...k, farbe: '#b5652a' }, { gesperrt: !meine.has(k.id) })}
      <figcaption>${k.bedingung === 'eingeladen_worden' ? 'Für deine Freunde' : `${k.bedingung_wert} ${k.bedingung_wert === 1 ? 'Fan' : 'Fans'}`} · ${k.punkte} Punkte</figcaption></figure>`).join('')}</div>
  </section>

  <section class="card ei-regeln">
    <h2>So funktioniert's</h2>
    <ol>
      <li><strong>Link teilen:</strong> Schick deinen Link an Freunde, Familie oder Fans, die du kennst.</li>
      <li><strong>Registrieren:</strong> Deine Freunde melden sich über den Link an (oder tragen deinen Code ein).</li>
      <li><strong>Ankommen:</strong> Die Einladung zählt, sobald die neue Person wirklich dabei ist: E-Mail bestätigt, seit 3 Tagen Mitglied, an 3 verschiedenen Tagen da und 3 von 6 Aktivitäten erledigt (Fanpass, Top-Liste, 3 News lesen, 3 Chat-Nachrichten, Profil ausfüllen, Lieblingssongs wählen).</li>
      <li><strong>Karten sammeln:</strong> Du bekommst die Karten der Reihe – und dein Freund die Karte „Willkommen im WIR“.</li>
    </ol>
    <p class="ei-fair">🤝 <strong>Fair Play:</strong> Mehrere Konten für sich selbst anzulegen ist nicht erlaubt. Einladungen von derselben Internetverbindung schauen wir uns deshalb vorher an – wohnt ihr zusammen, ist das natürlich kein Problem, dann geben wir sie frei. Dabei speichern wir keine IP-Adressen, nur einen verschlüsselten Fingerabdruck, der nach 90 Tagen gelöscht wird.</p>
  </section>

  <section>
    <h2>Deine Eingeladenen</h2>
    ${(d.liste || []).length ? `<ul class="ei-liste">${d.liste.map(e => {
      const [icon, text, kl] = STATUS[e.status] || STATUS.wartet;
      const f = e.fortschritt;
      const fehlt = e.status === 'wartet' && f ? [
        !f.email && 'E-Mail bestätigen', f.tage < 3 && `${3 - f.tage} ${3 - f.tage === 1 ? 'Tag' : 'Tage'} warten`,
        f.besuchstage < 3 && `noch ${3 - f.besuchstage}× vorbeischauen`, f.erledigt < 3 && `noch ${3 - f.erledigt} ${3 - f.erledigt === 1 ? 'Aktivität' : 'Aktivitäten'}`,
      ].filter(Boolean) : [];
      return `<li><span class="ei-name">${esc(e.name)}${e.nummer ? ` <span class="meta">#${String(e.nummer).padStart(4, '0')}</span>` : ''}</span>
        <span class="ei-status ${kl}">${icon} ${text}</span>
        ${fehlt.length ? `<span class="meta ei-fehlt">Fehlt noch: ${esc(fehlt.join(' · '))}</span>` : ''}</li>`;
    }).join('')}</ul>` : '<p class="meta">Noch niemand – teile deinen Link und hol den ersten Fan ins WIR! 💛</p>'}
  </section>`;

const kopieren = async (txt, knopf, fertig) => {
  const alt = knopf.textContent;
  try { await navigator.clipboard.writeText(txt); knopf.textContent = fertig; }
  catch { document.getElementById('ei-link').select(); knopf.textContent = 'Bitte mit Strg+C kopieren'; }
  setTimeout(() => { knopf.textContent = alt; }, 2500);
};
document.getElementById('ei-kopieren').addEventListener('click', e => kopieren(link, e.currentTarget, '✓ Kopiert!'));
document.getElementById('ei-text').addEventListener('click', e => kopieren(TEXT, e.currentTarget, '✓ Text kopiert!'));
document.getElementById('ei-teilen')?.addEventListener('click', () => navigator.share({ title: 'Helene Fischer Fanwelt', text: TEXT }).catch(() => {}));
document.getElementById('ei-link').addEventListener('focus', e => e.target.select());
