import { useMemo } from 'react'
import { DataTable, type DataTableColumn } from '@/components/ui/DataTable'
import { Modal } from '@/components/ui/Modal'
import { formatDate } from '@/lib/format'
import type { PerformanceSource } from '@/types'

const NO_COURSE = '(Sem curso)'

export function PerformanceSourceModal({
  open,
  title,
  rows,
  showUser,
  onClose,
}: {
  open: boolean
  title: string
  rows: PerformanceSource[]
  showUser: boolean
  onClose: () => void
}) {
  const columns = useMemo<DataTableColumn<PerformanceSource>[]>(() => {
    const list: DataTableColumn<PerformanceSource>[] = []
    if (showUser) {
      list.push({
        key: 'userName',
        header: 'Colaborador',
        filterValues: (row) => [row.userName],
        render: (row) => <span className="font-medium text-ink">{row.userName}</span>,
      })
    }
    list.push(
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
        mobile: showUser ? undefined : 'title',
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
    )
    return list
  }, [showUser])

  return (
    <Modal open={open} title={title} onClose={onClose} width="max-w-3xl">
      <DataTable
        rows={rows}
        columns={columns}
        rowKey={(row) => row.id}
        search={{
          placeholder: 'Buscar lançamento...',
          text: (row) => `${row.userName} ${row.reason} ${row.courseTitle ?? ''}`,
        }}
        initialSort={{ key: 'createdAt', direction: 'desc' }}
        emptyMessage="Nenhum lançamento de pontos neste período."
        itemLabel={{ singular: 'lançamento', plural: 'lançamentos' }}
      />
    </Modal>
  )
}
