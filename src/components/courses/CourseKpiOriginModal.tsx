import { useMemo, useState } from 'react'
import { Eye } from 'lucide-react'
import { CertificateModal } from '@/components/certificates/CertificateModal'
import { AmigacoPose } from '@/components/ui/AmigacoPose'
import { DataTable, type DataTableColumn } from '@/components/ui/DataTable'
import { Modal } from '@/components/ui/Modal'
import { useSessionUser } from '@/context/AuthContext'
import { certificateFor, trailCertificateFor, type CertificateData } from '@/lib/certificate'
import type { CourseSummary } from '@/lib/courseStats'
import { formatDate, formatMinutes } from '@/lib/format'
import type { Course, LearnerTrail } from '@/types'

type UserCertificateRow = {
  id: string
  kind: 'Curso' | 'Trilha'
  title: string
  category: string
  code: string
  issuedAt: string
  certificate: CertificateData
}

export type CourseKpiKey = 'em_andamento' | 'nao_iniciados' | 'certificados' | 'meta' | 'concluidos'

const NO_DATE = 'Sem data'
const STATUS_LABEL: Record<Course['status'], string> = {
  em_andamento: 'Em andamento',
  pendente: 'Não iniciado',
  concluido: 'Concluído',
}

function remainingMinutes(course: Course) {
  return Math.round(course.durationHours * 60 * (1 - course.progress / 100))
}

function studiedHours(course: Course) {
  return Math.round(course.durationHours * course.progress) / 100
}

function originLabel(course: Course) {
  const via = course.assignedVia ?? []
  const parts: string[] = []
  if (via.includes('usuario')) parts.push('Destinado a você')
  if (via.includes('classe')) parts.push('Destinado pela classe')
  if (course.lockedBy) parts.push(`Trilha ${course.lockedBy.trailTitle}`)
  return parts.join(' · ') || 'Destinado a você'
}

function dateValue(iso?: string) {
  return iso ? new Date(iso.length === 10 ? `${iso}T12:00:00` : iso).getTime() : 0
}

export function CourseKpiOriginModal({
  card,
  courses,
  trails = [],
  summary,
  onClose,
  onOpenCourse,
}: {
  card: CourseKpiKey | null
  courses: Course[]
  trails?: LearnerTrail[]
  summary: CourseSummary
  onClose: () => void
  onOpenCourse?: (course: Course) => void
}) {
  const user = useSessionUser()
  const [viewing, setViewing] = useState<CertificateData | null>(null)
  const certificates = useMemo<UserCertificateRow[]>(() => {
    const courseRows = courses.flatMap((course) => {
      const certificate = certificateFor(course, user.name)
      if (!certificate) return []
      return [{
        id: `curso:${course.id}`,
        kind: 'Curso' as const,
        title: course.title,
        category: course.category,
        code: certificate.code,
        issuedAt: certificate.issuedAt,
        certificate,
      }]
    })
    const trailRows = trails.flatMap((trail) => {
      const certificate = trailCertificateFor(trail, user.name)
      if (!certificate) return []
      return [{
        id: `trilha:${trail.id}`,
        kind: 'Trilha' as const,
        title: trail.title,
        category: 'Trilha',
        code: certificate.code,
        issuedAt: certificate.issuedAt,
        certificate,
      }]
    })
    return [...courseRows, ...trailRows]
  }, [courses, trails, user.name])

  const close = () => {
    setViewing(null)
    onClose()
  }

  const courseColumns = useMemo<DataTableColumn<Course>[]>(
    () => [
      {
        key: 'title',
        header: 'Curso',
        filterValues: (course) => [course.title],
        render: (course) => <span className="font-medium text-ink">{course.title}</span>,
      },
      {
        key: 'category',
        header: 'Categoria',
        filterValues: (course) => [course.category],
        render: (course) => course.category,
      },
      {
        key: 'status',
        header: 'Situação',
        filterValues: (course) => [STATUS_LABEL[course.status]],
        render: (course) => STATUS_LABEL[course.status],
      },
      {
        key: 'progress',
        header: 'Progresso',
        filterValues: (course) => [`${course.progress}%`],
        sortValue: (course) => course.progress,
        render: (course) => `${course.progress}%`,
      },
      {
        key: 'duration',
        header: 'Carga',
        filterValues: (course) => [formatMinutes(Math.round(course.durationHours * 60))],
        sortValue: (course) => course.durationHours,
        render: (course) => formatMinutes(Math.round(course.durationHours * 60)),
      },
    ],
    [],
  )

  const inProgressColumns = useMemo<DataTableColumn<Course>[]>(
    () => [
      ...courseColumns,
      {
        key: 'remaining',
        header: 'Tempo restante',
        filterValues: (course) => [formatMinutes(remainingMinutes(course))],
        sortValue: (course) => remainingMinutes(course),
        render: (course) => formatMinutes(remainingMinutes(course)),
      },
      {
        key: 'lastAccessAt',
        header: 'Último acesso',
        filterValues: (course) => [course.lastAccessAt ? formatDate(course.lastAccessAt) : NO_DATE],
        sortValue: (course) => dateValue(course.lastAccessAt),
        emptyValues: [NO_DATE],
        render: (course) => (course.lastAccessAt ? formatDate(course.lastAccessAt) : '—'),
      },
    ],
    [courseColumns],
  )

  const pendingColumns = useMemo<DataTableColumn<Course>[]>(
    () => [
      ...courseColumns.filter((column) => column.key !== 'progress'),
      {
        key: 'origin',
        header: 'Origem',
        filterValues: (course) => [originLabel(course)],
        render: (course) => originLabel(course),
      },
      {
        key: 'assignedAt',
        header: 'Destinado em',
        filterValues: (course) => [course.assignedAt ? formatDate(course.assignedAt) : NO_DATE],
        sortValue: (course) => dateValue(course.assignedAt),
        emptyValues: [NO_DATE],
        render: (course) => (course.assignedAt ? formatDate(course.assignedAt) : '—'),
      },
    ],
    [courseColumns],
  )

  const goalColumns = useMemo<DataTableColumn<Course>[]>(
    () => [
      ...courseColumns,
      {
        key: 'studied',
        header: 'Horas estudadas',
        filterValues: (course) => [`${studiedHours(course).toFixed(2).replace('.', ',')}h`],
        sortValue: (course) => studiedHours(course),
        render: (course) => `${studiedHours(course).toFixed(2).replace('.', ',')}h`,
      },
    ],
    [courseColumns],
  )

  const certificateColumns = useMemo<DataTableColumn<UserCertificateRow>[]>(
    () => [
      {
        key: 'kind',
        header: 'Tipo',
        filterValues: (row) => [row.kind],
        render: (row) => row.kind,
      },
      {
        key: 'title',
        header: 'Título',
        mobile: 'title',
        filterValues: (row) => [row.title],
        render: (row) => <span className="font-medium text-ink">{row.title}</span>,
      },
      {
        key: 'category',
        header: 'Categoria',
        filterValues: (row) => [row.category],
        render: (row) => row.category,
      },
      {
        key: 'code',
        header: 'Código',
        filterValues: (row) => [row.code],
        render: (row) => row.code,
      },
      {
        key: 'issuedAt',
        header: 'Emitido em',
        filterValues: (row) => [formatDate(row.issuedAt)],
        sortValue: (row) => dateValue(row.issuedAt),
        render: (row) => formatDate(row.issuedAt),
      },
      {
        key: 'actions',
        header: 'Ações',
        mobile: 'inline',
        align: 'right',
        render: (row) => (
          <button
            type="button"
            title="Visualizar certificado"
            aria-label={`Visualizar certificado de ${row.title}`}
            onClick={(event) => {
              event.stopPropagation()
              setViewing(row.certificate)
            }}
            className="rounded-lg p-2 text-muted transition hover:bg-fill hover:text-ink"
          >
            <Eye size={16} />
          </button>
        ),
      },
    ],
    [],
  )

  const content = (() => {
    if (card === 'em_andamento') {
      const minutes = summary.inProgress.reduce((sum, course) => sum + remainingMinutes(course), 0)
      return {
        title: 'Em andamento',
        summary:
          summary.inProgress.length === 0
            ? 'Nenhum curso foi iniciado e ainda está em aberto. Cursos destinados e ainda não começados aparecem em Não iniciados.'
            : `${summary.inProgress.length} ${summary.inProgress.length === 1 ? 'curso já iniciado e ainda não concluído' : 'cursos já iniciados e ainda não concluídos'}. O tempo restante soma ${formatMinutes(minutes)}.`,
        rows: summary.inProgress,
        columns: inProgressColumns,
        empty: 'Nenhum curso em andamento.',
      }
    }
    if (card === 'nao_iniciados') {
      return {
        title: 'Não iniciados',
        summary:
          summary.pending.length === 0
            ? 'Não há curso destinado a você sem início.'
            : `${summary.pending.length} ${summary.pending.length === 1 ? 'curso destinado ainda não foi iniciado' : 'cursos destinados ainda não foram iniciados'}.`,
        rows: summary.pending,
        columns: pendingColumns,
        empty: 'Nenhum curso destinado sem início.',
      }
    }
    if (card === 'certificados') {
      return {
        title: 'Certificados',
        summary:
          certificates.length === 0
            ? 'Você ainda não tem certificado emitido.'
            : `${certificates.length} ${certificates.length === 1 ? 'certificado emitido para você' : 'certificados emitidos para você'}.`,
        rows: certificates,
        columns: certificateColumns,
        empty: 'Nenhum certificado emitido para você.',
      }
    }
    if (card === 'meta') {
      return {
        title: 'Meta anual',
        summary: `A meta é 100% da carga dos cursos destinados: ${summary.studiedHours}h estudadas de ${summary.targetHours}h, ou ${summary.goalPercent}%. Cada linha mostra a carga do curso multiplicada pelo progresso.`,
        rows: courses,
        columns: goalColumns,
        empty: 'Nenhum curso destinado a você.',
      }
    }
    if (card === 'concluidos') {
      return {
        title: 'Cursos concluídos',
        summary: `${summary.completed.length} de ${summary.total} cursos destinados foram concluídos.`,
        rows: summary.completed,
        columns: courseColumns,
        empty: 'Nenhum curso concluído.',
      }
    }
    return null
  })()

  return (
    <>
      <Modal open={Boolean(card) && viewing === null} title={content?.title ?? 'Indicador'} onClose={close} width="max-w-5xl">
        {content ? (
          <div className="flex flex-col gap-4">
            {card === 'certificados' ? (
              <div className="flex items-center gap-4 overflow-hidden rounded-xl border border-line bg-fill pl-4">
                <p className="flex-1 py-3 text-sm text-muted">{content.summary}</p>
                <AmigacoPose pose="certificado" className="mr-3 mt-2 h-16 shrink-0 self-end object-bottom" />
              </div>
            ) : (
              <p className="text-sm text-muted">{content.summary}</p>
            )}
            {card === 'certificados' ? (
              <DataTable
                rows={certificates}
                columns={certificateColumns}
                rowKey={(row) => row.id}
                search={{
                  placeholder: 'Buscar certificado...',
                  text: (row) => `${row.title} ${row.category} ${row.code}`,
                }}
                initialSort={{ key: 'issuedAt', direction: 'desc' }}
                emptyMessage="Nenhum certificado emitido para você."
                itemLabel={{ singular: 'certificado', plural: 'certificados' }}
                minWidth="720px"
                dense
              />
            ) : (
              <DataTable
                rows={content.rows as Course[]}
                columns={content.columns as DataTableColumn<Course>[]}
                rowKey={(course) => course.id}
                search={{
                  placeholder: 'Buscar curso...',
                  text: (course) => `${course.title} ${course.category}`,
                }}
                initialSort={{ key: 'title', direction: 'asc' }}
                emptyMessage={content.empty}
                itemLabel={{ singular: 'curso', plural: 'cursos' }}
                minWidth="720px"
                dense
                onRowClick={onOpenCourse}
              />
            )}
          </div>
        ) : null}
      </Modal>
      <CertificateModal data={viewing} onClose={() => setViewing(null)} />
    </>
  )
}
