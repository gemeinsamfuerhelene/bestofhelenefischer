-- =====================================================================
--  UPDATE 77: Mikes Weihnachtsbrief 2026
--  Anrede („Liebe(r) [Name],“) und Unterschrift („Von Herzen alles Liebe,
--  Mike – Kogario“) setzt die Seite automatisch dazu.
--  Später ändern: Text zwischen den $brief$-Zeichen anpassen und erneut ausführen.
-- =====================================================================
update public.weihnachten set brief = $brief$ich wünsche Dir und Deinen Liebsten ein wunderschönes, besinnliches Weihnachtsfest voller Liebe, Wärme und unvergesslicher Momente.

Die Weihnachtszeit ist auch die Zeit der Dankbarkeit. Deshalb möchte ich die Gelegenheit nutzen, Dir von Herzen dafür zu danken, dass Du ein Teil unserer Helene Fischer Fanwelt geworden bist. Denn es sind Menschen wie Du, die diese Fanwelt mit Leben füllen und zu etwas ganz Besonderem machen.

Was uns verbindet, ist die Liebe zur Musik, die Begeisterung für Helene Fischer und das wunderschöne Gefühl von Gemeinschaft.

Als kleines Zeichen meiner Wertschätzung und als Dankeschön für Deine Mitgliedschaft möchte ich Dir mit einem kleinen Weihnachtsgeschenk eine Freude bereiten. Ich hoffe sehr, dass es Dir gefällt und Dir ein Lächeln ins Gesicht zaubert.

Ich freue mich wahnsinnig auf ein gemeinsames Jahr 2027 mit vielen kreativen Ideen, spannenden Fanaktionen und besonderen Momenten, die wir miteinander teilen dürfen.
Genieße die Feiertage im Kreise Deiner Liebsten, komm gut ins neue Jahr und vor allem: Bleib gesund!

Schön, dass Du ein Teil unseres WIR bist!

Frohe Weihnachten und einen guten Rutsch ins Jahr 2027! 🎄$brief$
 where jahr = 2026;

select jahr, left(brief, 60) || ' …' as brief_anfang from public.weihnachten where jahr = 2026;
