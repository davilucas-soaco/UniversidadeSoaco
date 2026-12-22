import { useMemo, useState } from 'react'
import { Building2, Route, Search, UserRound, UsersRound } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Modal } from '@/components/ui/Modal'
import type { AudienceDestination, AudienceDestinationKind } from '@/lib/audience'

const groups: { kind: AudienceDestinationKind; label: string; icon: typeof UsersRound }[] = [
  { kind: 'class', label: 'Classes', icon: UsersRound },
  { kind: 'sector', label: 'Setores', icon: Building2 },
  { kind: 'user', label: 'Colaboradores', icon: UserRound },
  { kind: 'trail', label: 'Trilhas', icon: Route },
]

function normalize(text: string) {
  return text
    .toLocaleLowerCase('pt-BR')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
}

/** Célula da coluna Destinado a: só o ícone que abre a lista completa. */
export function AudienceDestinationsCell({
  destinations,
  itemTitle,
  onView,
}: {
  destinations: AudienceDestination[]
  itemTitle: string
  onView: () => void
}) {
  if (destinations.length === 0) {
    return (
      <span className="rounded-full border border-line bg-fill px-2.5 py-1 text-[11px] font-semibold whitespace-nowrap text-muted">
        Não atribuído
      </span>
    )
  }

  return (
    <button
      type="button"
      title="Ver destinações"
      aria-label={`Ver destinações de ${itemTitle}`}
      onClick={onView}
      className="rounded-lg p-2 text-muted transition hover:bg-fill hover:text-ink"
    >
      <UsersRound size={16} />
    </button>
  )
}

/** Lista completa de para quem o curso ou a trilha foi destinado. */
export function AudienceDestinationsModal({
  open,
  title,
  kind,
  destinations,
  onClose,
}: {
  open: boolean
  title: string
  kind: 'course' | 'trail'
  destinations: AudienceDestination[]
  onClose: () => void
}) {
  const [query, setQuery] = useState('')
  const ofNoun = kind === 'trail' ? 'desta trilha' : 'deste curso'
  const thisNoun = kind === 'trail' ? 'Esta trilha' : 'Este curso'
  const term = normalize(query.trim())
  const visible = term ? destinations.filter((item) => normalize(`${item.label} ${item.name}`).includes(term)) : destinations
  const grouped = useMemo(
    () =>
      groups
        .map((group) => ({ ...group, items: visible.filter((item) => item.kind === group.kind) }))
        .filter((group) => group.items.length > 0),
    [visible],
  )
  const showSearch = destinations.length > 6
  const close = () => {
    setQuery('')
    onClose()
  }

  return (
    <Modal open={open} title={`Destinações de ${title}`} onClose={close} width="max-w-lg">
      <p className="text-sm text-muted">
        {destinations.length === 0
          ? `${thisNoun} ainda não foi destinada a ninguém.`
          : `${destinations.length} destinaç${destinations.length === 1 ? 'ão' : 'ões'} ${ofNoun}.`}
      </p>

      {showSearch ? (
        <label className="mt-4 flex items-center rounded-xl border border-line bg-fill px-4 py-2 transition-colors focus-within:border-accent/60">
          <Search size={16} className="mr-2 text-muted" />
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Buscar destinação..."
            className="w-full bg-transparent text-sm text-ink placeholder:text-muted/60 focus:outline-none"
          />
        </label>
      ) : null}

      {grouped.length === 0 ? (
        <p className="mt-6 text-center text-sm text-muted">Nenhuma destinação corresponde à busca.</p>
      ) : (
        <div className="mt-4 flex flex-col gap-4">
          {grouped.map((group) => {
            const Icon = group.icon
            return (
              <section key={group.kind}>
                <p className="mb-2 flex items-center gap-1.5 font-display text-[11px] font-semibold tracking-widest text-muted uppercase">
                  <Icon size={13} className="text-accent" />
                  {group.label}
                  <span className="font-medium tracking-normal text-muted/80 normal-case">· {group.items.length}</span>
                </p>
                <ul className="flex flex-col divide-y divide-line overflow-hidden rounded-xl border border-line">
                  {group.items.map((item) => (
                    <li key={item.key} className="flex items-center gap-3 px-3 py-2.5">
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-fill text-accent">
                        <Icon size={15} />
                      </span>
                      <span className="min-w-0 truncate text-sm font-medium text-ink">{item.name}</span>
                    </li>
                  ))}
                </ul>
              </section>
            )
          })}
        </div>
      )}

      <div className="mt-6 flex justify-end">
        <Button variant="outline" onClick={close}>
          Fechar
        </Button>
      </div>
    </Modal>
  )
}
