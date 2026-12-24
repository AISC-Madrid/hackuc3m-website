-- The Exponential Association sale del pie y entra como empresa: confirmada y en la cinta, sin track.
-- No hace nada si alguien ya la ha dado de alta desde el panel.
INSERT INTO companies (name, url, isotipo, isologo, en_cinta, etapa)
SELECT 'The Exponential Association', 'https://www.goexponential.org', '/logos/empresas/exponential-isotipo.svg', '/logos/empresas/exponential-isologo.svg', 1, 'confirmada'
WHERE NOT EXISTS (SELECT 1 FROM companies WHERE name LIKE '%exponential%');
