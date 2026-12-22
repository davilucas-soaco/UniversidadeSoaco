import fs from 'node:fs/promises'
import path from 'node:path'
import mammoth from 'mammoth'
import { extractText, getDocumentProxy } from 'unpdf'
import * as XLSX from 'xlsx'
import { prisma } from '../config/prisma.js'
import { caminhoUpload } from '../config/uploads.js'
import { lerVideo } from '../utils/video.js'

/**
 * Leitura silenciosa de adultos.
 * Brysbaert (2019), meta-análise de 190 estudos: 238 palavras por minuto em texto informativo em inglês.
 * Rosa et al. (Arq. Bras. Oftalmol., 2016): 212 palavras por minuto num texto longo em português.
 * 200 palavras por minuto fica dentro das duas faixas e deixa margem para norma e procedimento, que são mais densos.
 */
export const PALAVRAS_POR_MINUTO = 200

/** Página digitalizada, sem texto selecionável: uma página impressa comum tem cerca de 250 palavras. */
const PALAVRAS_POR_PAGINA_SEM_TEXTO = 250

const cacheVideo = new Map<string, Promise<number | null>>()

export type MedidaConteudo = {
  seconds: number
  videoSeconds: number
  readingSeconds: number
  /** Vídeos ou arquivos cuja duração não deu para obter. */
  missing: string[]
}

function contarPalavras(texto: string) {
  return texto.match(/[\p{L}\p{N}]+(?:['’-][\p{L}\p{N}]+)*/gu)?.length ?? 0
}

function segundosDasPalavras(palavras: number) {
  if (palavras <= 0) return 0
  return Math.round((palavras / PALAVRAS_POR_MINUTO) * 60)
}

/** Horas gravadas no curso: o total arredondado ao minuto, com pelo menos 1 minuto quando há conteúdo. */
export function horasDeSegundos(segundos: number) {
  if (segundos <= 0) return 0
  return Math.max(1, Math.round(segundos / 60)) / 60
}

export async function segundosDoVideo(url: string) {
  const video = lerVideo(url)
  if (!video) return null
  const chave = `${video.provedor}:${video.id}`
  let pendente = cacheVideo.get(chave)
  if (!pendente) {
    pendente = buscarDuracao(video.provedor, video.watchUrl, video.id).catch(() => null)
    cacheVideo.set(chave, pendente)
  }
  return pendente
}

async function buscarDuracao(provedor: 'youtube' | 'vimeo' | 'loom', watchUrl: string, id: string) {
  if (provedor === 'vimeo' || provedor === 'loom') {
    const endpoint =
      provedor === 'vimeo'
        ? `https://vimeo.com/api/oembed.json?url=${encodeURIComponent(watchUrl)}`
        : `https://www.loom.com/v1/oembed?url=${encodeURIComponent(watchUrl)}`
    const resposta = await fetch(endpoint, { signal: AbortSignal.timeout(8000) })
    if (!resposta.ok) return null
    const dados = (await resposta.json()) as { duration?: number }
    return typeof dados.duration === 'number' && dados.duration > 0 ? Math.round(dados.duration) : null
  }

  const resposta = await fetch('https://www.youtube.com/youtubei/v1/player?prettyPrint=false', {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      'user-agent': 'com.google.android.youtube/20.10.38 (Linux; U; Android 14) gzip',
    },
    body: JSON.stringify({
      context: { client: { clientName: 'ANDROID', clientVersion: '20.10.38', hl: 'pt', gl: 'BR' } },
      videoId: id,
    }),
    signal: AbortSignal.timeout(8000),
  })
  if (!resposta.ok) return null
  const dados = (await resposta.json()) as { videoDetails?: { lengthSeconds?: string } }
  const segundos = Number(dados.videoDetails?.lengthSeconds)
  return Number.isFinite(segundos) && segundos > 0 ? Math.round(segundos) : null
}

/** Texto de um .doc antigo: o Word guarda o corpo em UTF-16 com o byte alto zerado. */
function textoDocLegado(buffer: Buffer) {
  let atual = ''
  const trechos: string[] = []
  for (let i = 0; i < buffer.length - 1; i += 1) {
    const codigo = buffer[i]
    const alto = buffer[i + 1]
    if (alto === 0 && codigo >= 32 && codigo !== 127) {
      atual += String.fromCharCode(codigo)
      i += 1
      continue
    }
    if (atual.length >= 3) trechos.push(atual)
    atual = ''
  }
  if (atual.length >= 3) trechos.push(atual)
  return trechos.join(' ')
}

async function textoDoArquivo(nome: string, buffer: Buffer) {
  const extensao = path.extname(nome).toLowerCase()
  if (extensao === '.pdf') {
    const pdf = await getDocumentProxy(new Uint8Array(buffer))
    try {
      const extraido = await extractText(pdf, { mergePages: true })
      const palavras = contarPalavras(extraido.text)
      if (palavras >= 20) return segundosDasPalavras(palavras)
      if (extraido.totalPages > 0) return segundosDasPalavras(extraido.totalPages * PALAVRAS_POR_PAGINA_SEM_TEXTO)
      return 0
    } finally {
      await pdf.cleanup()
    }
  }
  if (extensao === '.docx') {
    const resultado = await mammoth.extractRawText({ buffer })
    return segundosDasPalavras(contarPalavras(resultado.value))
  }
  if (extensao === '.doc') {
    return segundosDasPalavras(contarPalavras(textoDocLegado(buffer)))
  }
  if (extensao === '.xls' || extensao === '.xlsx') {
    const planilha = XLSX.read(buffer, { type: 'buffer' })
    const texto = planilha.SheetNames.map((nomeAba) => XLSX.utils.sheet_to_csv(planilha.Sheets[nomeAba])).join('\n')
    return segundosDasPalavras(contarPalavras(texto))
  }
  return null
}

/** Segundos de leitura de um arquivo ainda não gravado, ou null se o formato não for lido. */
export async function segundosDeLeitura(nome: string, buffer: Buffer) {
  try {
    return await textoDoArquivo(nome, buffer)
  } catch {
    return null
  }
}

export async function segundosDeDocumentoSalvo(documentoId: string) {
  const documento = await prisma.cursoDocumento.findUnique({ where: { id: documentoId } })
  if (!documento) return null
  try {
    const buffer = await fs.readFile(caminhoUpload(documento.arquivo))
    return await segundosDeLeitura(documento.nome, buffer)
  } catch {
    return null
  }
}

/** Recalcula e grava a carga horária a partir dos vídeos e documentos já salvos. */
export async function atualizarCargaHoraria(cursoId: string) {
  const etapas = await prisma.cursoEtapa.findMany({
    where: { cursoId, tipoConteudo: { in: ['video', 'document'] } },
    include: { documentos: true },
  })
  let videoSeconds = 0
  let readingSeconds = 0
  const missing: string[] = []

  await Promise.all(
    etapas.map(async (etapa) => {
      if (etapa.tipoConteudo === 'video') {
        const segundos = etapa.videoUrl ? await segundosDoVideo(etapa.videoUrl) : null
        if (segundos === null) missing.push(etapa.titulo)
        else videoSeconds += segundos
        return
      }
      for (const documento of etapa.documentos) {
        const segundos = await segundosDeDocumentoSalvo(documento.id)
        if (segundos === null) missing.push(documento.nome)
        else readingSeconds += segundos
      }
    }),
  )

  const medida: MedidaConteudo = {
    seconds: videoSeconds + readingSeconds,
    videoSeconds,
    readingSeconds,
    missing,
  }
  await prisma.curso.update({ where: { id: cursoId }, data: { cargaHoraria: horasDeSegundos(medida.seconds) } })
  return medida
}
