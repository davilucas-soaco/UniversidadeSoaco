import type { ReactNode } from 'react'
import { Check, ChevronRight, Lock, Milestone, Printer } from 'lucide-react'
import type { CertificateData } from '@/lib/certificate'
import { cn } from '@/lib/cn'
import type { CourseStatus, LearnerTrail } from '@/types'

type TrailCourse = LearnerTrail['courses'][number]

function statusText(status: CourseStatus, progress: number, locked: boolean) {
  if (status === 'concluido') return 'Concluído'
  if (locked) return 'Bloqueado'
  if (status === 'em_andamento') return `${progress}% concluído`
  return 'Disponível'
}

/**
 * Pipeline da trilha na aula: cada curso é uma etapa da trilha; o curso aberto se expande com
 * as etapas dele (`children`). Cursos concluídos com certificado liberado mostram "Imprimir certificado".
 */
export function TrailPipelinePanel({
  trail,
  current,
  children,
  certificateOf,
  onOpenCourse,
  onOpenTrail,
  onCertificate,
}: {
  trail: LearnerTrail
  /** Estado ao vivo do curso aberto (a lista da trilha pode estar um passo atrás). */
  current: { id: string; status: CourseStatus; progress: number; summary: string }
  children: ReactNode
  certificateOf: (course: TrailCourse) => CertificateData | null
  onOpenCourse: (course: TrailCourse) => void
  onOpenTrail: () => void
  onCertificate: (data: CertificateData) => void
}) {
  const courses = trail.courses.map((course) =>
    course.id === current.id ? { ...course, status: current.status, progress: current.progress } : course,
  )
  const completed = courses.filter((course) => course.status === 'concluido').length
  const percent = courses.length
    ? Math.round(courses.reduce((total, course) => total + (course.status === 'concluido' ? 100 : course.progress), 0) / courses.length)
    : 0
  const position = courses.findIndex((course) => course.id === current.id) + 1

  return (
    <div className="flex flex-col overflow-hidden rounded-xl border border-line bg-elevated shadow-card">
      <div className="flex flex-col gap-3 border-b border-line p-4">
        <div className="flex items-start justify-between gap-3">
          <div className="flex min-w-0 items-start gap-2">
            <Milestone size={16} className="mt-0.5 shrink-0 text-muted" />
            <div className="min-w-0">
              <p className="text-xs text-muted">Trilha</p>
              <p className="truncate text-sm font-medium text-ink">{trail.title}</p>
            </div>
          </div>
          {position > 0 ? (
            <span className="shrink-0 text-xs text-muted">
              {position} de {courses.length}
            </span>
          ) : null}
        </div>
        <div className="flex flex-col gap-1.5">
          <div className="flex items-center justify-between text-xs text-muted">
            <span>
              {completed} de {courses.length} concluídos
            </span>
            <span>{percent}%</span>
          </div>
          <div className="h-1 w-full overflow-hidden rounded-full bg-fill">
            <div className="h-full rounded-full bg-ink/80 transition-all duration-500" style={{ width: `${percent}%` }} />
          </div>
        </div>
      </div>

      <ol className="flex flex-col p-2 lg:max-h-[calc(100vh-260px)] lg:overflow-y-auto">
        {courses.map((course, index) => {
          const isCurrent = course.id === current.id
          const done = course.status === 'concluido'
          const locked = Boolean(course.lockedBy) && !done
          const last = index === courses.length - 1
          const certificate = done ? certificateOf(course) : null
          return (
            <li key={course.id} className="relative">
              {!last ? (
                <span aria-hidden className="absolute top-10 bottom-0 left-[22px] w-px bg-line" />
              ) : null}

              <button
                type="button"
                onClick={() => onOpenCourse(course)}
                aria-current={isCurrent ? 'step' : undefined}
                className={cn(
                  'relative flex w-full items-center gap-3 rounded-lg px-2 py-2.5 text-left transition-colors',
                  isCurrent ? 'bg-fill' : locked ? 'cursor-not-allowed opacity-60' : 'hover:bg-fill/70',
                )}
              >
                <span
                  className={cn(
                    'relative z-10 flex h-6 w-6 shrink-0 items-center justify-center rounded-full border text-[11px]',
                    done || isCurrent ? 'border-ink bg-ink text-canvas' : 'border-line bg-elevated text-muted',
                  )}
                >
                  {done ? <Check size={13} strokeWidth={2} /> : locked ? <Lock size={11} /> : index + 1}
                </span>
                <span className="min-w-0 flex-1">
                  <span className={cn('block truncate text-sm text-ink', isCurrent ? 'font-medium' : 'font-normal')}>
                    {course.title}
                  </span>
                  <span className="block text-xs text-muted">
                    {isCurrent ? `Você está aqui · ${current.summary}` : statusText(course.status, course.progress, locked)}
                  </span>
                </span>
                {!isCurrent && !locked ? <ChevronRight size={15} className="shrink-0 text-muted" /> : null}
              </button>

              {isCurrent || certificate ? (
                <div className="flex flex-col gap-2 pb-2 pl-6 sm:pl-10">
                  {isCurrent ? <div data-tour="lesson-curriculum">{children}</div> : null}
                  {certificate ? (
                    <button
                      type="button"
                      onClick={() => onCertificate(certificate)}
                      className="soaco-press inline-flex w-fit items-center gap-1.5 rounded-lg border border-line px-3 py-1.5 text-xs text-ink transition hover:bg-fill max-sm:h-10"
                    >
                      <Printer size={14} /> Imprimir certificado
                    </button>
                  ) : null}
                </div>
              ) : null}
            </li>
          )
        })}
      </ol>

      <button
        type="button"
        onClick={onOpenTrail}
        className="border-t border-line px-4 py-3.5 text-center sm:py-2.5 text-xs text-muted transition-colors hover:bg-fill hover:text-ink"
      >
        Ver a trilha completa
      </button>
    </div>
  )
}
