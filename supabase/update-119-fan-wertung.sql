-- =====================================================================
--  UPDATE 119: „Televoting“ heißt jetzt „Fan-Wertung“ 💛
--  (damit niemand an Anrufe oder Kosten denkt) – passt die schon
--  veröffentlichte Song-Contest-News an. Mehrfach ausführbar.
-- =====================================================================
update public.news set inhalt = replace(inhalt, 'dazu kommt das Televoting aus allen Stimmen', 'dazu kommt die Fan-Wertung aus allen Stimmen')
 where inhalt like '%Televoting%';
select count(*) as news_mit_televoting from public.news where inhalt ilike '%televoting%';
