-- Plus Partners entra como empresa colaboradora: confirmada y en la cinta, sin track.
-- No hace nada si alguien ya la ha dado de alta desde el panel.
INSERT INTO companies (name, url, isotipo, isologo, en_cinta, etapa)
SELECT 'Plus Partners', 'https://www.pluspartners.vc', '/logos/empresas/plus-partners-isotipo.svg', '/logos/empresas/plus-partners-isologo.svg', 1, 'confirmada'
WHERE NOT EXISTS (SELECT 1 FROM companies WHERE name = 'Plus Partners' COLLATE NOCASE);
