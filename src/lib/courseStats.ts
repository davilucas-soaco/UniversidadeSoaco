import { daysUntil } from '@/lib/format'
import type { Course } from '@/types'

function byRecentAccess(a: Course, b: Course) {
  return (b.lastAccessAt ?? '').localeCompare(a.lastAccessAt ?? '')
}

/** Indicadores derivados dos cursos destinados ao colaborador. */
export function summarizeCourses(courses: Course[]) {
  /** Cursos já iniciados e ainda não concluídos. */
  const inProgress = courses.filter((course) => course.status === 'em_andamento').sort(byRecentAccess)
  const completed = courses.filter((course) => course.status === 'concluido')
  /** Cursos destinados ao colaborador que ainda não foram iniciados. */
  const pending = courses.filter((course) => course.status === 'pendente')
  const mandatoryOpen = courses.filter((course) => course.mandatory && course.status !== 'concluido')
  const deadlines = mandatoryOpen
    .filter((course) => course.dueDate)
    .sort((a, b) => daysUntil(a.dueDate!) - daysUntil(b.dueDate!))

  const total = courses.length
  const target = courses.reduce((sum, course) => sum + course.durationHours, 0)
  const studied = courses.reduce((sum, course) => sum + (course.durationHours * course.progress) / 100, 0)
  const averageProgress = Math.round(courses.reduce((sum, course) => sum + course.progress, 0) / Math.max(1, total))

  return {
    total,
    inProgress,
    completed,
    pending,
    mandatoryOpen,
    deadlines,
    featured: [...inProgress, ...pending].slice(0, 3),
    averageProgress,
    remaining: total - completed.length,
    completionRate: Math.round((completed.length / Math.max(1, total)) * 100),
    studiedHours: Math.round(studied),
    /** Meta = 100% da carga horária dos cursos destinados ao colaborador. */
    targetHours: Math.round(target * 10) / 10,
    goalPercent: target > 0 ? Math.min(100, Math.round((studied / target) * 100)) : 0,
  }
}

export type CourseSummary = ReturnType<typeof summarizeCourses>

export function progressStatusLabel(percent: number) {
  if (percent >= 75) return 'Alto desempenho'
  if (percent >= 40) return 'No ritmo'
  return 'Atenção ao prazo'
}
