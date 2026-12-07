// =====================================================================
//  HIER deine Supabase-Daten eintragen
//  (Supabase → Project Settings → API → "Project URL" und "anon public")
//  Der anon-Key darf öffentlich sein – die Sicherheit regelt die Datenbank.
//  NIEMALS den "service_role"-Key hier eintragen!
// =====================================================================
export const SUPABASE_URL = 'https://uinujmnwlvxhxhhnowep.supabase.co';
export const SUPABASE_ANON_KEY = 'sb_publishable_X-8x_B0Yra5wrN96-B_HJQ_UhBLz0jq';

// Cloudflare Turnstile (Schutz vor Bots bei Anmeldung & Registrierung)
// Hier den „Site Key“ (Websiteschlüssel) eintragen – der darf öffentlich sein.
// Den „Secret Key“ NUR in Supabase eintragen, niemals hier!
// Leer lassen = kein Captcha.
export const TURNSTILE_SITE_KEY = '0x4AAAAAAGkU3hbqXMqy9zVX';

// Instagram-Kanal der Fanwelt (für Fanpass & Teilen)
export const FANWELT_INSTAGRAM = '@helene_fischer_fanwelt';

export const SITE_NAME = 'Helene Fischer Fanwelt';

// Kontaktadresse für Fragen zu Daten & Datenschutz (erscheint im Footer,
// bei der Anmeldung und in der Datenschutzerklärung). Bitte anpassen!
export const CONTACT_EMAIL = 'helene-fanwelt@web.de';

// =====================================================================
//  INTRO / COUNTDOWN auf der Startseite
//  Zeiten immer mit +01:00 (deutsche Winterzeit) bzw. +02:00 (Sommerzeit).
//  Zum Abschalten: aktiv: false
// =====================================================================
export const INTRO = {
  aktiv: true,
  countdownBis: '2026-12-04T00:00:00+01:00',   // Freitag, 00:00 Uhr
  sichtbarBis:  '2026-12-05T00:00:00+01:00',   // Freitag ganztägig, danach aus
  vorher:  { oben: 'Das neue Album', titel: 'Wir', unten: 'erscheint am Freitag, 4. Dezember 2026' },
  nachher: { oben: 'Es ist da!', titel: 'Wir', unten: 'Das neue Album von Helene Fischer – ab heute erhältlich' },
  bild: 'img/intro-cover.webp.webp',           // Bilddatei im Ordner img
  bildnachweis: 'Foto: © Armin Morbach',
};

// =====================================================================
//  OFFIZIELLE LINKS (Streaming, Shop, Social Media)
//  Quelle: www.helene-fischer.de – bei Bedarf hier anpassen.
//  Tipp: Sobald es direkte Album-Links zu "WIR" gibt, einfach die URL ersetzen.
// =====================================================================
export const LINKS = {
  streaming: [
    { name: 'Spotify',     url: 'https://open.spotify.com/artist/7MzHPIXAqIOCnvK0sVY72W' },
    { name: 'Apple Music', url: 'https://music.apple.com/de/artist/helene-fischer/120785706' },
  ],
  shop: { name: 'Offizieller Shop', url: 'https://shop.helene-fischer.de' },
  social: [
    { name: 'Instagram',           url: 'https://www.instagram.com/helenefischer' },
    { name: 'Facebook',            url: 'https://facebook.com/116979245036021' },
    { name: 'YouTube',             url: 'https://www.youtube.com/channel/UCn3yU2bHX_8HMCfXOBTkXCg' },
    { name: 'TikTok',              url: 'https://www.tiktok.com/@helenefischer' },
    { name: 'Offizielle Webseite', url: 'https://www.helene-fischer.de' },
  ],
};
