import { courseAdminApi } from '@/lib/adminApi'
import { stageUnits, type DraftStage } from '@/lib/stageDraft'

/** Mesmo critério de backend/src/services/duracaoConteudo.ts. */
export function hoursFromSeconds(seconds: number) {
  if (seconds <= 0) return 0
  return Math.max(1, Math.round(seconds / 60)) / 60
}

export type CourseDuration = {
  seconds: number
  videoSeconds: number
  readingSeconds: number
  missing: string[]
  /** Nenhuma medição respondeu, embora houvesse conteúdo. */
  failed: boolean
}

const videos = new Map<string, Promise<number | null>>()
const documents = new Map<string, Promise<number | null>>()
const files = new Map<string, Promise<number | null>>()

function videoSeconds(url: string) {
  const key = url.trim()
  let pending = videos.get(key)
  if (!pending) {
    pending = courseAdminApi.videoDuration(key).catch(() => null)
    videos.set(key, pending)
  }
  return pending
}

function documentSeconds(id: string) {
  let pending = documents.get(id)
  if (!pending) {
    pending = courseAdminApi.documentReading(id).catch(() => null)
    documents.set(id, pending)
  }
  return pending
}

function fileSeconds(file: File) {
  const key = `${file.name}:${file.size}:${file.lastModified}`
  let pending = files.get(key)
  if (!pending) {
    pending = courseAdminApi.fileReading(file).catch(() => null)
    files.set(key, pending)
  }
  return pending
}

/** Soma a duração dos vídeos e o tempo de leitura dos documentos das etapas. */
export async function measureCourse(stages: DraftStage[]): Promise<CourseDuration> {
  const units = stageUnits(stages)
  const jobs: Promise<{ kind: 'video' | 'reading'; seconds: number | null; label: string }>[] = []

  for (const unit of units) {
    if (unit.kind === 'video' && unit.videoUrl.trim()) {
      const label = unit.title.trim() || 'Vídeo sem nome'
      jobs.push(videoSeconds(unit.videoUrl).then((seconds) => ({ kind: 'video' as const, seconds, label })))
    }
    if (unit.kind === 'document') {
      for (const document of unit.documents) {
        jobs.push(documentSeconds(document.id).then((seconds) => ({ kind: 'reading' as const, seconds, label: document.name })))
      }
      for (const pending of unit.files) {
        jobs.push(fileSeconds(pending.file).then((seconds) => ({ kind: 'reading' as const, seconds, label: pending.file.name })))
      }
    }
  }

  const results = await Promise.all(jobs)
  let videoSecondsTotal = 0
  let readingSeconds = 0
  const missing: string[] = []
  for (const result of results) {
    if (result.seconds === null) {
      missing.push(result.label)
      continue
    }
    if (result.kind === 'video') videoSecondsTotal += result.seconds
    else readingSeconds += result.seconds
  }

  return {
    seconds: videoSecondsTotal + readingSeconds,
    videoSeconds: videoSecondsTotal,
    readingSeconds,
    missing,
    failed: results.length > 0 && missing.length === results.length,
  }
}
