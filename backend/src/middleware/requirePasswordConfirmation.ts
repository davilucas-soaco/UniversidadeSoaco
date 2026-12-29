import { randomBytes } from 'node:crypto'
import bcrypt from 'bcryptjs'
import type { NextFunction, Request, Response } from 'express'
import rateLimit from 'express-rate-limit'
import { z } from 'zod'
import { prisma } from '../config/prisma.js'
import { asyncHandler } from '../utils/asyncHandler.js'

export const CONFIRMATION_HEADER = 'x-confirmacao-senha'

/** Exclusão imediata: a autorização vale uma vez e por pouco tempo. */
const IMMEDIATE_TTL_MS = 2 * 60 * 1000
/** Etapas só saem ao salvar o curso, então a autorização acompanha a edição. */
const COURSE_EDIT_TTL_MS = 2 * 60 * 60 * 1000

type Grant = { userId: string; courseId: string | null; expiresAt: number }
const grants = new Map<string, Grant>()

const confirmSchema = z.object({
  password: z.string().min(1).max(200),
  courseId: z.string().min(1).max(80).optional(),
})

function purgeExpired() {
  const now = Date.now()
  for (const [token, grant] of grants) if (grant.expiresAt <= now) grants.delete(token)
}

function findGrant(req: Request, courseId: string | null) {
  purgeExpired()
  const token = req.get(CONFIRMATION_HEADER)
  const grant = token ? grants.get(token) : undefined
  if (!token || !grant || grant.userId !== req.user?.sub || grant.courseId !== courseId) return null
  return token
}

export function rejectWithoutConfirmation(res: Response) {
  res.status(403).json({ error: 'Confirme a exclusão com a sua senha de login.', code: 'PASSWORD_REQUIRED' })
}

export const confirmationLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  skipSuccessfulRequests: true,
  keyGenerator: (req) => req.user?.sub ?? 'anonimo',
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { error: 'Muitas tentativas com a senha incorreta. Aguarde alguns minutos e tente novamente.' },
})

/** Confere a senha de login do usuário da sessão e emite uma autorização para excluir. */
export const confirmPassword = asyncHandler(async (req, res) => {
  const parsed = confirmSchema.safeParse(req.body)
  if (!parsed.success) {
    res.status(400).json({ error: 'Informe a sua senha de login.' })
    return
  }

  const usuario = await prisma.usuario.findUnique({
    where: { id: req.user!.sub },
    select: { id: true, ativo: true, senhaHash: true },
  })
  if (!usuario?.ativo) {
    res.status(401).json({ error: 'Usuário inativo ou removido.' })
    return
  }
  // 403 em vez de 401: senha errada aqui não encerra a sessão.
  if (!(await bcrypt.compare(parsed.data.password, usuario.senhaHash))) {
    res.status(403).json({ error: 'Senha incorreta. Tente novamente.' })
    return
  }

  purgeExpired()
  const courseId = parsed.data.courseId ?? null
  const confirmation = randomBytes(32).toString('hex')
  grants.set(confirmation, {
    userId: usuario.id,
    courseId,
    expiresAt: Date.now() + (courseId ? COURSE_EDIT_TTL_MS : IMMEDIATE_TTL_MS),
  })
  res.json({ confirmation })
})

/** Exige a autorização emitida após confirmar a senha. Use depois de requireAuth. */
export function requirePasswordConfirmation(req: Request, res: Response, next: NextFunction) {
  const token = findGrant(req, null)
  if (!token) {
    rejectWithoutConfirmation(res)
    return
  }
  grants.delete(token)
  next()
}

export function courseEditConfirmation(req: Request, courseId: string) {
  return findGrant(req, courseId)
}

export function consumeConfirmation(token: string) {
  grants.delete(token)
}
