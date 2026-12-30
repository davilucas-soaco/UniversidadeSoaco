import { useCallback, useMemo, useState, type ReactNode } from 'react'
import { ChevronDown, FilterX, Search, SlidersHorizontal, X } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { ColumnFilter, type FilterOption, type SortDirection } from '@/components/ui/ColumnFilter'
import { DataTableSheet } from '@/components/ui/DataTableSheet'
import { useMediaQuery } from '@/hooks/useMediaQuery'
import { cn } from '@/lib/cn'

/**
 * Tabela padrão do sistema: busca, filtro por valores e ordenação em cada coluna (estilo Excel).
 * No celular cada linha vira um cartão, e o filtro e a ordenação abrem em um painel.
 * Toda tabela nova deve usar este componente — ver .cursor/rules/tabelas-datatable.mdc.
 */
export type DataTableColumn<T> = {
  key: string
  header: string
  render: (row: T) => ReactNode
  /** Valores da célula para o filtro (vários = coluna multivalorada, ex.: classes). Ausente = sem filtro. */
  filterValues?: (row: T) => string[]
  /** Valor de ordenação. Padrão: os valores do filtro unidos. Ausente nos dois = coluna não ordena. */
  sortValue?: (row: T) => string | number
  sortLabels?: { asc: string; desc: string }
  /** Ordem da lista de valores no filtro: alfabética ou pela ordenação da coluna. */
  optionOrder?: 'alpha' | 'sort-asc' | 'sort-desc'
  /** Valores "vazios" (ex.: "(Sem setor)", "Nunca"), exibidos no fim da lista do filtro. */
  emptyValues?: string[]
  align?: 'left' | 'right'
  className?: string
  /**
   * Lugar da coluna no cartão do celular: "title" (padrão da primeira coluna), "full" (linha inteira),
   * "inline" (ao lado do título, para uma ação só) ou "hidden".
   */
  mobile?: 'title' | 'full' | 'inline' | 'hidden'
}

/** Cartões exibidos por vez no celular. */
const CARDS_STEP = 20

type DataTableProps<T> = {
  rows: T[]
  columns: DataTableColumn<T>[]
  rowKey: (row: T) => string
  search?: { placeholder: string; text: (row: T) => string }
  initialSort?: { key: string; direction: SortDirection }
  /** Botões extras à direita da barra de busca. */
  actions?: ReactNode
  /** Mostra no máximo N linhas (ex.: resumos em cards). */
  limit?: number
  emptyMessage?: string
  rowClassName?: (row: T) => string | undefined
  onRowClick?: (row: T) => void
  /** Largura mínima da tabela. "0" = cabe em qualquer tela e não vira cartões no celular. */
  minWidth?: string
  /** "card" = com borda própria; "plain" = para usar dentro de outro Card. */
  variant?: 'card' | 'plain'
  /** Espaçamento reduzido para colunas estreitas (ex.: cards laterais do dashboard). */
  dense?: boolean
  itemLabel?: { singular: string; plural: string }
}

type Filters = Record<string, Set<string>>

function normalize(text: string) {
  return text
    .toLocaleLowerCase('pt-BR')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
}

function compareValues(a: string | number, b: string | number) {
  if (typeof a === 'number' && typeof b === 'number') return a - b
  return String(a).localeCompare(String(b), 'pt-BR', { numeric: true })
}

export function DataTable<T>({
  rows,
  columns,
  rowKey,
  search,
  initialSort,
  actions,
  limit,
  emptyMessage = 'Nenhum registro corresponde à busca e aos filtros.',
  rowClassName,
  onRowClick,
  minWidth = '720px',
  variant = 'card',
  dense = false,
  itemLabel = { singular: 'registro', plural: 'registros' },
}: DataTableProps<T>) {
  const cellPadding = dense ? 'px-2 py-2' : 'px-4 py-3'
  const headPadding = dense ? 'px-2 py-2' : 'px-4 py-2.5'
  const [query, setQuery] = useState('')
  const [filters, setFilters] = useState<Filters>({})
  const [sheetOpen, setSheetOpen] = useState(false)
  const [cardsShown, setCardsShown] = useState(CARDS_STEP)
  const asCards = useMediaQuery('(max-width: 767px)') && minWidth !== '0'
  const [sort, setSort] = useState<{ key: string; direction: SortDirection } | null>(initialSort ?? null)

  const columnByKey = useMemo(() => new Map(columns.map((column) => [column.key, column])), [columns])

  const sortValueOf = useCallback((column: DataTableColumn<T>, row: T) => {
    if (column.sortValue) return column.sortValue(row)
    return column.filterValues ? column.filterValues(row).join(', ') : ''
  }, [])

  const matches = useCallback(
    (row: T, except?: string) => {
      const term = normalize(query.trim())
      if (term && search && !normalize(search.text(row)).includes(term)) return false
      return Object.entries(filters).every(([key, selected]) => {
        if (key === except) return true
        const values = columnByKey.get(key)?.filterValues?.(row) ?? []
        return values.some((value) => selected.has(value))
      })
    },
    [columnByKey, filters, query, search],
  )

  const filtered = useMemo(() => {
    const result = rows.filter((row) => matches(row))
    const column = sort ? columnByKey.get(sort.key) : undefined
    if (sort && column) {
      result.sort((a, b) => {
        const order = compareValues(sortValueOf(column, a), sortValueOf(column, b))
        return sort.direction === 'asc' ? order : -order
      })
    }
    return result
  }, [columnByKey, matches, rows, sort, sortValueOf])

  /** Como no Excel: a lista de cada coluna considera os filtros das demais. */
  const optionsFor = (column: DataTableColumn<T>): FilterOption[] => {
    const entries = new Map<string, { count: number; sortValue: string | number }>()
    for (const row of rows) {
      if (!matches(row, column.key)) continue
      for (const value of column.filterValues?.(row) ?? []) {
        const entry = entries.get(value)
        entries.set(value, { count: (entry?.count ?? 0) + 1, sortValue: entry?.sortValue ?? sortValueOf(column, row) })
      }
    }
    const empty = new Set(column.emptyValues ?? [])
    const order = column.optionOrder ?? 'alpha'
    return [...entries.entries()]
      .sort(([a, ea], [b, eb]) => {
        if (empty.has(a) !== empty.has(b)) return empty.has(a) ? 1 : -1
        if (order === 'sort-asc') return compareValues(ea.sortValue, eb.sortValue)
        if (order === 'sort-desc') return compareValues(eb.sortValue, ea.sortValue)
        return compareValues(a, b)
      })
      .map(([value, entry]) => ({ value, count: entry.count }))
  }

  const setColumnFilter = (key: string, selected: Set<string> | null) =>
    setFilters((current) => {
      const next = { ...current }
      if (selected) next[key] = selected
      else delete next[key]
      return next
    })

  const activeFilters = Object.keys(filters).length
  const visible = limit ? filtered.slice(0, limit) : filtered
  const noun = (count: number) => (count === 1 ? itemLabel.singular : itemLabel.plural)
  const clearAll = () => {
    setFilters({})
    setQuery('')
  }

  const isAction = (column: DataTableColumn<T>) => !column.filterValues && !column.sortValue
  const titleColumn = columns.find((column) => column.mobile === 'title') ?? columns[0]
  const rest = columns.filter((column) => column !== titleColumn && column.mobile !== 'hidden')
  const inlineColumns = rest.filter((column) => column.mobile === 'inline')
  const actionColumns = rest.filter((column) => column.mobile !== 'inline' && isAction(column))
  const detailColumns = rest.filter((column) => column.mobile !== 'inline' && !isAction(column))
  const cards = asCards ? visible.slice(0, cardsShown) : []

  return (
    <div className={cn(variant === 'card' && 'overflow-hidden rounded-2xl border border-line bg-elevated shadow-card')}>
      <div
        data-table-toolbar
        className={cn(
          'flex flex-col gap-3 md:flex-row md:items-center',
          variant === 'card' ? 'border-b border-line p-3 md:p-4' : 'pb-4',
        )}
      >
        {search ? (
          <label className="flex min-h-11 flex-1 items-center rounded-xl border border-line bg-fill px-3 py-2 transition-colors md:min-h-0 md:px-4 focus-within:border-accent/60">
            <Search size={18} className="mr-2 shrink-0 text-muted" />
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder={search.placeholder}
              className="w-full min-w-0 bg-transparent text-sm text-ink placeholder:text-muted focus:outline-none"
            />
            {query ? (
              <button
                type="button"
                aria-label="Limpar busca"
                onClick={() => setQuery('')}
                className="-m-2 p-2 text-muted hover:text-ink"
              >
                <X size={16} />
              </button>
            ) : null}
          </label>
        ) : (
          <div className="hidden flex-1 md:block" />
        )}
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
          <p className="mr-auto text-xs whitespace-nowrap text-muted">
            {filtered.length} de {rows.length} {noun(rows.length)}
          </p>
          {asCards ? (
            <Button
              variant={activeFilters > 0 ? 'primary' : 'secondary'}
              size="sm"
              icon={<SlidersHorizontal size={15} />}
              aria-haspopup="dialog"
              onClick={() => setSheetOpen(true)}
            >
              Filtrar e ordenar{activeFilters > 0 ? ` (${activeFilters})` : ''}
            </Button>
          ) : activeFilters > 0 ? (
            <Button variant="secondary" size="sm" icon={<FilterX size={15} />} onClick={() => setFilters({})}>
              Limpar filtros ({activeFilters})
            </Button>
          ) : null}
          {actions}
        </div>
      </div>

      {asCards ? (
        <>
          {visible.length === 0 ? (
            <p className="px-4 py-10 text-center text-sm text-muted">
              {emptyMessage}{' '}
              {activeFilters > 0 || query ? (
                <button type="button" onClick={clearAll} className="font-semibold text-accent hover:underline">
                  Limpar busca e filtros
                </button>
              ) : null}
            </p>
          ) : (
            <ul className={cn('divide-y divide-line', variant === 'plain' && 'rounded-xl border border-line')}>
              {cards.map((row) => (
                <li
                  key={rowKey(row)}
                  onClick={onRowClick ? () => onRowClick(row) : undefined}
                  className={cn('px-4 py-4', onRowClick && 'cursor-pointer transition active:bg-fill', rowClassName?.(row))}
                >
                  <div className="flex items-start gap-3">
                    <div className="min-w-0 flex-1 text-sm">{titleColumn.render(row)}</div>
                    {inlineColumns.map((column) => (
                      <div key={column.key} className="soaco-card-inline shrink-0">
                        {column.render(row)}
                      </div>
                    ))}
                  </div>
                  {detailColumns.length > 0 ? (
                    <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-3">
                      {detailColumns.map((column) => (
                        <div key={column.key} className={cn('min-w-0', column.mobile === 'full' && 'col-span-2')}>
                          <dt className="text-[11px] leading-4 text-muted">{column.header}</dt>
                          <dd className="mt-0.5 text-sm break-words text-ink">{column.render(row)}</dd>
                        </div>
                      ))}
                    </dl>
                  ) : null}
                  {actionColumns.map((column) => (
                    <div key={column.key} className="soaco-card-actions mt-3">
                      {column.render(row)}
                    </div>
                  ))}
                </li>
              ))}
            </ul>
          )}
          {visible.length > cards.length ? (
            <button
              type="button"
              onClick={() => setCardsShown((current) => current + CARDS_STEP)}
              className="flex min-h-12 w-full items-center justify-center gap-2 border-t border-line text-sm font-semibold text-accent active:bg-fill"
            >
              Mostrar mais {Math.min(CARDS_STEP, visible.length - cards.length)}
              <ChevronDown size={16} />
            </button>
          ) : null}
          <DataTableSheet
            open={sheetOpen}
            onClose={() => setSheetOpen(false)}
            columns={columns
              .filter((column) => !isAction(column))
              .map((column) => ({
                key: column.key,
                header: column.header,
                sortable: true,
                filterable: Boolean(column.filterValues),
                sortLabels: column.sortLabels,
              }))}
            sort={sort}
            onSort={setSort}
            filters={filters}
            optionsFor={(key) => {
              const column = columnByKey.get(key)
              return column ? optionsFor(column) : []
            }}
            onFilter={setColumnFilter}
            onClear={() => setFilters({})}
            resultLabel={`Ver ${filtered.length} ${noun(filtered.length)}`}
          />
        </>
      ) : (
      <div className="overflow-x-auto">
        <table className="w-full text-left text-sm" style={{ minWidth }}>
          <thead>
            <tr className="text-[11px] text-muted">
              {columns.map((column) => {
                const sortable = Boolean(column.sortValue || column.filterValues)
                return (
                  <th
                    key={column.key}
                    className={cn(headPadding, 'font-semibold', column.align === 'right' && 'text-right')}
                  >
                    {column.filterValues ? (
                      <ColumnFilter
                        label={column.header}
                        options={optionsFor(column)}
                        selected={filters[column.key] ?? null}
                        onChange={(selected) => setColumnFilter(column.key, selected)}
                        sort={sort?.key === column.key ? sort.direction : null}
                        onSort={(direction) => setSort({ key: column.key, direction })}
                        sortLabels={column.sortLabels}
                        align={column.align}
                      />
                    ) : sortable ? (
                      <button
                        type="button"
                        onClick={() =>
                          setSort({
                            key: column.key,
                            direction: sort?.key === column.key && sort.direction === 'asc' ? 'desc' : 'asc',
                          })
                        }
                        className="font-semibold tracking-wider uppercase hover:text-ink"
                      >
                        {column.header}
                      </button>
                    ) : (
                      <span className="tracking-wider uppercase">{column.header}</span>
                    )}
                  </th>
                )
              })}
            </tr>
          </thead>
          <tbody>
            {visible.length === 0 ? (
              <tr className="border-t border-line/80">
                <td colSpan={columns.length} className="px-4 py-10 text-center text-sm text-muted">
                  {emptyMessage}{' '}
                  {activeFilters > 0 || query ? (
                    <button type="button" onClick={clearAll} className="font-semibold text-accent hover:underline">
                      Limpar busca e filtros
                    </button>
                  ) : null}
                </td>
              </tr>
            ) : null}
            {visible.map((row) => (
              <tr
                key={rowKey(row)}
                onClick={onRowClick ? () => onRowClick(row) : undefined}
                className={cn(
                  'border-t border-line/80',
                  onRowClick && 'cursor-pointer transition hover:bg-fill/60',
                  rowClassName?.(row),
                )}
              >
                {columns.map((column) => (
                  <td
                    key={column.key}
                    className={cn(cellPadding, column.align === 'right' && 'text-right', column.className)}
                  >
                    {column.render(row)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      )}
      {limit && filtered.length > limit ? (
        <p className={cn('text-xs text-muted', variant === 'card' ? 'border-t border-line px-4 py-3' : 'pt-3')}>
          Mostrando os primeiros {limit} de {filtered.length} {noun(filtered.length)}.
        </p>
      ) : null}
    </div>
  )
}
