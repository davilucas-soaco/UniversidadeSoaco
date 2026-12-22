import { Router } from 'express'
import { prisma } from '../config/prisma.js'
import { obterTrilhaParaUsuario } from '../services/trilhas.js'
import { asyncHandler } from '../utils/asyncHandler.js'

const router = Router()

const PAPEIS_GESTAO = ['administrador', 'gestor_conteudo']

async function ehGestao(usuarioId: string) {
  const usuario = await prisma.usuario.findUnique({ where: { id: usuarioId }, select: { papel: true } })
  return Boolean(usuario && PAPEIS_GESTAO.includes(usuario.papel))
}

router.get(
  '/:id',
  asyncHandler(async (req, res) => {
    const usuarioId = req.user!.sub
    const trail = await obterTrilhaParaUsuario(req.params.id, usuarioId, await ehGestao(usuarioId))
    if (!trail) {
      res.status(404).json({ error: 'Trilha não encontrada ou não destinada a você.' })
      return
    }
    res.json({ trail })
  }),
)

export default router
