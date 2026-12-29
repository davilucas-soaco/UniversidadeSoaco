-- Aceite obrigatório dos termos de uso e da política de privacidade.
ALTER TABLE "usuario" ADD COLUMN "termos_versao" TEXT;
ALTER TABLE "usuario" ADD COLUMN "termos_aceitos_em" DATETIME;
