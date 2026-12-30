import { useMemo } from 'react'
import { CourseKpiOriginModal, type CourseKpiKey } from '@/components/courses/CourseKpiOriginModal'
import { DataTable, type DataTableColumn } from '@/components/ui/DataTable'
import { Modal } from '@/components/ui/Modal'
import type { CourseSummary } from '@/lib/courseStats'
import { formatDate } from '@/lib/format'
import type { Course, DashboardData, PerformanceSource } from '@/types'

export type DashboardKpiKey = 'points' | 'completed' | 'progress' | 'pending'

const NO_COURSE = '(Sem curso)'

const courseCard: Record<Exclude<DashboardKpiKey, 'points'>, CourseKpiKey> = {
  completed: 'concluidos',
  progress: 'em_andamento',
  pending: 'nao_iniciados',
}

export function DashboardKpiOriginModal({
  card,
  courses,
  summary,
  dashboard,
  onClose,
  onOpenCourse,
}: {
  card: DashboardKpiKey | null
  courses: Course[]
  summary: CourseSummary
  dashboard: DashboardData
  onClose: () => void
  onOpenCourse?: (course: Course) => void
}) {
  const pointColumns = useMemo<DataTableColumn<PerformanceSource>[]>(
    () => [
      {
        key: 'createdAt',
        header: 'Data',
        filterValues: (row) => [formatDate(row.createdAt)],
        sortValue: (row) => new Date(row.createdAt).getTime(),
        sortLabels: { asc: 'Mais antiga primeiro', desc: 'Mais recente primeiro' },
        render: (row) => formatDate(row.createdAt),
      },
      {
        key: 'reason',
        header: 'Motivo',
        mobile: 'title',
        filterValues: (row) => [row.reason],
        render: (row) => row.reason,
      },
      {
        key: 'courseTitle',
        header: 'Curso',
        filterValues: (row) => [row.courseTitle?.trim() ? row.courseTitle : NO_COURSE],
        emptyValues: [NO_COURSE],
        render: (row) => row.courseTitle?.trim() || NO_COURSE,
      },
      {
        key: 'points',
        header: 'Pontos',
        align: 'right',
        filterValues: (row) => [`${row.points}`],
        sortValue: (row) => row.points,
        render: (row) => `${row.points} pts`,
      },
    ],
    [],
  )

  if (card === 'completed' || card === 'progress' || card === 'pending') {
    return (
      <CourseKpiOriginModal
        card={courseCard[card]}
        courses={courses}
        summary={summary}
        onClose={onClose}
        onOpenCourse={onOpenCourse}
      />
    )
  }

  const points = dashboard.pointSources ?? []
  const pointTotal = points.reduce((sum, row) => sum + row.points, 0)

  return (
    <Modal open={card === 'points'} title="Pontuação" onClose={onClose} width="max-w-5xl">
      <div className="flex flex-col gap-4">
        <p className="text-sm text-muted">
          {points.length === 0
            ? 'Ainda não há lançamento de pontos.'
            : `A pontuação acumulada soma ${pointTotal} pts em ${points.length} ${points.length === 1 ? 'lançamento' : 'lançamentos'}. Neste mês entraram ${dashboard.monthPoints} pts.`}
        </p>
        <DataTable
          rows={points}
          columns={pointColumns}
          rowKey={(row) => row.id}
          search={{
            placeholder: 'Buscar lançamento...',
            text: (row) => `${row.reason} ${row.courseTitle ?? ''}`,
          }}
          initialSort={{ key: 'createdAt', direction: 'desc' }}
          emptyMessage="Nenhum lançamento de pontos."
          itemLabel={{ singular: 'lançamento', plural: 'lançamentos' }}
          minWidth="720px"
          dense
        />
      </div>
    </Modal>
  )
}
