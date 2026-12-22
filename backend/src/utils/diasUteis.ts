/** Calendário de São Paulo. Dia útil = segunda a sexta. Feriados não são descontados. */

const FUSO = 'America/Sao_Paulo'

export function dataEmSaoPaulo(instante: Date): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: FUSO, year: 'numeric', month: '2-digit', day: '2-digit' }).format(instante)
}

function partes(iso: string) {
  const [ano, mes, dia] = iso.split('-').map(Number)
  return { ano, mes, dia }
}

function isoDe(ano: number, mes: number, dia: number) {
  return `${ano}-${String(mes).padStart(2, '0')}-${String(dia).padStart(2, '0')}`
}

function proximoDia(iso: string) {
  const { ano, mes, dia } = partes(iso)
  const data = new Date(Date.UTC(ano, mes - 1, dia))
  data.setUTCDate(data.getUTCDate() + 1)
  return isoDe(data.getUTCFullYear(), data.getUTCMonth() + 1, data.getUTCDate())
}

function diaDaSemana(iso: string) {
  const { ano, mes, dia } = partes(iso)
  return new Date(Date.UTC(ano, mes - 1, dia)).getUTCDay()
}

/**
 * Data final do prazo: o N-ésimo dia útil, contando o dia da destinação quando ele cai de segunda a sexta.
 * Destinação no fim de semana começa a contar na próxima segunda.
 */
export function prazoEmDiasUteis(inicio: Date, diasUteis: number): string {
  let cursor = dataEmSaoPaulo(inicio)
  let restantes = Math.max(1, diasUteis)
  while (true) {
    const dia = diaDaSemana(cursor)
    if (dia !== 0 && dia !== 6) {
      restantes -= 1
      if (restantes === 0) return cursor
    }
    cursor = proximoDia(cursor)
  }
}

export function prazoVencido(prazoIso: string, agora = new Date()) {
  return dataEmSaoPaulo(agora) > prazoIso
}

export type AtribuicaoPrazo = {
  obrigatorio: boolean
  prazoDiasUteis: number | null
  criadoEm: Date
}

/** O prazo que vale é o mais longo entre as atribuições obrigatórias. Curso concluído não bloqueia. */
export function prazoDoColaborador(atribuicoes: AtribuicaoPrazo[], concluido: boolean, agora = new Date()) {
  let melhor: { dueDate: string; businessDays: number } | null = null
  for (const item of atribuicoes) {
    if (!item.obrigatorio || !item.prazoDiasUteis || item.prazoDiasUteis < 1) continue
    const dueDate = prazoEmDiasUteis(item.criadoEm, item.prazoDiasUteis)
    if (!melhor || dueDate > melhor.dueDate) melhor = { dueDate, businessDays: item.prazoDiasUteis }
  }
  if (!melhor) return { dueDate: undefined as string | undefined, dueBusinessDays: undefined as number | undefined, deadlineLock: undefined as { businessDays: number } | undefined }
  const vencido = !concluido && prazoVencido(melhor.dueDate, agora)
  return {
    dueDate: melhor.dueDate,
    dueBusinessDays: melhor.businessDays,
    deadlineLock: vencido ? { businessDays: melhor.businessDays } : undefined,
  }
}

export function chaveDestino(item: {
  alvo: string
  usuarioId?: string | null
  setorId?: number | null
  classeId?: number | null
}) {
  return `${item.alvo}:${item.usuarioId ?? ''}:${item.setorId ?? ''}:${item.classeId ?? ''}`
}
