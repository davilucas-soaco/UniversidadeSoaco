import { useState } from 'react'
import { ArrowDownAZ, ArrowDownZA, ChevronDown, Search } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { CheckRow, type FilterOption, type SortDirection } from '@/components/ui/ColumnFilter'
import { Modal } from '@/components/ui/Modal'
import { cn } from '@/lib/cn'

export type SheetColumn = {
  key: string
  header: string
  sortable: boolean
  filterable: boolean
  sortLabels?: { asc: string; desc: string }
}

const SEARCH_THRESHOLD = 8

function normalize(text: string) {
  return text
    .toLocaleLowerCase('pt-BR')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
}

/** Filtros e ordenação da DataTable no celular, onde não há cabeçalho de coluna para tocar. */
export function DataTableSheet({
  open,
  onClose,
  columns,
  sort,
  onSort,
  filters,
  optionsFor,
  onFilter,
  onClear,
  resultLabel,
}: {
  open: boolean
  onClose: () => void
  columns: SheetColumn[]
  sort: { key: string; direction: SortDirection } | null
  onSort: (sort: { key: string; direction: SortDirection }) => void
  filters: Record<string, Set<string>>
  optionsFor: (key: string) => FilterOption[]
  onFilter: (key: string, selected: Set<string> | null) => void
  onClear: () => void
  resultLabel: string
}) {
  const [expanded, setExpanded] = useState<string | null>(null)
  const sortable = columns.filter((column) => column.sortable)
  const filterable = columns.filter((column) => column.filterable)
  const sorted = sortable.find((column) => column.key === sort?.key)
  const activeCount = Object.keys(filters).length

  return (
    <Modal open={open} title="Filtrar e ordenar" onClose={onClose}>
      <div className="flex flex-col gap-6">
        {sortable.length > 0 ? (
          <section className="flex flex-col gap-2.5">
            <h3 className="font-display text-xs font-semibold text-muted">Ordenar por</h3>
            <div className="relative">
              <select
                aria-label="Ordenar por"
                value={sorted?.key ?? ''}
                onChange={(event) => onSort({ key: event.target.value, direction: 'asc' })}
                className="h-12 w-full appearance-none rounded-xl border border-line bg-surface pr-10 pl-4 text-ink"
              >
                {sorted ? null : <option value="">Escolha uma coluna</option>}
                {sortable.map((column) => (
                  <option key={column.key} value={column.key}>
                    {column.header}
                  </option>
                ))}
              </select>
              <ChevronDown size={18} className="pointer-events-none absolute top-1/2 right-3.5 -translate-y-1/2 text-muted" />
            </div>
            {sorted ? (
              <div className="grid grid-cols-2 gap-2">
                {(['asc', 'desc'] as const).map((direction) => {
                  const active = sort?.direction === direction
                  const label = sorted.sortLabels?.[direction] ?? (direction === 'asc' ? 'De A a Z' : 'De Z a A')
                  return (
                    <button
                      key={direction}
                      type="button"
                      aria-pressed={active}
                      onClick={() => onSort({ key: sorted.key, direction })}
                      className={cn(
                        'soaco-press flex min-h-12 items-center gap-2 rounded-xl border px-3 py-2 text-left text-xs font-medium',
                        active ? 'border-accent bg-accent/10 text-accent' : 'border-line bg-surface text-ink',
                      )}
                    >
                      {direction === 'asc' ? <ArrowDownAZ size={17} className="shrink-0" /> : <ArrowDownZA size={17} className="shrink-0" />}
                      {label}
                    </button>
                  )
                })}
              </div>
            ) : null}
          </section>
        ) : null}

        {filterable.length > 0 ? (
          <section className="flex flex-col gap-2.5">
            <h3 className="font-display text-xs font-semibold text-muted">Filtrar por</h3>
            <div className="divide-y divide-line overflow-hidden rounded-xl border border-line">
              {filterable.map((column) => (
                <FilterGroup
                  key={column.key}
                  column={column}
                  open={expanded === column.key}
                  onToggle={() => setExpanded((current) => (current === column.key ? null : column.key))}
                  selected={filters[column.key] ?? null}
                  optionsFor={optionsFor}
                  onFilter={onFilter}
                />
              ))}
            </div>
          </section>
        ) : null}
      </div>

      <div className="soaco-actions mt-6 flex justify-end gap-2">
        <Button variant="outline" onClick={onClear} disabled={activeCount === 0}>
          Limpar filtros
        </Button>
        <Button onClick={onClose}>{resultLabel}</Button>
      </div>
    </Modal>
  )
}

function FilterGroup({
  column,
  open,
  onToggle,
  selected,
  optionsFor,
  onFilter,
}: {
  column: SheetColumn
  open: boolean
  onToggle: () => void
  selected: Set<string> | null
  optionsFor: (key: string) => FilterOption[]
  onFilter: (key: string, selected: Set<string> | null) => void
}) {
  const [query, setQuery] = useState('')
  const available = open ? optionsFor(column.key) : []
  // Um valor escolhido continua visível mesmo quando outro filtro o deixa sem registros.
  const missing = [...(selected ?? [])].filter((value) => !available.some((option) => option.value === value))
  const options = open ? [...available, ...missing.map((value) => ({ value, count: 0 }))] : []
  const term = normalize(query.trim())
  const visible = term ? options.filter((option) => normalize(option.value).includes(term)) : options

  const toggleValue = (value: string) => {
    const next = new Set(selected ?? [])
    if (next.has(value)) next.delete(value)
    else next.add(value)
    onFilter(column.key, next.size > 0 ? next : null)
  }

  return (
    <div>
      <button
        type="button"
        aria-expanded={open}
        onClick={onToggle}
        className="flex min-h-13 w-full items-center gap-3 px-4 py-2.5 text-left active:bg-fill"
      >
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-medium text-ink">{column.header}</span>
          <span className={cn('block truncate text-xs', selected ? 'text-accent' : 'text-muted')}>
            {selected ? [...selected].join(', ') : 'Todos'}
          </span>
        </span>
        <ChevronDown size={18} className={cn('shrink-0 text-muted transition-transform', open && 'rotate-180')} />
      </button>
      {open ? (
        <div className="border-t border-line bg-surface/60 px-2 py-2">
          {options.length > SEARCH_THRESHOLD ? (
            <label className="mx-1 mb-1.5 flex items-center gap-2 rounded-lg border border-line bg-elevated px-3 py-2">
              <Search size={16} className="shrink-0 text-muted" />
              <input
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Pesquisar"
                aria-label={`Pesquisar em ${column.header}`}
                className="w-full min-w-0 bg-transparent text-ink placeholder:text-muted focus:outline-none"
              />
            </label>
          ) : null}
          {visible.length === 0 ? (
            <p className="px-3 py-3 text-center text-xs text-muted">Nenhum valor encontrado.</p>
          ) : (
            visible.map((option) => (
              <CheckRow
                key={option.value}
                large
                checked={selected?.has(option.value) ?? false}
                onToggle={() => toggleValue(option.value)}
                label={option.value}
                count={option.count}
              />
            ))
          )}
        </div>
      ) : null}
    </div>
  )
}
