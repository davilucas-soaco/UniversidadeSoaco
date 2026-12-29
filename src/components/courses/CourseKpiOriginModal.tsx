import { useMemo, useState } from 'react'
import { Eye } from 'lucide-react'
import { CertificateModal } from '@/components/certificates/CertificateModal'
import { DataTable, type DataTableColumn } from '@/components/ui/DataTable'
import { Modal } from '@/components/ui/Modal'
import { useSessionUser } from '@/context/AuthContext'
import { certificateFor, type CertificateData } from '@/lib/certificate'
import type { CourseSummary } from '@/lib/courseStats'
import { formatDate, formatMinutes } from '@/lib/format'
import type { Course } from '@/types'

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
  summary,
  onClose,
  onOpenCourse,
}: {
  card: CourseKpiKey | null
  courses: Course[]
  summary: CourseSummary
  onClose: () => void
  onOpenCourse?: (course: Course) => void
}) {
  const user = useSessionUser()
  const [viewing, setViewing] = useState<CertificateData | null>(null)
  const certificates = courses.filter((course) => course.certificate?.code)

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

  const certificateColumns = useMemo<DataTableColumn<Course>[]>(
    () => [
      {
        key: 'studentName',
        header: 'Aluno',
        filterValues: () => [user.name],
        render: () => <span className="font-medium text-ink">{user.name}</span>,
      },
      {
        key: 'title',
        header: 'Curso',
        filterValues: (course) => [course.title],
        render: (course) => <span className="font-medium text-ink">{course.title}</span>,
      },
      {
        key: 'code',
        header: 'Código',
        filterValues: (course) => [course.certificate?.code ?? ''],
        render: (course) => course.certificate?.code ?? '—',
      },
      {
        key: 'issuedAt',
        header: 'Emitido em',
        filterValues: (course) => [course.certificate?.issuedAt ? formatDate(course.certificate.issuedAt) : NO_DATE],
        sortValue: (course) => dateValue(course.certificate?.issuedAt),
        emptyValues: [NO_DATE],
        render: (course) => (course.certificate?.issuedAt ? formatDate(course.certificate.issuedAt) : '—'),
      },
      {
        key: 'actions',
        header: 'Ações',
        align: 'right',
        render: (course) => {
          const certificate = certificateFor(course, user.name)
          if (!certificate) return null
          return (
            <button
              type="button"
              title="Visualizar certificado"
              aria-label={`Visualizar certificado de ${course.title}`}
              onClick={(event) => {
                event.stopPropagation()
                setViewing(certificate)
              }}
              className="rounded-lg p-2 text-muted transition hover:bg-fill hover:text-ink"
            >
              <Eye size={16} />
            </button>
          )
        },
      },
    ],
    [user.name],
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
            ? 'Nenhum certificado foi emitido ainda.'
            : `${certificates.length} ${certificates.length === 1 ? 'certificado emitido' : 'certificados emitidos'} a partir dos cursos concluídos.`,
        rows: certificates,
        columns: certificateColumns,
        empty: 'Nenhum certificado emitido.',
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
            <p className="text-sm text-muted">{content.summary}</p>
            <DataTable
              rows={content.rows}
              columns={content.columns}
              rowKey={(course) => course.id}
              search={{
                placeholder: 'Buscar curso...',
                text: (course) => `${user.name} ${course.title} ${course.category} ${course.certificate?.code ?? ''}`,
              }}
              initialSort={{ key: 'title', direction: 'asc' }}
              emptyMessage={content.empty}
              itemLabel={{ singular: 'curso', plural: 'cursos' }}
              minWidth="720px"
              dense
              onRowClick={onOpenCourse}
            />
          </div>
        ) : null}
      </Modal>
      <CertificateModal data={viewing} onClose={() => setViewing(null)} />
    </>
  )
}
