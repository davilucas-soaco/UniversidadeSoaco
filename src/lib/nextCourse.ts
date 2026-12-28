import type { LearnerTrail } from '@/types'

export type NextStep = {
  /** Trilha do curso concluído (a que ainda tem curso pendente depois dele, se houver). */
  trail: LearnerTrail | null
  /** Próximo curso da trilha, quando este curso faz parte de uma e ainda há continuação. */
  course: { id: string; title: string } | null
  /** Todos os cursos da trilha já foram concluídos, incluindo o atual. */
  trailComplete: boolean
}

function isContinuation(course: LearnerTrail['courses'][number], completedId: string) {
  if (course.status === 'concluido') return false
  // Depois de concluir o curso atual, o seguinte da trilha sequencial deixa de ficar bloqueado por ele.
  if (course.lockedBy && course.lockedBy.courseId !== completedId) return false
  return true
}

/** O que o colaborador pode fazer depois de concluir `courseId`. */
export function nextStepAfter(courseId: string, trails: LearnerTrail[]): NextStep {
  const withCourse = trails.filter((trail) => trail.courses.some((course) => course.id === courseId))

  for (const trail of withCourse) {
    const index = trail.courses.findIndex((course) => course.id === courseId)
    const pending = trail.courses.slice(index + 1).find((course) => isContinuation(course, courseId))
    if (pending) {
      return { trail, course: { id: pending.id, title: pending.title }, trailComplete: false }
    }
  }

  const trail = withCourse[0] ?? null
  const trailComplete = Boolean(
    trail && trail.courses.every((course) => course.id === courseId || course.status === 'concluido'),
  )
  return { trail, course: null, trailComplete }
}
