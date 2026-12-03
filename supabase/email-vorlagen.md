# Deutsche E-Mail-Vorlagen für Supabase

So trägst du sie ein: Supabase → **Authentication → Emails → Templates**.
Für jede Vorlage den **Betreff** (Subject) und den **Inhalt** (Message body, Feld „Source“) ersetzen und speichern.

Vorher `KONTAKT-E-MAIL` durch deine Kontaktadresse ersetzen (in allen vier Vorlagen).

> Hinweis: Supabase lässt die Vorlagen nur bearbeiten, wenn ein eigener E-Mail-Versand (Custom SMTP) eingerichtet ist – siehe README, Abschnitt „E-Mail-Versand“.


---

## Confirm signup

**Betreff:**
```
Bitte bestätige deine Anmeldung bei der Helene Fischer Fanwelt
```

**Inhalt:**
```html
<div style="margin:0;padding:32px 12px;background:#f6eeee;font-family:Arial,Helvetica,sans-serif;">
  <div style="max-width:520px;margin:0 auto;background:#ffffff;border-radius:12px;overflow:hidden;">
    <div style="background:#b5121b;padding:26px 30px;text-align:center;">
      <div style="color:#ffffff;font-size:15px;letter-spacing:5px;">HELENE FISCHER FANWELT</div>
    </div>
    <div style="padding:30px;color:#2b1a1b;font-size:16px;line-height:1.6;">
      <h1 style="margin:0 0 16px;font-size:22px;color:#b5121b;">Willkommen in der Fanwelt!</h1>
      <p>Hallo,</p><p>schön, dass du dabei sein möchtest! Bitte bestätige mit einem Klick, dass diese E-Mail-Adresse dir gehört. Danach kannst du dich sofort anmelden.</p>
      <p style="text-align:center;margin:28px 0;">
        <a href="{{ .ConfirmationURL }}" style="background:#b5121b;color:#ffffff;text-decoration:none;padding:13px 26px;border-radius:999px;font-weight:bold;display:inline-block;">E-Mail-Adresse bestätigen</a>
      </p>
      <p style="font-size:14px;color:#6b5556;">Du hast dich nicht bei der Helene Fischer Fanwelt registriert? Dann ignoriere diese E-Mail einfach – es wird kein Konto aktiviert.</p>
      <p style="font-size:14px;color:#6b5556;">Funktioniert der Button nicht? Kopiere diesen Link in deinen Browser:<br><span style="word-break:break-all;">{{ .ConfirmationURL }}</span></p>
    </div>
    <div style="padding:18px 30px;background:#faf5f5;color:#8a7475;font-size:12px;line-height:1.5;text-align:center;">
      Inoffizielle Fanseite – nicht verbunden mit Helene Fischer oder ihrem Management.<br>
      Fragen zu deinen Daten? Schreib uns an KONTAKT-E-MAIL
    </div>
  </div>
</div>
```


---

## Reset password

**Betreff:**
```
Neues Passwort für die Helene Fischer Fanwelt
```

**Inhalt:**
```html
<div style="margin:0;padding:32px 12px;background:#f6eeee;font-family:Arial,Helvetica,sans-serif;">
  <div style="max-width:520px;margin:0 auto;background:#ffffff;border-radius:12px;overflow:hidden;">
    <div style="background:#b5121b;padding:26px 30px;text-align:center;">
      <div style="color:#ffffff;font-size:15px;letter-spacing:5px;">HELENE FISCHER FANWELT</div>
    </div>
    <div style="padding:30px;color:#2b1a1b;font-size:16px;line-height:1.6;">
      <h1 style="margin:0 0 16px;font-size:22px;color:#b5121b;">Passwort zurücksetzen</h1>
      <p>Hallo,</p><p>du hast ein neues Passwort für dein Konto angefordert. Klicke auf den Button, um ein neues Passwort festzulegen. Der Link ist nur kurze Zeit gültig.</p>
      <p style="text-align:center;margin:28px 0;">
        <a href="{{ .ConfirmationURL }}" style="background:#b5121b;color:#ffffff;text-decoration:none;padding:13px 26px;border-radius:999px;font-weight:bold;display:inline-block;">Neues Passwort festlegen</a>
      </p>
      <p style="font-size:14px;color:#6b5556;">Du hast kein neues Passwort angefordert? Dann ignoriere diese E-Mail – dein bisheriges Passwort bleibt gültig.</p>
      <p style="font-size:14px;color:#6b5556;">Funktioniert der Button nicht? Kopiere diesen Link in deinen Browser:<br><span style="word-break:break-all;">{{ .ConfirmationURL }}</span></p>
    </div>
    <div style="padding:18px 30px;background:#faf5f5;color:#8a7475;font-size:12px;line-height:1.5;text-align:center;">
      Inoffizielle Fanseite – nicht verbunden mit Helene Fischer oder ihrem Management.<br>
      Fragen zu deinen Daten? Schreib uns an KONTAKT-E-MAIL
    </div>
  </div>
</div>
```


---

## Change email address

**Betreff:**
```
Bitte bestätige deine neue E-Mail-Adresse
```

**Inhalt:**
```html
<div style="margin:0;padding:32px 12px;background:#f6eeee;font-family:Arial,Helvetica,sans-serif;">
  <div style="max-width:520px;margin:0 auto;background:#ffffff;border-radius:12px;overflow:hidden;">
    <div style="background:#b5121b;padding:26px 30px;text-align:center;">
      <div style="color:#ffffff;font-size:15px;letter-spacing:5px;">HELENE FISCHER FANWELT</div>
    </div>
    <div style="padding:30px;color:#2b1a1b;font-size:16px;line-height:1.6;">
      <h1 style="margin:0 0 16px;font-size:22px;color:#b5121b;">Neue E-Mail-Adresse bestätigen</h1>
      <p>Hallo,</p><p>du möchtest die E-Mail-Adresse deines Kontos auf <strong>{{ .NewEmail }}</strong> ändern. Bitte bestätige die Änderung mit einem Klick.</p>
      <p style="text-align:center;margin:28px 0;">
        <a href="{{ .ConfirmationURL }}" style="background:#b5121b;color:#ffffff;text-decoration:none;padding:13px 26px;border-radius:999px;font-weight:bold;display:inline-block;">Änderung bestätigen</a>
      </p>
      <p style="font-size:14px;color:#6b5556;">Du hast diese Änderung nicht veranlasst? Dann ignoriere diese E-Mail und melde dich bitte bei uns.</p>
      <p style="font-size:14px;color:#6b5556;">Funktioniert der Button nicht? Kopiere diesen Link in deinen Browser:<br><span style="word-break:break-all;">{{ .ConfirmationURL }}</span></p>
    </div>
    <div style="padding:18px 30px;background:#faf5f5;color:#8a7475;font-size:12px;line-height:1.5;text-align:center;">
      Inoffizielle Fanseite – nicht verbunden mit Helene Fischer oder ihrem Management.<br>
      Fragen zu deinen Daten? Schreib uns an KONTAKT-E-MAIL
    </div>
  </div>
</div>
```


---

## Magic link

**Betreff:**
```
Dein Anmeldelink für die Helene Fischer Fanwelt
```

**Inhalt:**
```html
<div style="margin:0;padding:32px 12px;background:#f6eeee;font-family:Arial,Helvetica,sans-serif;">
  <div style="max-width:520px;margin:0 auto;background:#ffffff;border-radius:12px;overflow:hidden;">
    <div style="background:#b5121b;padding:26px 30px;text-align:center;">
      <div style="color:#ffffff;font-size:15px;letter-spacing:5px;">HELENE FISCHER FANWELT</div>
    </div>
    <div style="padding:30px;color:#2b1a1b;font-size:16px;line-height:1.6;">
      <h1 style="margin:0 0 16px;font-size:22px;color:#b5121b;">Dein Anmeldelink</h1>
      <p>Hallo,</p><p>mit einem Klick auf den Button wirst du direkt angemeldet.</p>
      <p style="text-align:center;margin:28px 0;">
        <a href="{{ .ConfirmationURL }}" style="background:#b5121b;color:#ffffff;text-decoration:none;padding:13px 26px;border-radius:999px;font-weight:bold;display:inline-block;">Jetzt anmelden</a>
      </p>
      <p style="font-size:14px;color:#6b5556;">Du hast keinen Anmeldelink angefordert? Dann ignoriere diese E-Mail.</p>
      <p style="font-size:14px;color:#6b5556;">Funktioniert der Button nicht? Kopiere diesen Link in deinen Browser:<br><span style="word-break:break-all;">{{ .ConfirmationURL }}</span></p>
    </div>
    <div style="padding:18px 30px;background:#faf5f5;color:#8a7475;font-size:12px;line-height:1.5;text-align:center;">
      Inoffizielle Fanseite – nicht verbunden mit Helene Fischer oder ihrem Management.<br>
      Fragen zu deinen Daten? Schreib uns an KONTAKT-E-MAIL
    </div>
  </div>
</div>
```
