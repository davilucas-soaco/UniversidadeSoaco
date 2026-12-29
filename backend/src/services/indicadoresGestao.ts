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
  cargo: string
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

  const [
    usuarios,
    cursos,
    atribuicoes,
    matriculas,
    tentativas,
    avaliacoes,
    sessoes,
    setores,
    classes,
    trilhas,
    certificadosCurso,
    certificadosTrilha,
  ] = await Promise.all([
      prisma.usuario.findMany({
        where: { ativo: true },
        select: {
          id: true,
          nome: true,
          cargo: true,
          setorId: true,
          setor: { select: { nome: true } },
          classes: { select: { classeId: true } },
        },
      }),
      prisma.curso.findMany({
        where: { publicado: true },
        select: { id: true, titulo: true, categoria: true, cargaHoraria: true },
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
        select: { usuarioId: true, cursoId: true, status: true, progresso: true, concluidoEm: true, ultimoAcessoEm: true },
      }),
      prisma.provaTentativa.findMany({
        where: { criadoEm: { gte: inicio, lte: fim } },
        select: {
          id: true,
          usuarioId: true,
          etapaId: true,
          nota: true,
          aprovado: true,
          criadoEm: true,
          etapa: { select: { cursoId: true, titulo: true } },
          prova: { select: { titulo: true } },
        },
      }),
      prisma.cursoAvaliacao.findMany({
        where: { atualizadoEm: { gte: inicio, lte: fim } },
        select: {
          id: true,
          usuarioId: true,
          cursoId: true,
          nota: true,
          comentario: true,
          atualizadoEm: true,
        },
      }),
      prisma.sessaoEstudo.findMany({
        where: { iniciadoEm: { gte: inicio, lte: fim } },
        select: { usuarioId: true, cursoId: true, minutos: true, iniciadoEm: true },
      }),
      prisma.setor.findMany({ select: { id: true, nome: true }, orderBy: { nome: 'asc' } }),
      prisma.classe.findMany({ select: { id: true, nome: true }, orderBy: { nome: 'asc' } }),
      prisma.trilha.findMany({
        select: { id: true, titulo: true, cursos: { select: { cursoId: true } } },
        orderBy: { titulo: 'asc' },
      }),
      prisma.certificado.findMany({
        select: { id: true, usuarioId: true, cursoId: true, codigo: true, emitidoEm: true },
      }),
      prisma.certificadoTrilha.findMany({
        select: { id: true, usuarioId: true, trilhaId: true, codigo: true, emitidoEm: true },
      }),
    ])

  const usuariosEscopo: UsuarioEscopo[] = usuarios
    .map((usuario) => ({
      id: usuario.id,
      nome: usuario.nome,
      cargo: usuario.cargo,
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
    completedAt: Date | null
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
        completedAt: matricula?.concluidoEm ?? null,
      })
    }
  }

  const usuariosNoEscopo = new Set(pares.map((par) => par.usuario.id))
  const cursosNoEscopo = new Set(pares.map((par) => par.cursoId))

  const melhoresProvas = new Map<
    string,
    {
      id: string
      nota: number
      aprovado: boolean
      cursoId: string
      usuarioId: string
      etapaTitulo: string
      provaTitulo: string
      criadoEm: Date
    }
  >()
  for (const tentativa of tentativas) {
    if (!usuariosNoEscopo.has(tentativa.usuarioId) || !cursosNoEscopo.has(tentativa.etapa.cursoId)) continue
    const chave = `${tentativa.usuarioId}:${tentativa.etapaId}`
    const atual = melhoresProvas.get(chave)
    if (!atual || tentativa.nota > atual.nota) {
      melhoresProvas.set(chave, {
        id: tentativa.id,
        nota: tentativa.nota,
        aprovado: tentativa.aprovado,
        cursoId: tentativa.etapa.cursoId,
        usuarioId: tentativa.usuarioId,
        etapaTitulo: tentativa.etapa.titulo,
        provaTitulo: tentativa.prova.titulo,
        criadoEm: tentativa.criadoEm,
      })
    }
  }
  const provas = [...melhoresProvas.values()]

  const avaliacoesEscopo = avaliacoes.filter(
    (item) => usuariosNoEscopo.has(item.usuarioId) && cursosNoEscopo.has(item.cursoId),
  )
  const notasCursos = avaliacoesEscopo.map((item) => item.nota)
  const usuarioPorId = new Map(usuariosEscopo.map((usuario) => [usuario.id, usuario]))
  const comentarios = avaliacoesEscopo
    .filter((item) => item.comentario?.trim())
    .sort((a, b) => b.atualizadoEm.getTime() - a.atualizadoEm.getTime())
    .slice(0, 40)
    .map((item) => {
      const autor = usuarioPorId.get(item.usuarioId)
      const curso = cursoPorId.get(item.cursoId)
      return {
        id: item.id,
        author: autor?.nome ?? 'Colaborador',
        role: autor?.cargo || autor?.setorNome || 'Colaborador',
        sectorName: autor?.setorNome ?? null,
        courseTitle: curso?.titulo ?? 'Curso',
        category: curso?.categoria ?? '',
        rating: item.nota,
        comment: item.comentario!.trim(),
        createdAt: item.atualizadoEm.toISOString(),
      }
    })
  const ratingDistribution = [5, 4, 3, 2, 1].map((stars) => ({
    stars,
    count: notasCursos.filter((nota) => nota === stars).length,
  }))

  const certificadosCursoEscopo = certificadosCurso.filter(
    (item) => usuariosNoEscopo.has(item.usuarioId) && cursosNoEscopo.has(item.cursoId),
  )
  const trilhasComCurso = new Set(
    filtro.cursoId
      ? trilhas.filter((trilha) => trilha.cursos.some((item) => item.cursoId === filtro.cursoId)).map((trilha) => trilha.id)
      : trilhas.map((trilha) => trilha.id),
  )
  const certificadosTrilhaEscopo = certificadosTrilha.filter((item) => {
    if (!usuariosNoEscopo.has(item.usuarioId)) return false
    if (filtro.trilhaId) return item.trilhaId === filtro.trilhaId
    return trilhasComCurso.has(item.trilhaId)
  })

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
  const minutosPorAluno = new Map<string, number>()
  for (const sessao of sessoesEscopo) {
    minutosPorAluno.set(sessao.usuarioId, (minutosPorAluno.get(sessao.usuarioId) ?? 0) + sessao.minutos)
  }
  const engajadosMap = new Map<
    string,
    {
      id: string
      userName: string
      studyMinutes: number
      assignedCount: number
      startedCount: number
      completedCount: number
      startedProgressSum: number
      lastAccessAt: Date | null
    }
  >()
  for (const par of pares) {
    const atual = engajadosMap.get(par.usuario.id) ?? {
      id: par.usuario.id,
      userName: par.usuario.nome,
      studyMinutes: minutosPorAluno.get(par.usuario.id) ?? 0,
      assignedCount: 0,
      startedCount: 0,
      completedCount: 0,
      startedProgressSum: 0,
      lastAccessAt: null,
    }
    atual.assignedCount += 1
    if (par.status !== 'pendente') {
      atual.startedCount += 1
      atual.startedProgressSum += par.progresso
    }
    if (par.status === 'concluido') atual.completedCount += 1
    const acesso = matriculaPorPar.get(`${par.usuario.id}:${par.cursoId}`)?.ultimoAcessoEm ?? null
    if (acesso && (!atual.lastAccessAt || acesso > atual.lastAccessAt)) atual.lastAccessAt = acesso
    engajadosMap.set(par.usuario.id, atual)
  }
  const engaged = [...engajadosMap.values()]
    .filter((item) => item.studyMinutes > 0 || item.startedCount > 0)
    .map((item) => ({
      id: item.id,
      userName: item.userName,
      studyMinutes: item.studyMinutes,
      assignedCount: item.assignedCount,
      startedCount: item.startedCount,
      completedCount: item.completedCount,
      averageProgress: item.startedCount === 0 ? 0 : Math.round(item.startedProgressSum / item.startedCount),
      lastAccessAt: item.lastAccessAt?.toISOString() ?? null,
    }))
    .sort(
      (a, b) =>
        b.studyMinutes - a.studyMinutes ||
        b.completedCount - a.completedCount ||
        b.startedCount - a.startedCount ||
        b.averageProgress - a.averageProgress ||
        (b.lastAccessAt ?? '').localeCompare(a.lastAccessAt ?? '') ||
        a.userName.localeCompare(b.userName, 'pt-BR'),
    )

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
      ratingCount: notasCursos.length,
      certificateCount: certificadosCursoEscopo.length + certificadosTrilhaEscopo.length,
      courseCertificateCount: certificadosCursoEscopo.length,
      trailCertificateCount: certificadosTrilhaEscopo.length,
      studyMinutes: minutosEstudo,
    },
    ratingDistribution,
    comments: comentarios,
    assignments: pares
      .map((par) => ({
        id: `${par.usuario.id}:${par.cursoId}`,
        userName: par.usuario.nome,
        sectorName: par.usuario.setorNome,
        courseTitle: par.cursoTitulo,
        category: cursoPorId.get(par.cursoId)?.categoria ?? '',
        status: par.status,
        progress: par.progresso,
        mandatory: par.obrigatorio,
        assignedAt: par.assignedAt.toISOString(),
        completedAt: par.completedAt?.toISOString() ?? null,
      }))
      .sort(
        (a, b) =>
          a.userName.localeCompare(b.userName, 'pt-BR') || a.courseTitle.localeCompare(b.courseTitle, 'pt-BR'),
      ),
    exams: provas
      .map((prova) => ({
        id: prova.id,
        userName: usuarioPorId.get(prova.usuarioId)?.nome ?? 'Colaborador',
        sectorName: usuarioPorId.get(prova.usuarioId)?.setorNome ?? null,
        courseTitle: cursoPorId.get(prova.cursoId)?.titulo ?? 'Curso',
        category: cursoPorId.get(prova.cursoId)?.categoria ?? '',
        examTitle: prova.provaTitulo || prova.etapaTitulo,
        score: prova.nota,
        approved: prova.aprovado,
        takenAt: prova.criadoEm.toISOString(),
      }))
      .sort((a, b) => b.takenAt.localeCompare(a.takenAt) || a.userName.localeCompare(b.userName, 'pt-BR')),
    ratings: avaliacoesEscopo
      .map((item) => {
        const autor = usuarioPorId.get(item.usuarioId)
        const curso = cursoPorId.get(item.cursoId)
        return {
          id: item.id,
          userName: autor?.nome ?? 'Colaborador',
          sectorName: autor?.setorNome ?? null,
          courseTitle: curso?.titulo ?? 'Curso',
          category: curso?.categoria ?? '',
          rating: item.nota,
          comment: item.comentario?.trim() || null,
          createdAt: item.atualizadoEm.toISOString(),
        }
      })
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt) || a.userName.localeCompare(b.userName, 'pt-BR')),
    certificates: [
      ...certificadosCursoEscopo.map((item) => {
        const curso = cursoPorId.get(item.cursoId)
        return {
          id: item.id,
          kind: 'curso' as const,
          userName: usuarioPorId.get(item.usuarioId)?.nome ?? 'Colaborador',
          sectorName: usuarioPorId.get(item.usuarioId)?.setorNome ?? null,
          title: curso?.titulo ?? 'Curso',
          category: curso?.categoria ?? '',
          hours: curso?.cargaHoraria ?? 0,
          coursesCount: null,
          code: item.codigo,
          issuedAt: item.emitidoEm.toISOString(),
        }
      }),
      ...certificadosTrilhaEscopo.map((item) => {
        const trilha = trilhas.find((entry) => entry.id === item.trilhaId)
        const hours = (trilha?.cursos ?? []).reduce(
          (total, curso) => total + (cursoPorId.get(curso.cursoId)?.cargaHoraria ?? 0),
          0,
        )
        return {
          id: item.id,
          kind: 'trilha' as const,
          userName: usuarioPorId.get(item.usuarioId)?.nome ?? 'Colaborador',
          sectorName: usuarioPorId.get(item.usuarioId)?.setorNome ?? null,
          title: trilha?.titulo ?? 'Trilha',
          category: 'Trilha',
          hours,
          coursesCount: trilha?.cursos.length ?? 0,
          code: item.codigo,
          issuedAt: item.emitidoEm.toISOString(),
        }
      }),
    ].sort((a, b) => b.issuedAt.localeCompare(a.issuedAt) || a.userName.localeCompare(b.userName, 'pt-BR')),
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
    engaged,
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
        category: cursoPorId.get(par.cursoId)?.categoria ?? '',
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
