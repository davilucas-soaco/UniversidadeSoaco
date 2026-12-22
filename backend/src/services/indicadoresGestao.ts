import { prisma } from '../config/prisma.js'
import { dataEmSaoPaulo, prazoDoColaborador } from '../utils/diasUteis.js'

export type FiltroIndicadores = {
  inicio: string
  fim: string
  setorId?: number
  classeId?: number
  cursoId?: string
  trilhaId?: string
}

type UsuarioEscopo = {
  id: string
  nome: string
  setorId: number | null
  setorNome: string | null
  classeIds: number[]
}

type AtribuicaoEscopo = {
  cursoId: string
  alvo: string
  usuarioId: string | null
  setorId: number | null
  classeId: number | null
  obrigatorio: boolean
  prazoDiasUteis: number | null
  trilhaId: string | null
  criadoEm: Date
}

const DIA_MS = 24 * 60 * 60 * 1000

function inicioDoDia(iso: string) {
  return new Date(`${iso}T00:00:00-03:00`)
}

function fimDoDia(iso: string) {
  return new Date(`${iso}T23:59:59.999-03:00`)
}

function diasNoIntervalo(inicio: string, fim: string) {
  const de = Date.parse(`${inicio}T12:00:00-03:00`)
  const ate = Date.parse(`${fim}T12:00:00-03:00`)
  return Math.round((ate - de) / DIA_MS) + 1
}

function alcanca(usuario: UsuarioEscopo, atribuicao: AtribuicaoEscopo) {
  if (atribuicao.alvo === 'usuario') return atribuicao.usuarioId === usuario.id
  if (atribuicao.alvo === 'setor') return atribuicao.setorId != null && atribuicao.setorId === usuario.setorId
  if (atribuicao.alvo === 'classe') return atribuicao.classeId != null && usuario.classeIds.includes(atribuicao.classeId)
  return false
}

function media(valores: number[]) {
  if (valores.length === 0) return null
  return Math.round((valores.reduce((total, valor) => total + valor, 0) / valores.length) * 10) / 10
}

function taxa(parte: number, total: number) {
  if (total === 0) return null
  return Math.round((parte / total) * 100)
}

function chaveSerie(instante: Date, porDia: boolean) {
  const iso = dataEmSaoPaulo(instante)
  return porDia ? iso : iso.slice(0, 7)
}

function rotuloSerie(chave: string) {
  if (chave.length === 10) {
    const [, mes, dia] = chave.split('-')
    return `${dia}/${mes}`
  }
  const [ano, mes] = chave.split('-')
  return `${mes}/${ano.slice(2)}`
}

function proximaChave(chave: string) {
  if (chave.length === 10) {
    const [ano, mes, dia] = chave.split('-').map(Number)
    const data = new Date(Date.UTC(ano, mes - 1, dia + 1))
    return `${data.getUTCFullYear()}-${String(data.getUTCMonth() + 1).padStart(2, '0')}-${String(data.getUTCDate()).padStart(2, '0')}`
  }
  const [ano, mes] = chave.split('-').map(Number)
  const data = new Date(Date.UTC(ano, mes, 1))
  return `${data.getUTCFullYear()}-${String(data.getUTCMonth() + 1).padStart(2, '0')}`
}

function montarSerie(inicio: string, fim: string, porDia: boolean) {
  const chaves: string[] = []
  let cursor = porDia ? inicio : inicio.slice(0, 7)
  const limite = porDia ? fim : fim.slice(0, 7)
  while (cursor <= limite) {
    chaves.push(cursor)
    const seguinte = proximaChave(cursor)
    if (seguinte === cursor) break
    cursor = seguinte
    if (chaves.length > 400) break
  }
  return chaves
}

/** Visão gerencial: conclusão, atrasos, provas, notas e recortes por setor e curso. */
export async function montarIndicadores(filtro: FiltroIndicadores, agora = new Date()) {
  const inicio = inicioDoDia(filtro.inicio)
  const fim = fimDoDia(filtro.fim)
  const porDia = diasNoIntervalo(filtro.inicio, filtro.fim) <= 92

  const [usuarios, cursos, atribuicoes, matriculas, tentativas, avaliacoes, sessoes, setores, classes, trilhas] =
    await Promise.all([
      prisma.usuario.findMany({
        where: { ativo: true },
        select: {
          id: true,
          nome: true,
          setorId: true,
          setor: { select: { nome: true } },
          classes: { select: { classeId: true } },
        },
      }),
      prisma.curso.findMany({
        where: { publicado: true },
        select: { id: true, titulo: true, categoria: true },
        orderBy: { titulo: 'asc' },
      }),
      prisma.atribuicao.findMany({
        where: { curso: { publicado: true } },
        select: {
          cursoId: true,
          alvo: true,
          usuarioId: true,
          setorId: true,
          classeId: true,
          obrigatorio: true,
          prazoDiasUteis: true,
          trilhaId: true,
          criadoEm: true,
        },
      }),
      prisma.matricula.findMany({
        select: { usuarioId: true, cursoId: true, status: true, progresso: true, concluidoEm: true },
      }),
      prisma.provaTentativa.findMany({
        where: { criadoEm: { gte: inicio, lte: fim } },
        select: { usuarioId: true, etapaId: true, nota: true, aprovado: true, etapa: { select: { cursoId: true } } },
      }),
      prisma.cursoAvaliacao.findMany({
        where: { atualizadoEm: { gte: inicio, lte: fim } },
        select: { usuarioId: true, cursoId: true, nota: true },
      }),
      prisma.sessaoEstudo.findMany({
        where: { iniciadoEm: { gte: inicio, lte: fim } },
        select: { usuarioId: true, cursoId: true, minutos: true, iniciadoEm: true },
      }),
      prisma.setor.findMany({ select: { id: true, nome: true }, orderBy: { nome: 'asc' } }),
      prisma.classe.findMany({ select: { id: true, nome: true }, orderBy: { nome: 'asc' } }),
      prisma.trilha.findMany({ select: { id: true, titulo: true }, orderBy: { titulo: 'asc' } }),
    ])

  const usuariosEscopo: UsuarioEscopo[] = usuarios
    .map((usuario) => ({
      id: usuario.id,
      nome: usuario.nome,
      setorId: usuario.setorId,
      setorNome: usuario.setor?.nome ?? null,
      classeIds: usuario.classes.map((item) => item.classeId),
    }))
    .filter((usuario) => (filtro.setorId ? usuario.setorId === filtro.setorId : true))
    .filter((usuario) => (filtro.classeId ? usuario.classeIds.includes(filtro.classeId) : true))

  const cursosEscopo = cursos.filter((curso) => (filtro.cursoId ? curso.id === filtro.cursoId : true))
  const cursoPorId = new Map(cursos.map((curso) => [curso.id, curso]))
  const matriculaPorPar = new Map(matriculas.map((item) => [`${item.usuarioId}:${item.cursoId}`, item]))
  const atribuicoesPorCurso = new Map<string, AtribuicaoEscopo[]>()
  for (const atribuicao of atribuicoes) {
    const lista = atribuicoesPorCurso.get(atribuicao.cursoId) ?? []
    lista.push(atribuicao)
    atribuicoesPorCurso.set(atribuicao.cursoId, lista)
  }

  type Par = {
    usuario: UsuarioEscopo
    cursoId: string
    cursoTitulo: string
    status: string
    progresso: number
    obrigatorio: boolean
    dueDate: string | null
    overdue: boolean
    assignedAt: Date
  }

  const pares: Par[] = []
  for (const usuario of usuariosEscopo) {
    for (const curso of cursosEscopo) {
      const doCurso = (atribuicoesPorCurso.get(curso.id) ?? []).filter((item) => alcanca(usuario, item))
      const relevantes = filtro.trilhaId ? doCurso.filter((item) => item.trilhaId === filtro.trilhaId) : doCurso
      if (relevantes.length === 0) continue
      const matricula = matriculaPorPar.get(`${usuario.id}:${curso.id}`)
      const status = matricula?.status ?? 'pendente'
      const prazo = prazoDoColaborador(relevantes, status === 'concluido', agora)
      pares.push({
        usuario,
        cursoId: curso.id,
        cursoTitulo: curso.titulo,
        status,
        progresso: status === 'concluido' ? 100 : (matricula?.progresso ?? 0),
        obrigatorio: relevantes.some((item) => item.obrigatorio),
        dueDate: prazo.dueDate ?? null,
        overdue: Boolean(prazo.deadlineLock),
        assignedAt: new Date(Math.min(...relevantes.map((item) => item.criadoEm.getTime()))),
      })
    }
  }

  const usuariosNoEscopo = new Set(pares.map((par) => par.usuario.id))
  const cursosNoEscopo = new Set(pares.map((par) => par.cursoId))

  const melhoresProvas = new Map<string, { nota: number; aprovado: boolean; cursoId: string; usuarioId: string }>()
  for (const tentativa of tentativas) {
    if (!usuariosNoEscopo.has(tentativa.usuarioId) || !cursosNoEscopo.has(tentativa.etapa.cursoId)) continue
    const chave = `${tentativa.usuarioId}:${tentativa.etapaId}`
    const atual = melhoresProvas.get(chave)
    if (!atual || tentativa.nota > atual.nota) {
      melhoresProvas.set(chave, {
        nota: tentativa.nota,
        aprovado: tentativa.aprovado,
        cursoId: tentativa.etapa.cursoId,
        usuarioId: tentativa.usuarioId,
      })
    }
  }
  const provas = [...melhoresProvas.values()]

  const notasCursos = avaliacoes
    .filter((item) => usuariosNoEscopo.has(item.usuarioId) && cursosNoEscopo.has(item.cursoId))
    .map((item) => item.nota)

  const sessoesEscopo = sessoes.filter(
    (item) => usuariosNoEscopo.has(item.usuarioId) && (!item.cursoId || cursosNoEscopo.has(item.cursoId)),
  )
  const minutosEstudo = sessoesEscopo.reduce((total, item) => total + item.minutos, 0)
  const paresChave = new Set(pares.map((par) => `${par.usuario.id}:${par.cursoId}`))
  const conclusoes = matriculas.filter(
    (item) =>
      item.status === 'concluido' &&
      item.concluidoEm &&
      paresChave.has(`${item.usuarioId}:${item.cursoId}`) &&
      item.concluidoEm >= inicio &&
      item.concluidoEm <= fim,
  )
  const chavesSerie = montarSerie(filtro.inicio, filtro.fim, porDia)
  const estudoPorChave = new Map(chavesSerie.map((chave) => [chave, 0]))
  const conclusaoPorChave = new Map(chavesSerie.map((chave) => [chave, 0]))
  for (const sessao of sessoesEscopo) {
    const chave = chaveSerie(sessao.iniciadoEm, porDia)
    if (estudoPorChave.has(chave)) estudoPorChave.set(chave, (estudoPorChave.get(chave) ?? 0) + sessao.minutos)
  }
  for (const item of conclusoes) {
    const chave = chaveSerie(item.concluidoEm as Date, porDia)
    if (conclusaoPorChave.has(chave)) conclusaoPorChave.set(chave, (conclusaoPorChave.get(chave) ?? 0) + 1)
  }
  const emAndamento = pares.filter((par) => par.status === 'em_andamento').length

  const concluidos = pares.filter((par) => par.status === 'concluido').length
  const obrigatoriosAbertos = pares.filter((par) => par.obrigatorio && par.status !== 'concluido')
  const atrasados = pares.filter((par) => par.overdue)
  const semInicio = pares.filter((par) => par.status === 'pendente')

  const porSetorMap = new Map<
    string,
    {
      id: string
      name: string
      users: Set<string>
      assigned: number
      completed: number
      inProgress: number
      overdue: number
      notStarted: number
    }
  >()
  for (const par of pares) {
    const id = par.usuario.setorId != null ? String(par.usuario.setorId) : 'none'
    const atual = porSetorMap.get(id) ?? {
      id,
      name: par.usuario.setorNome ?? '(Sem setor)',
      users: new Set<string>(),
      assigned: 0,
      completed: 0,
      inProgress: 0,
      overdue: 0,
      notStarted: 0,
    }
    atual.users.add(par.usuario.id)
    atual.assigned += 1
    if (par.status === 'concluido') atual.completed += 1
    if (par.status === 'em_andamento') atual.inProgress += 1
    if (par.overdue) atual.overdue += 1
    if (par.status === 'pendente') atual.notStarted += 1
    porSetorMap.set(id, atual)
  }

  const porCursoMap = new Map<
    string,
    {
      id: string
      title: string
      category: string
      assigned: number
      started: number
      completed: number
      ratings: number[]
      exams: { aprovado: boolean }[]
    }
  >()
  for (const par of pares) {
    const curso = cursoPorId.get(par.cursoId)
    const atual = porCursoMap.get(par.cursoId) ?? {
      id: par.cursoId,
      title: par.cursoTitulo,
      category: curso?.categoria ?? '',
      assigned: 0,
      started: 0,
      completed: 0,
      ratings: [],
      exams: [],
    }
    atual.assigned += 1
    if (par.status !== 'pendente') atual.started += 1
    if (par.status === 'concluido') atual.completed += 1
    porCursoMap.set(par.cursoId, atual)
  }
  for (const avaliacao of avaliacoes) {
    const curso = porCursoMap.get(avaliacao.cursoId)
    if (curso && usuariosNoEscopo.has(avaliacao.usuarioId)) curso.ratings.push(avaliacao.nota)
  }
  for (const prova of provas) {
    porCursoMap.get(prova.cursoId)?.exams.push({ aprovado: prova.aprovado })
  }

  return {
    filters: {
      sectors: setores.map((setor) => ({ id: setor.id, name: setor.nome })),
      classes: classes.map((classe) => ({ id: classe.id, name: classe.nome })),
      courses: cursos.map((curso) => ({ id: curso.id, title: curso.titulo })),
      trails: trilhas.map((trilha) => ({ id: trilha.id, title: trilha.titulo })),
    },
    cards: {
      completionRate: taxa(concluidos, pares.length),
      assignedCount: pares.length,
      completedCount: concluidos,
      mandatoryOpen: obrigatoriosAbertos.length,
      overdueCount: atrasados.length,
      notStartedCount: semInicio.length,
      examAverage: media(provas.map((prova) => prova.nota)),
      examApprovalRate: taxa(provas.filter((prova) => prova.aprovado).length, provas.length),
      courseRating: media(notasCursos),
      studyMinutes: minutosEstudo,
    },
    status: {
      completed: concluidos,
      inProgress: emAndamento,
      notStarted: semInicio.length,
    },
    studySeries: chavesSerie.map((chave) => ({
      key: chave,
      label: rotuloSerie(chave),
      minutes: estudoPorChave.get(chave) ?? 0,
    })),
    completionSeries: chavesSerie.map((chave) => ({
      key: chave,
      label: rotuloSerie(chave),
      completed: conclusaoPorChave.get(chave) ?? 0,
    })),
    overdue: atrasados
      .map((par) => ({
        id: `${par.usuario.id}:${par.cursoId}`,
        userName: par.usuario.nome,
        sectorName: par.usuario.setorNome,
        courseTitle: par.cursoTitulo,
        dueDate: par.dueDate,
        progress: par.progresso,
      }))
      .sort((a, b) => (a.dueDate ?? '').localeCompare(b.dueDate ?? '') || a.userName.localeCompare(b.userName, 'pt-BR')),
    notStarted: semInicio
      .map((par) => ({
        id: `${par.usuario.id}:${par.cursoId}`,
        userName: par.usuario.nome,
        sectorName: par.usuario.setorNome,
        courseTitle: par.cursoTitulo,
        mandatory: par.obrigatorio,
        assignedAt: par.assignedAt.toISOString(),
      }))
      .sort((a, b) => a.userName.localeCompare(b.userName, 'pt-BR') || a.courseTitle.localeCompare(b.courseTitle, 'pt-BR')),
    bySector: [...porSetorMap.values()]
      .map((item) => ({
        id: item.id,
        name: item.name,
        users: item.users.size,
        assigned: item.assigned,
        completed: item.completed,
        inProgress: item.inProgress,
        completionRate: taxa(item.completed, item.assigned) ?? 0,
        overdue: item.overdue,
        notStarted: item.notStarted,
      }))
      .sort((a, b) => a.name.localeCompare(b.name, 'pt-BR')),
    byCourse: [...porCursoMap.values()]
      .map((item) => ({
        id: item.id,
        title: item.title,
        category: item.category,
        assigned: item.assigned,
        started: item.started,
        completed: item.completed,
        completionRate: taxa(item.completed, item.assigned) ?? 0,
        averageRating: media(item.ratings),
        examApprovalRate: taxa(item.exams.filter((prova) => prova.aprovado).length, item.exams.length),
      }))
      .sort((a, b) => a.title.localeCompare(b.title, 'pt-BR')),
  }
}
