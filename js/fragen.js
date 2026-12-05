/**
 * „Hinter den Zeilen“ – die Fragen an die Autorinnen und Autoren.
 * Werden vom Online-Fragebogen und von der Admin-Ansicht gemeinsam benutzt.
 * (Das PDF enthält dieselben Fragen.)
 */
export const ABSCHNITTE = [
  {
    titel: 'Über dich',
    fragen: [
      { id: 'name', frage: 'Dein Name', hinweis: 'So, wie er auf der Seite stehen soll – gern auch dein Künstlername.', art: 'zeile', pflicht: true, max: 120 },
      { id: 'rolle', frage: 'Was machst du?', hinweis: 'z. B. Songwriterin, Texter, Komponistin, Produzent', art: 'zeile', max: 120 },
      { id: 'werdegang', frage: 'Wie bist du zum Songschreiben gekommen?', art: 'text' },
    ],
  },
  {
    titel: 'Dein Song für Helene',
    fragen: [
      { id: 'songs', frage: 'An welchem Song (oder welchen Songs) von Helene Fischer hast du mitgeschrieben?', art: 'zeile', pflicht: true, max: 300 },
      { id: 'entstehung', frage: 'Wie ist der Song entstanden?', hinweis: 'Was war zuerst da – eine Zeile, eine Melodie, ein Gefühl? Wo und mit wem habt ihr geschrieben?', art: 'text' },
      { id: 'bedeutung', frage: 'Was wolltest du mit dem Song erzählen?', hinweis: 'Was steht für dich zwischen den Zeilen?', art: 'text' },
      { id: 'lieblingszeile', frage: 'Deine Lieblingszeile aus dem Song – und warum?', art: 'text' },
      { id: 'erstes_hoeren', frage: 'Wie war es, Helenes Version zum ersten Mal zu hören?', art: 'text' },
      { id: 'anekdote', frage: 'Gibt es eine kleine Geschichte aus dem Schreibprozess oder dem Studio?', art: 'text' },
    ],
  },
  {
    titel: 'Für die Fans',
    fragen: [
      { id: 'gefuehl', frage: 'Was wünschst du dir, dass die Fans beim Hören fühlen?', art: 'text' },
      { id: 'gruss', frage: 'Ein Satz an alle Helene-Fans', art: 'text', klein: true },
      { id: 'aktuell', frage: 'Woran arbeitest du gerade? Wo kann man mehr von dir hören?', art: 'text', klein: true },
      { id: 'links', frage: 'Wo findet man dich?', hinweis: 'Instagram, Website, Spotify … (nur, wenn wir es verlinken dürfen)', art: 'zeile', max: 400 },
    ],
  },
];

export const ALLE_FRAGEN = ABSCHNITTE.flatMap(a => a.fragen);
export const TEXT_MAX = 3000;

export const EINVERSTAENDNIS = [
  { id: 'ok_veroeffentlichen', pflicht: true,
    text: 'Ich bin einverstanden, dass meine Antworten und mein Name in der Rubrik „Hinter den Zeilen“ auf helene-fanwelt.de veröffentlicht werden. Die Redaktion darf sie kürzen und Rechtschreibung korrigieren, ohne den Sinn zu verändern.' },
  { id: 'ok_links', pflicht: false,
    text: 'Meine angegebenen Links (Instagram, Website …) dürfen verlinkt werden.' },
  { id: 'ok_foto', pflicht: false,
    text: 'Ich schicke ein Foto von mir per E-Mail an helene-fanwelt@web.de. Ich habe die Rechte daran und es darf mit dem Bildnachweis unten veröffentlicht werden.' },
];
export const BILDNACHWEIS = { id: 'bildnachweis', frage: 'Bildnachweis für dein Foto', hinweis: 'z. B. „Foto: © Max Mustermann“', art: 'zeile', max: 160 };

export const HINWEIS_VERTRAULICH = 'Bitte erzähl nur, was du auch öffentlich erzählen darfst – z. B. keine Details, die unter eine Verschwiegenheitsvereinbarung fallen.';
