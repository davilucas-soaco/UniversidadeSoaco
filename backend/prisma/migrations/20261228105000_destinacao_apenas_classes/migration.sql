-- A destinação de conteúdo passa a ser só por colaborador ou classe.
DELETE FROM "atribuicao" WHERE "alvo" = 'setor';
DELETE FROM "trilha_alvo" WHERE "alvo" = 'setor';
