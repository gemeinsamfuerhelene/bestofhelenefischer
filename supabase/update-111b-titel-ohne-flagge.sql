-- UPDATE 111b: Flaggen-Emojis zeigt Windows nur als Buchstaben („CH“) – Titel ohne Flagge
update public.news set titel = '„WIR“ in der zweiten Woche: Platz 7 in der Schweiz'
 where titel = '„WIR“ in der zweiten Woche: Platz 7 in der Schweiz 🇨🇭';
select titel from public.news where titel like '„WIR“ in der zweiten Woche%';
