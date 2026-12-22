import { Router } from 'express'
import { z } from 'zod'
import { montarIndicadores } from '../services/indicadoresGestao.js'
import { dataEmSaoPaulo } from '../utils/diasUteis.js'
import { asyncHandler } from '../utils/asyncHandler.js'

const router = Router()

function dataPadrao(diasAtras: number) {
  const data = new Date()
  data.setDate(data.getDate() - diasAtras)
  return dataEmSaoPaulo(data)
}

const filtroSchema = z
  .object({
    inicio: z.iso.date().optional(),
    fim: z.iso.date().optional(),
    setorId: z.coerce.number().int().positive().optional(),
    classeId: z.coerce.number().int().positive().optional(),
    cursoId: z.string().min(1).optional(),
    trilhaId: z.string().min(1).optional(),
  })
  .refine((value) => {
    const inicio = value.inicio ?? dataPadrao(29)
    const fim = value.fim ?? dataPadrao(0)
    return inicio <= fim
  }, 'A data de início precisa ser anterior ou igual à data de fim.')

router.get(
  '/',
  asyncHandler(async (req, res) => {
    const parsed = filtroSchema.safeParse(req.query)
    if (!parsed.success) {
      res.status(400).json({ error: 'Filtro inválido.' })
      return
    }
    const { setorId, classeId, cursoId, trilhaId } = parsed.data
    res.json({
      indicators: await montarIndicadores({
        inicio: parsed.data.inicio ?? dataPadrao(29),
        fim: parsed.data.fim ?? dataPadrao(0),
        setorId,
        classeId,
        cursoId,
        trilhaId,
      }),
    })
  }),
)

export default router
