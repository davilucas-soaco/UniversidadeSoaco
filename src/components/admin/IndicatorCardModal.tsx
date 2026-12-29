import { useMemo, useState } from 'react'
import { Eye } from 'lucide-react'
import { CertificateModal } from '@/components/certificates/CertificateModal'
import { DataTable, type DataTableColumn } from '@/components/ui/DataTable'
import { Modal } from '@/components/ui/Modal'
import type { AdminIndicators } from '@/lib/adminApi'
import type { CertificateData } from '@/lib/certificate'
import { formatDate, formatPercent } from '@/lib/format'

const NO_CATEGORY = '(Sem categoria)'
const NO_COMMENT = '(Sem comentário)'
const NO_DATE = '(Sem data)'

export type IndicatorCardKey = 'concluido' | 'emAndamento' | 'semInicio' | 'provas' | 'avaliacao' | 'certificados'

const STATUS_LABEL: Record<string, string> = {
  concluido: 'Concluído',
  em_andamento: 'Em andamento',
  pendente: 'Sem início',
}

function statusLabel(status: string) {
  return STATUS_LABEL[status] ?? status
}

function categoryLabel(value: string) {
  return value.trim() ? value : NO_CATEGORY
}

export function IndicatorCardModal({
  card,
  engagedId,
  data,
  onClose,
}: {
  card: IndicatorCardKey | null
  engagedId?: string | null
  data: AdminIndicators
  onClose: () => void
}) {
  const [viewing, setViewing] = useState<CertificateData | null>(null)

  const closeList = () => {
    setViewing(null)
    onClose()
  }
  const assignmentColumns = useMemo<DataTableColumn<AdminIndicators['assignments'][number]>[]>(
    () => [
      {
        key: 'userName',
        header: 'Colaborador',
        filterValues: (row) => [row.userName],
        render: (row) => <span className="font-medium text-ink">{row.userName}</span>,
      },
      {
        key: 'category',
        header: 'Categoria',
        filterValues: (row) => [categoryLabel(row.category)],
        emptyValues: [NO_CATEGORY],
        render: (row) => categoryLabel(row.category),
      },
      {
        key: 'courseTitle',
        header: 'Curso',
        filterValues: (row) => [row.courseTitle],
        render: (row) => row.courseTitle,
      },
      {
        key: 'status',
        header: 'Situação',
        filterValues: (row) => [statusLabel(row.status)],
        render: (row) => statusLabel(row.status),
      },
      {
        key: 'progress',
        header: 'Progresso',
        filterValues: (row) => [`${row.progress}%`],
        sortValue: (row) => row.progress,
        render: (row) => `${row.progress}%`,
      },
      {
        key: 'completedAt',
        header: 'Conclusão',
        filterValues: (row) => [row.completedAt ? formatDate(row.completedAt) : NO_DATE],
        sortValue: (row) => (row.completedAt ? new Date(row.completedAt).getTime() : 0),
        sortLabels: { asc: 'Mais antiga primeiro', desc: 'Mais recente primeiro' },
        emptyValues: [NO_DATE],
        render: (row) => (row.completedAt ? formatDate(row.completedAt) : '—'),
      },
    ],
    [],
  )

  const notStartedColumns = useMemo<DataTableColumn<AdminIndicators['notStarted'][number]>[]>(
    () => [
      {
        key: 'userName',
        header: 'Colaborador',
        filterValues: (row) => [row.userName],
        render: (row) => <span className="font-medium text-ink">{row.userName}</span>,
      },
      {
        key: 'category',
        header: 'Categoria',
        filterValues: (row) => [categoryLabel(row.category)],
        emptyValues: [NO_CATEGORY],
        render: (row) => categoryLabel(row.category),
      },
      {
        key: 'courseTitle',
        header: 'Curso',
        filterValues: (row) => [row.courseTitle],
        render: (row) => row.courseTitle,
      },
      {
        key: 'mandatory',
        header: 'Tipo',
        filterValues: (row) => [row.mandatory ? 'Obrigatório' : 'Opcional'],
        render: (row) => (row.mandatory ? 'Obrigatório' : 'Opcional'),
      },
      {
        key: 'assignedAt',
        header: 'Destinado em',
        filterValues: (row) => [formatDate(row.assignedAt)],
        sortValue: (row) => new Date(row.assignedAt).getTime(),
        sortLabels: { asc: 'Mais antiga primeiro', desc: 'Mais recente primeiro' },
        render: (row) => formatDate(row.assignedAt),
      },
    ],
    [],
  )

  const examColumns = useMemo<DataTableColumn<AdminIndicators['exams'][number]>[]>(
    () => [
      {
        key: 'userName',
        header: 'Colaborador',
        filterValues: (row) => [row.userName],
        render: (row) => <span className="font-medium text-ink">{row.userName}</span>,
      },
      {
        key: 'category',
        header: 'Categoria',
        filterValues: (row) => [categoryLabel(row.category)],
        emptyValues: [NO_CATEGORY],
        render: (row) => categoryLabel(row.category),
      },
      {
        key: 'courseTitle',
        header: 'Curso',
        filterValues: (row) => [row.courseTitle],
        render: (row) => row.courseTitle,
      },
      {
        key: 'examTitle',
        header: 'Prova',
        filterValues: (row) => [row.examTitle],
        render: (row) => row.examTitle,
      },
      {
        key: 'score',
        header: 'Nota',
        filterValues: (row) => [`${row.score}%`],
        sortValue: (row) => row.score,
        render: (row) => `${row.score}%`,
      },
      {
        key: 'approved',
        header: 'Resultado',
        filterValues: (row) => [row.approved ? 'Aprovado' : 'Reprovado'],
        render: (row) => (row.approved ? 'Aprovado' : 'Reprovado'),
      },
      {
        key: 'takenAt',
        header: 'Data',
        filterValues: (row) => [formatDate(row.takenAt)],
        sortValue: (row) => new Date(row.takenAt).getTime(),
        sortLabels: { asc: 'Mais antiga primeiro', desc: 'Mais recente primeiro' },
        render: (row) => formatDate(row.takenAt),
      },
    ],
    [],
  )

  const ratingColumns = useMemo<DataTableColumn<AdminIndicators['ratings'][number]>[]>(
    () => [
      {
        key: 'userName',
        header: 'Colaborador',
        filterValues: (row) => [row.userName],
        render: (row) => <span className="font-medium text-ink">{row.userName}</span>,
      },
      {
        key: 'category',
        header: 'Categoria',
        filterValues: (row) => [categoryLabel(row.category)],
        emptyValues: [NO_CATEGORY],
        render: (row) => categoryLabel(row.category),
      },
      {
        key: 'courseTitle',
        header: 'Curso',
        filterValues: (row) => [row.courseTitle],
        render: (row) => row.courseTitle,
      },
      {
        key: 'rating',
        header: 'Nota',
        filterValues: (row) => [`${row.rating} ${row.rating === 1 ? 'estrela' : 'estrelas'}`],
        sortValue: (row) => row.rating,
        render: (row) => `${row.rating} ${row.rating === 1 ? 'estrela' : 'estrelas'}`,
      },
      {
        key: 'comment',
        header: 'Comentário',
        filterValues: (row) => [row.comment ?? NO_COMMENT],
        emptyValues: [NO_COMMENT],
        render: (row) => row.comment ?? NO_COMMENT,
      },
      {
        key: 'createdAt',
        header: 'Data',
        filterValues: (row) => [formatDate(row.createdAt)],
        sortValue: (row) => new Date(row.createdAt).getTime(),
        sortLabels: { asc: 'Mais antiga primeiro', desc: 'Mais recente primeiro' },
        render: (row) => formatDate(row.createdAt),
      },
    ],
    [],
  )

  const certificateColumns = useMemo<DataTableColumn<AdminIndicators['certificates'][number]>[]>(
    () => [
      {
        key: 'userName',
        header: 'Colaborador',
        filterValues: (row) => [row.userName],
        render: (row) => <span className="font-medium text-ink">{row.userName}</span>,
      },
      {
        key: 'category',
        header: 'Categoria',
        filterValues: (row) => [categoryLabel(row.category)],
        emptyValues: [NO_CATEGORY],
        render: (row) => categoryLabel(row.category),
      },
      {
        key: 'kind',
        header: 'Tipo',
        filterValues: (row) => [row.kind === 'trilha' ? 'Trilha' : 'Curso'],
        render: (row) => (row.kind === 'trilha' ? 'Trilha' : 'Curso'),
      },
      {
        key: 'title',
        header: 'Título',
        filterValues: (row) => [row.title],
        render: (row) => row.title,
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
        sortValue: (row) => new Date(row.issuedAt).getTime(),
        sortLabels: { asc: 'Mais antiga primeiro', desc: 'Mais recente primeiro' },
        render: (row) => formatDate(row.issuedAt),
      },
      {
        key: 'actions',
        header: 'Ações',
        align: 'right',
        className: 'w-px whitespace-nowrap',
        render: (row) => (
          <button
            type="button"
            title="Visualizar certificado"
            aria-label={`Visualizar certificado de ${row.userName} em ${row.title}`}
            onClick={() =>
              setViewing({
                name: row.userName,
                course: row.title,
                category: row.category,
                hours: row.hours,
                issuedAt: row.issuedAt,
                code: row.code,
                trail: row.kind === 'trilha' ? { coursesCount: row.coursesCount ?? 0 } : undefined,
              })
            }
            className="rounded-lg p-2 text-muted transition hover:bg-fill hover:text-ink"
          >
            <Eye size={16} />
          </button>
        ),
      },
    ],
    [],
  )

  const completedRows = data.assignments.filter((row) => row.status === 'concluido')
  const inProgressRows = data.assignments.filter((row) => row.status === 'em_andamento')
  const engagedStudent = engagedId ? data.engaged.find((item) => item.id === engagedId) ?? null : null
  const engagedRows = engagedStudent
    ? data.assignments.filter((row) => row.id.startsWith(`${engagedStudent.id}:`))
    : []
  const engagedCompleted = engagedRows.filter((row) => row.status === 'concluido').length
  const engagedInProgress = engagedRows.filter((row) => row.status === 'em_andamento').length
  const engagedPending = engagedRows.filter((row) => row.status === 'pendente').length

  const titles: Record<IndicatorCardKey, { title: string; summary: string }> = {
    concluido: {
      title: 'Concluído',
      summary: `${data.cards.completedCount} de ${data.cards.assignedCount} destinações concluídas.`,
    },
    emAndamento: {
      title: 'Em andamento',
      summary: `${data.status.inProgress} ${data.status.inProgress === 1 ? 'destinação em andamento' : 'destinações em andamento'}.`,
    },
    semInicio: {
      title: 'Sem início',
      summary: `${data.cards.notStartedCount} ${data.cards.notStartedCount === 1 ? 'destinação ainda não foi aberta' : 'destinações ainda não foram abertas'}.`,
    },
    provas: {
      title: 'Provas',
      summary:
        data.cards.examAverage == null
          ? 'Nenhuma tentativa no período.'
          : `Média ${data.cards.examAverage}% · ${data.cards.examApprovalRate ?? 0}% de aprovação.`,
    },
    avaliacao: {
      title: 'Avaliação',
      summary:
        data.cards.courseRating == null
          ? 'Nenhuma avaliação no período.'
          : `Média ${data.cards.courseRating.toFixed(1).replace('.', ',')} em ${data.cards.ratingCount} ${data.cards.ratingCount === 1 ? 'avaliação' : 'avaliações'}.`,
    },
    certificados: {
      title: 'Certificados',
      summary: `${data.cards.certificateCount} ${data.cards.certificateCount === 1 ? 'certificado emitido' : 'certificados emitidos'} neste recorte.`,
    },
  }

  const current = card ? titles[card] : null
  const engagedSummary = engagedStudent
    ? `Progresso médio de ${formatPercent(engagedStudent.averageProgress)} em ${engagedRows.length} ${engagedRows.length === 1 ? 'curso destinado' : 'cursos destinados'}. ${engagedCompleted} ${engagedCompleted === 1 ? 'concluído' : 'concluídos'}, ${engagedInProgress} em andamento e ${engagedPending} sem início.`
    : null

  return (
    <>
    <Modal
      open={(Boolean(card) || Boolean(engagedStudent)) && viewing === null}
      title={engagedStudent?.userName ?? current?.title ?? 'Indicador'}
      onClose={closeList}
      width="max-w-5xl"
    >
      {engagedStudent && engagedSummary ? (
        <div className="flex flex-col gap-4">
          <p className="text-sm text-muted">{engagedSummary}</p>
          <DataTable
            rows={engagedRows}
            columns={assignmentColumns}
            rowKey={(row) => row.id}
            search={{
              placeholder: 'Buscar curso ou categoria...',
              text: (row) => `${row.courseTitle} ${row.category}`,
            }}
            initialSort={{ key: 'courseTitle', direction: 'asc' }}
            emptyMessage="Nenhum curso destinado a este aluno neste recorte."
            itemLabel={{ singular: 'curso', plural: 'cursos' }}
            minWidth="720px"
            dense
          />
        </div>
      ) : null}
      {card && current && !engagedStudent ? (
        <div className="flex flex-col gap-4">
          <p className="text-sm text-muted">{current.summary}</p>
          {card === 'concluido' || card === 'emAndamento' ? (
            <DataTable
              rows={card === 'concluido' ? completedRows : inProgressRows}
              columns={assignmentColumns}
              rowKey={(row) => row.id}
              search={{
                placeholder: 'Buscar colaborador ou curso...',
                text: (row) => `${row.userName} ${row.courseTitle} ${row.category}`,
              }}
              initialSort={{ key: 'userName', direction: 'asc' }}
              emptyMessage={card === 'concluido' ? 'Nenhuma destinação concluída neste recorte.' : 'Nenhuma destinação em andamento neste recorte.'}
              itemLabel={{ singular: 'destinação', plural: 'destinações' }}
              minWidth="720px"
              dense
            />
          ) : null}
          {card === 'semInicio' ? (
            <DataTable
              rows={data.notStarted}
              columns={notStartedColumns}
              rowKey={(row) => row.id}
              search={{
                placeholder: 'Buscar colaborador ou curso...',
                text: (row) => `${row.userName} ${row.courseTitle} ${row.category}`,
              }}
              initialSort={{ key: 'userName', direction: 'asc' }}
              emptyMessage="Ninguém sem início neste recorte."
              itemLabel={{ singular: 'pendência', plural: 'pendências' }}
              minWidth="640px"
              dense
            />
          ) : null}
          {card === 'provas' ? (
            <DataTable
              rows={data.exams}
              columns={examColumns}
              rowKey={(row) => row.id}
              search={{
                placeholder: 'Buscar colaborador, curso ou prova...',
                text: (row) => `${row.userName} ${row.courseTitle} ${row.category} ${row.examTitle}`,
              }}
              initialSort={{ key: 'takenAt', direction: 'desc' }}
              emptyMessage="Nenhuma tentativa de prova neste recorte."
              itemLabel={{ singular: 'tentativa', plural: 'tentativas' }}
              minWidth="760px"
              dense
            />
          ) : null}
          {card === 'avaliacao' ? (
            <DataTable
              rows={data.ratings}
              columns={ratingColumns}
              rowKey={(row) => row.id}
              search={{
                placeholder: 'Buscar colaborador, curso ou comentário...',
                text: (row) => `${row.userName} ${row.courseTitle} ${row.category} ${row.comment ?? ''}`,
              }}
              initialSort={{ key: 'createdAt', direction: 'desc' }}
              emptyMessage="Nenhuma avaliação neste recorte."
              itemLabel={{ singular: 'avaliação', plural: 'avaliações' }}
              minWidth="760px"
              dense
            />
          ) : null}
          {card === 'certificados' ? (
            <DataTable
              rows={data.certificates}
              columns={certificateColumns}
              rowKey={(row) => row.id}
              search={{
                placeholder: 'Buscar colaborador, curso ou código...',
                text: (row) => `${row.userName} ${row.title} ${row.category} ${row.code}`,
              }}
              initialSort={{ key: 'issuedAt', direction: 'desc' }}
              emptyMessage="Nenhum certificado neste recorte."
              itemLabel={{ singular: 'certificado', plural: 'certificados' }}
              minWidth="760px"
              dense
            />
          ) : null}
        </div>
      ) : null}
    </Modal>
    <CertificateModal data={viewing} onClose={() => setViewing(null)} />
    </>
  )
}
