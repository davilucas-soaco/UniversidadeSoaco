import type { NextFunction, Request, Response } from 'express'
import { prisma } from '../config/prisma.js'
import { TERMOS_VERSAO } from '../config/termos.js'

/** Bloqueia a API enquanto o colaborador não aceitar a versão vigente dos termos. Use após requireAuth. */
export async function requireTerms(req: Request, res: Response, next: NextFunction): Promise<void> {
  const usuario = await prisma.usuario.findUnique({
    where: { id: req.user!.sub },
    select: { termosVersao: true, ativo: true },
  })

  if (!usuario?.ativo) {
    res.status(401).json({ error: 'Usuário inativo ou removido.' })
    return
  }

  if (usuario.termosVersao !== TERMOS_VERSAO) {
    res.status(403).json({ error: 'Aceite os termos de uso e a política de privacidade para continuar.' })
    return
  }

  next()
}
