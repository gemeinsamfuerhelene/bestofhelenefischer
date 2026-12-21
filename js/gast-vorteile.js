// „Gast oder Mitglied?“ – Vergleich für Besucher ohne Konto (Startseite + Anmeldeseite)
const PUNKTE = [
  ['📰', 'News', 'Leseproben', 'Alle News komplett – mit „Neu für dich“ und Archiv'],
  ['💬', 'Fan-Chat', null, 'Mitreden und dich mit anderen Fans austauschen'],
  ['🏆', 'Top-Listen', null, 'Deine Lieblingssongs je Album ranken und teilen'],
  ['🎤', 'Song Contest 2027', 'Ergebnisse ansehen', 'Punkte vergeben wie beim ESC – für dich und dein Bundesland'],
  ['📖', 'Sammelalbum & Fanpass', null, 'Dein eigenes Album zum Durchblättern – mit deinem Fanpass auf dem Einband'],
  ['🎁', 'Verlosungen & Geschenke', null, 'Mitmachen bei Verlosungen und Überraschungen nur für Mitglieder'],
  ['📬', 'Exklusive Mitgliederinfo', null, 'Neuigkeiten & Aktionen per E-Mail – freiwillig'],
];

export function gastVorteileHtml({ knopf = true, titel = 'Gast oder Mitglied?' } = {}) {
  return `<section class="gv" aria-labelledby="gv-titel">
    <p class="gv-oben">✦ Das erwartet dich ✦</p>
    <h2 id="gv-titel">${titel}</h2>
    <div class="gv-tabelle" role="table" aria-label="Vergleich Gast und Mitglied">
      <div class="gv-zeile gv-kopf" role="row"><span role="columnheader"></span><span role="columnheader">Gast</span><span role="columnheader" class="gv-m">Mitglied <span class="gv-gratis">kostenlos</span></span></div>
      ${PUNKTE.map(([icon, name, gast, mitglied]) => `<div class="gv-zeile" role="row">
        <span class="gv-name" role="rowheader"><span class="gv-icon" aria-hidden="true">${icon}</span>${name}</span>
        <span class="gv-gast" role="cell">${gast ? gast : '<span class="gv-nein" aria-label="nicht verfügbar">–</span>'}</span>
        <span class="gv-mitglied" role="cell"><span class="gv-ja" aria-hidden="true">✓</span>${mitglied}</span>
      </div>`).join('')}
    </div>
    <p class="gv-extra">… und Mitmach-Aktionen wie unser <strong>Fanwelt-Weihnachtsbaum</strong> 🎄 und die Konzerterlebnisse.</p>
    ${knopf ? `<div class="gv-los"><a class="btn" href="login.html#registrieren">Jetzt kostenlos Mitglied werden</a>
      <p class="gv-klein">Kostenlos · in 1 Minute · jederzeit löschbar</p></div>` : ''}
  </section>`;
}
