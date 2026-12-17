/**
 * 🎁 Verlosung für Mitglieder (update-95)
 * 1 Los fürs Mitmachen + 1 Bonus-Los für eine Weihnachtskugel am Baum.
 */
import { supabase, initLayout, esc, msgHtml, CONTACT_EMAIL } from '../app.js';

const root = document.getElementById('verlosung');
const { user } = await initLayout();
const mail = CONTACT_EMAIL || 'helene-fanwelt@web.de';
const datum = d => new Date(d).toLocaleString('de-DE', { timeZone: 'Europe/Berlin', day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' }) + ' Uhr';
const tag = d => new Date(d).toLocaleDateString('de-DE', { timeZone: 'Europe/Berlin', day: 'numeric', month: 'long', year: 'numeric' });

async function laden() {
  const { data: v, error } = await supabase.rpc('verlosung_aktuell');
  if (error || !v) {
    root.innerHTML = `<section class="vl-kopf"><p class="eyebrow">🎁 Verlosung</p><h1>Gerade läuft keine Verlosung</h1>
      <p>Schau bald wieder vorbei – oder folge uns auf Instagram, dann verpasst du nichts!</p></section>`;
    return;
  }
  const jetzt = Date.now(), start = new Date(v.start_am).getTime(), ende = new Date(v.ende_am).getTime();
  const phase = v.gezogen ? 'gezogen' : jetzt < start ? 'bald' : jetzt < ende ? 'laeuft' : 'ziehung';
  const lose = Number(v.lose || 0);

  let aktion = '';
  if (phase === 'bald') aktion = `<div class="vl-box"><p class="vl-gross">Los geht's am ${tag(v.start_am)} 🕯️</p>${countdown(start, 'Start in')}</div>`;
  else if (phase === 'laeuft' && !user) aktion = `<div class="vl-box">
      <p class="vl-gross">Exklusiv für Mitglieder 🔒</p>
      <p>Die Teilnahme ist nur für Mitglieder der Fanwelt – die Anmeldung ist kostenlos und dauert eine Minute.</p>
      <div class="actions"><a class="btn" href="login.html#registrieren">Kostenlos registrieren</a><a class="btn btn-ghost" href="login.html">Anmelden</a></div></div>`;
  else if (phase === 'laeuft' && v.ausgeschlossen) aktion = `<div class="vl-box"><p class="vl-gross">Du gehörst zum Team 🙂</p><p>Das Team ist von der Verlosung ausgeschlossen. Die Ziehung findest du im Adminbereich unter „🎁 Verlosung“.</p></div>`;
  else if (phase === 'laeuft' && !v.dabei) aktion = `<div class="vl-box">
      <p class="vl-gross">Mach mit – es dauert nur einen Klick! 🎟️</p>
      <label class="fb-check"><input type="checkbox" id="vl-ok"><span>Ich habe die <a href="#bedingungen">Teilnahmebedingungen</a> gelesen und bin einverstanden.</span></label>
      <div class="actions"><button type="button" class="btn" id="vl-mit" disabled>🎁 Jetzt mitmachen</button></div>
      ${countdown(ende, 'Teilnahmeschluss in')}</div>`;
  else if (phase === 'laeuft') aktion = `<div class="vl-box vl-dabei">
      <p class="vl-gross">Du bist dabei! 🎉</p>
      <p class="vl-lose" aria-label="Du hast ${lose} ${lose === 1 ? 'Los' : 'Lose'}">${'<span class="vl-los">🎟️</span>'.repeat(lose)} <strong>${lose} ${lose === 1 ? 'Los' : 'Lose'}</strong></p>
      ${v.kugel_jahr && !v.kugel ? `<p class="vl-bonus">✨ <strong>Hol dir ein Bonus-Los:</strong> Gestalte deine Weihnachtskugel für unseren Baum – dann hast du doppelte Gewinnchance! <a class="btn btn-small" href="weihnachten.html">🎄 Zur Weihnachtskugel</a></p>`
        : v.kugel ? '<p class="meta">Dein Bonus-Los für deine Weihnachtskugel ist schon drin. 🎄</p>' : ''}
      ${countdown(ende, 'Teilnahmeschluss in')}
      <p class="meta"><button type="button" class="vl-zurueck" id="vl-raus">Teilnahme zurückziehen</button></p></div>`;
  else if (phase === 'ziehung') aktion = `<div class="vl-box"><p class="vl-gross">Die Teilnahme ist beendet ⏳</p>
      <p>Danke an alle ${v.teilnehmer} Teilnehmerinnen und Teilnehmer! Die Ziehung folgt in Kürze – wir verkünden den Gewinner hier und auf Instagram.</p>
      ${v.dabei ? `<p class="meta">Du bist mit ${lose} ${lose === 1 ? 'Los' : 'Losen'} im Topf. Daumen drücken! 🤞</p>` : ''}</div>`;
  else aktion = `<div class="vl-box vl-gewinner">
      <p class="vl-klein">🎉 Die Gewinnerin / der Gewinner</p><p class="vl-name">${esc(v.gewinner_name || 'wurde gezogen')}</p>
      ${v.gewonnen ? `<p class="vl-gross">Herzlichen Glückwunsch – das bist du! 🥳</p><p>Wir haben dir eine E-Mail geschickt. Bitte antworte innerhalb von 14 Tagen mit deiner Versandadresse.</p>`
        : '<p>Herzlichen Glückwunsch! Allen anderen: Danke fürs Mitmachen – die nächste Verlosung kommt bestimmt. 🤍</p>'}</div>`;

  root.innerHTML = `
    <section class="vl-kopf">
      <figure class="vl-bild"><img src="${esc(v.bild_url || 'img/news-single-was-hast-du.jpg')}" alt="${esc(v.preis)}"></figure>
      <div>
        <p class="eyebrow">🎁 ${esc(v.titel)} · exklusiv für Mitglieder</p>
        <h1>Gewinne die ${esc(v.preis)}</h1>
        ${v.beschreibung ? `<p class="vl-lead">${esc(v.beschreibung)}</p>` : ''}
        <ul class="vl-fakten">
          <li>📅 <strong>Teilnahme:</strong> ${tag(v.start_am)} bis ${datum(v.ende_am)}</li>
          <li>🎟️ <strong>1 Los</strong> fürs Mitmachen${v.kugel_jahr ? ' + <strong>1 Bonus-Los</strong>, wenn deine Weihnachtskugel am Baum hängt' : ''}</li>
          <li>🍀 <strong>Ziehung:</strong> nach Teilnahmeschluss, zufällig und fair</li>
          ${v.teilnehmer ? `<li>💛 <strong>${v.teilnehmer}</strong> ${v.teilnehmer === 1 ? 'Mitglied ist' : 'Mitglieder sind'} schon dabei</li>` : ''}
        </ul>
      </div>
    </section>
    <div class="msg" aria-live="polite"></div>
    ${aktion}
    <details class="card vl-bedingungen" id="bedingungen">
      <summary>📜 Teilnahmebedingungen</summary>
      <ol>
        <li><strong>Veranstalter</strong> ist die Helene Fischer Fanwelt (helene-fanwelt.de), eine inoffizielle Fanseite – vertreten durch Mike Westphal (siehe Impressum). Die Verlosung steht in keiner Verbindung zu Helene Fischer, ihrem Management oder ihrer Plattenfirma. Den Preis hat die Fanwelt selbst gekauft.</li>
        <li><strong>Preis:</strong> 1× ${esc(v.preis)}. Eine Barauszahlung oder ein Umtausch ist nicht möglich.</li>
        <li><strong>Teilnahme:</strong> Teilnehmen können alle registrierten Mitglieder der Fanwelt ab 16 Jahren (Jüngere mit Einverständnis der Eltern). Die Teilnahme ist kostenlos und ohne Kauf möglich. Teilnahmeschluss: ${datum(v.ende_am)}. Das Team der Fanwelt ist ausgeschlossen.</li>
        <li><strong>Lose:</strong> Jedes teilnehmende Mitglied erhält 1 Los.${v.kugel_jahr ? ` Wer zum Zeitpunkt der Ziehung eine Weihnachtskugel ${v.kugel_jahr} an unserem Baum hängen hat, erhält 1 Bonus-Los.` : ''} Pro Person ist nur ein Konto erlaubt – Mehrfachkonten führen zum Ausschluss.</li>
        <li><strong>Ziehung:</strong> Der Gewinner wird nach Teilnahmeschluss per Zufallsgenerator unter allen Losen gezogen; die Ziehung wird protokolliert. Der Benutzername des Gewinners wird auf dieser Seite, in den News und auf Instagram bekannt gegeben.</li>
        <li><strong>Benachrichtigung & Versand:</strong> Wir benachrichtigen den Gewinner per E-Mail an die Adresse seines Fanwelt-Kontos. Meldet er sich nicht innerhalb von 14 Tagen mit einer Versandadresse, ziehen wir neu. Der Versand erfolgt kostenlos innerhalb Deutschlands, Österreichs und der Schweiz.</li>
        <li><strong>Datenschutz:</strong> Für die Verlosung speichern wir, dass du teilnimmst. Die Versandadresse des Gewinners nutzen wir ausschließlich für den Versand und löschen sie danach. Mehr in unserer <a href="datenschutz.html">Datenschutzerklärung</a>.</li>
        <li><strong>Instagram:</strong> Diese Verlosung steht in keiner Verbindung zu Instagram/Meta und wird von Instagram weder gesponsert noch unterstützt.</li>
        <li>Du kannst deine Teilnahme bis zum Teilnahmeschluss jederzeit zurückziehen. Wir behalten uns vor, die Verlosung bei technischen Problemen oder Missbrauch zu beenden. Fragen? <a href="mailto:${esc(mail)}">${esc(mail)}</a></li>
      </ol>
    </details>`;

  root.querySelectorAll('[data-countdown]').forEach(starteCountdown);
  const ok = document.getElementById('vl-ok'), mit = document.getElementById('vl-mit');
  ok?.addEventListener('change', () => { mit.disabled = !ok.checked; });
  mit?.addEventListener('click', () => aendern(v.id, true));
  document.getElementById('vl-raus')?.addEventListener('click', () => { if (confirm('Möchtest du deine Teilnahme wirklich zurückziehen?')) aendern(v.id, false); });
}

async function aendern(id, dabei) {
  const { error } = await supabase.rpc('verlosung_mitmachen', { p_verlosung: id, p_dabei: dabei });
  if (error) { root.querySelector('.msg').innerHTML = msgHtml(error.message || 'Das hat leider nicht geklappt.', 'error'); return; }
  await laden();
  if (dabei) { root.querySelector('.vl-dabei')?.classList.add('vl-neu'); window.dispatchEvent(new Event('fanwelt:aktion')); }
}

function countdown(ziel, text) {
  return `<p class="vl-cd" data-countdown="${ziel}"><span class="meta">${text}</span> <strong>–</strong></p>`;
}
function starteCountdown(el) {
  const ziel = Number(el.dataset.countdown), feld = el.querySelector('strong');
  const tick = () => {
    let r = Math.max(0, ziel - Date.now());
    if (r === 0) { clearInterval(iv); setTimeout(laden, 1500); }
    const d = Math.floor(r / 864e5); r -= d * 864e5; const h = Math.floor(r / 36e5); r -= h * 36e5; const m = Math.floor(r / 6e4); const s = Math.floor((r - m * 6e4) / 1e3);
    feld.textContent = `${d ? d + (d === 1 ? ' Tag ' : ' Tage ') : ''}${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };
  const iv = setInterval(tick, 1000); tick();
}

await laden();
