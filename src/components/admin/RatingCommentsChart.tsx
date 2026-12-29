import { useMemo, useState } from 'react'
import { Pause, Play, Star } from 'lucide-react'
import { Avatar } from '@/components/ui/Avatar'
import { Card } from '@/components/ui/Card'
import { Modal } from '@/components/ui/Modal'
import type { AdminIndicators } from '@/lib/adminApi'
import { cn } from '@/lib/cn'
import { formatDate, formatNumber, initialsFrom, timeAgo } from '@/lib/format'
import { prefersReducedMotion } from '@/lib/physics'

type Comment = AdminIndicators['comments'][number]

function Stars({ value, size = 12 }: { value: number; size?: number }) {
  return (
    <span className="inline-flex items-center gap-0.5 text-accent-2" aria-hidden="true">
      {[1, 2, 3, 4, 5].map((star) => (
        <Star key={star} size={size} fill={star <= Math.round(value) ? 'currentColor' : 'transparent'} />
      ))}
    </span>
  )
}

function truncate(value: string, size = 78) {
  return value.length > size ? `${value.slice(0, size - 1)}…` : value
}

function CommentChip({
  item,
  flying,
  onOpen,
}: {
  item: Comment
  flying?: boolean
  onOpen: (item: Comment) => void
}) {
  return (
    <button
      type="button"
      onClick={() => onOpen(item)}
      className={cn(
        'soaco-comment-chip soaco-press rounded-2xl border border-line bg-elevated px-3 py-2 text-left shadow-float',
        flying ? 'pointer-events-auto w-[min(240px,72vw)]' : 'w-full',
      )}
      aria-label={`Ver avaliação de ${item.author} sobre ${item.courseTitle}`}
    >
      <div className="mb-1 flex items-center justify-between gap-2">
        <Stars value={item.rating} />
        <span className="truncate text-[10px] text-muted">{item.courseTitle}</span>
      </div>
      <p className="text-xs leading-4 text-ink">“{flying ? truncate(item.comment) : item.comment}”</p>
      <p className="mt-1 truncate text-[10px] font-medium text-muted">{item.author}</p>
    </button>
  )
}

function CommentDetail({ item }: { item: Comment }) {
  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <Avatar name={item.author} initials={initialsFrom(item.author)} size="md" />
          <div className="min-w-0">
            <p className="truncate font-display text-sm font-semibold text-ink">{item.author}</p>
            <p className="truncate text-xs text-muted">
              {item.role}
              {item.sectorName && item.role !== item.sectorName ? ` · ${item.sectorName}` : ''}
            </p>
          </div>
        </div>
        <div className="shrink-0 text-right">
          <Stars value={item.rating} size={16} />
          <p className="mt-1 text-[11px] text-muted">
            {item.rating} {item.rating === 1 ? 'estrela' : 'estrelas'}
          </p>
        </div>
      </div>

      <div className="rounded-xl border border-line bg-fill/70 px-3 py-2.5">
        <p className="font-display text-sm font-semibold text-ink">{item.courseTitle}</p>
        {item.category ? <p className="mt-0.5 text-xs text-muted">{item.category}</p> : null}
      </div>

      <blockquote className="text-sm leading-6 text-ink">“{item.comment}”</blockquote>

      <p className="text-xs text-muted">
        {timeAgo(item.createdAt)} · {formatDate(item.createdAt)}
      </p>
    </div>
  )
}

export function RatingCommentsChart({ data }: { data: AdminIndicators }) {
  const reducedMotion = prefersReducedMotion()
  const [paused, setPaused] = useState(false)
  const [selected, setSelected] = useState<Comment | null>(null)
  const total = data.cards.ratingCount
  const average = data.cards.courseRating
  const comments = data.comments
  const frozen = paused || Boolean(selected)

  const flights = useMemo(() => {
    const duration = 16
    const step = duration / Math.max(comments.length, 1)
    return comments.map((item, index) => ({
      item,
      lane: index % 3,
      duration,
      delay: -(index * step),
      drift: index % 2 === 0 ? 8 : -6,
    }))
  }, [comments])

  return (
    <Card data-tour="indicators-reviews" className="mb-5 overflow-hidden p-4">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
        <div>
          <h2 className="font-display text-base font-semibold text-ink">Avaliações dos cursos</h2>
          <p className="mt-1 text-xs text-muted">Distribuição das notas, com os comentários em movimento sobre o gráfico.</p>
        </div>
        <div className="flex items-center gap-3">
          <div className="text-right">
            <p className="font-display text-2xl font-bold text-ink">
              {average == null ? '—' : average.toFixed(1).replace('.', ',')}
            </p>
            <p className="text-[11px] text-muted">
              {total === 0 ? 'Sem avaliações no período' : `${formatNumber(total)} ${total === 1 ? 'avaliação' : 'avaliações'}`}
            </p>
          </div>
          {comments.length > 0 && !reducedMotion ? (
            <button
              type="button"
              onClick={() => setPaused((current) => !current)}
              className="soaco-press inline-flex h-9 w-9 items-center justify-center rounded-xl border border-line bg-fill text-ink"
              aria-pressed={paused}
              aria-label={paused ? 'Retomar comentários em movimento' : 'Pausar comentários em movimento'}
            >
              {paused ? <Play size={15} /> : <Pause size={15} />}
            </button>
          ) : null}
        </div>
      </div>

      {total === 0 ? (
        <p className="py-10 text-center text-sm text-muted">Nenhuma avaliação neste recorte.</p>
      ) : (
        <div
          className={cn(
            'soaco-comment-sky relative mt-4 overflow-hidden rounded-xl bg-fill/60 sm:min-h-[300px]',
            frozen && 'is-paused',
          )}
        >
          <div className="relative z-0 flex flex-col justify-center gap-3.5 px-4 py-5 sm:min-h-[300px] sm:py-6">
            {data.ratingDistribution.map((item) => {
              const percent = total === 0 ? 0 : Math.round((item.count / total) * 100)
              return (
                <div key={item.stars} className="flex items-center gap-3 text-xs">
                  <span className="flex w-12 shrink-0 items-center gap-1 font-display font-semibold text-ink">
                    {item.stars}
                    <Star size={11} className="text-accent-2" fill="currentColor" />
                  </span>
                  <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-line">
                    <div
                      className="h-full rounded-full bg-accent"
                      style={{ width: `${percent}%` }}
                      role="progressbar"
                      aria-label={`${item.stars} ${item.stars === 1 ? 'estrela' : 'estrelas'}: ${item.count} de ${total}`}
                      aria-valuemin={0}
                      aria-valuemax={100}
                      aria-valuenow={percent}
                    />
                  </div>
                  <span className="w-16 shrink-0 text-right font-display font-semibold text-ink">
                    {item.count} · {percent}%
                  </span>
                </div>
              )
            })}
          </div>

          {comments.length === 0 ? (
            <p className="px-4 pb-4 text-center text-xs text-muted sm:absolute sm:inset-x-0 sm:bottom-3 sm:z-10 sm:pb-0">
              Nenhum comentário neste recorte.
            </p>
          ) : reducedMotion ? (
            <div className="relative z-10 grid gap-2 border-t border-line bg-elevated/80 p-3 sm:grid-cols-2">
              {comments.map((item) => (
                <CommentChip key={item.id} item={item} onOpen={setSelected} />
              ))}
            </div>
          ) : (
            <div className="soaco-comment-flights pointer-events-none relative h-[168px] sm:absolute sm:inset-0 sm:h-auto">
              {flights.map(({ item, lane, duration, delay, drift }) => (
                <div
                  key={item.id}
                  className="soaco-comment-flight pointer-events-none absolute inset-x-0"
                  style={{
                    top: `${8 + lane * 30}%`,
                    animationDuration: `${duration}s`,
                    animationDelay: `${delay}s`,
                    ['--soaco-comment-drift' as string]: `${drift}px`,
                  }}
                >
                  <CommentChip item={item} flying onOpen={setSelected} />
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {comments.length > 0 ? (
        <ul className="sr-only">
          {comments.map((item) => (
            <li key={item.id}>
              {item.author} avaliou {item.courseTitle} com {item.rating} estrelas: {item.comment}
            </li>
          ))}
        </ul>
      ) : null}

      <Modal open={Boolean(selected)} title="Avaliação do curso" onClose={() => setSelected(null)} width="max-w-md">
        {selected ? <CommentDetail item={selected} /> : null}
      </Modal>
    </Card>
  )
}
