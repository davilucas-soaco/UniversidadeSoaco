import { Fragment, useState, type DragEvent } from 'react'
import {
  ArrowRight,
  CheckCircle2,
  CircleAlert,
  ClipboardCheck,
  FileStack,
  GripVertical,
  Layers,
  Lock,
  PlayCircle,
  Plus,
} from 'lucide-react'
import {
  canDrop,
  isGroup,
  isSameDropTarget,
  stageIssue,
  type DraftStage,
  type StageDropTarget,
} from '@/lib/stageDraft'
import { useVideoThumbnail } from '@/hooks/useVideoThumbnail'
import { parseVideoUrl, videoProviderLabel } from '@/lib/videoEmbed'
import { cn } from '@/lib/cn'

type StagePipelineProps = {
  stages: DraftStage[]
  selectedKey: string | null
  sequential: boolean
  onSelect: (key: string) => void
  onMove: (dragKey: string, target: StageDropTarget) => void
  onAdd: () => void
  /** Nome de cada prova do banco, pelo id (rótulo das etapas de prova). */
  examTitles: Record<string, string>
  /** Consulta: dá para abrir uma subetapa, sem arrastar, incluir ou reordenar. */
  readOnly?: boolean
}

function contentLabel(stage: DraftStage, examTitles: Record<string, string>) {
  if (isGroup(stage)) return `${stage.children.length} subetapa${stage.children.length > 1 ? 's' : ''}`
  if (stage.kind === 'exam') {
    const title = stage.examId ? examTitles[stage.examId] : undefined
    return title ? `Prova · ${title}` : 'Prova'
  }
  if (stage.kind === 'video') {
    const embed = parseVideoUrl(stage.videoUrl)
    return embed ? `Vídeo · ${videoProviderLabel[embed.provider]}` : 'Vídeo'
  }
  if (stage.kind === 'document') {
    const count = stage.documents.length + stage.files.length
    return count > 0 ? `${count} documento${count > 1 ? 's' : ''}` : 'Documentos'
  }
  return 'Sem conteúdo'
}

/** Pendências de um grupo contam as das subetapas. */
function groupReady(stage: DraftStage) {
  return !stageIssue(stage) && stage.children.every((child) => !stageIssue(child))
}

function StatusBadge({ ready }: { ready: boolean }) {
  return ready ? (
    <span className="inline-flex items-center gap-1 font-display text-[10px] font-semibold text-success">
      <CheckCircle2 size={12} /> Pronta
    </span>
  ) : (
    <span className="inline-flex items-center gap-1 font-display text-[10px] font-semibold text-amber-500">
      <CircleAlert size={12} /> Pendente
    </span>
  )
}

function StageGlyph({ stage, size = 'md' }: { stage: DraftStage; size?: 'sm' | 'md' }) {
  const embed = !isGroup(stage) && stage.kind === 'video' ? parseVideoUrl(stage.videoUrl) : null
  const thumbnail = useVideoThumbnail(embed)
  const box = size === 'md' ? 'h-10 w-14 rounded-lg' : 'h-7 w-7 rounded-md'
  if (thumbnail) {
    return <img src={thumbnail} alt="" className={cn(box, 'shrink-0 bg-fill object-cover')} />
  }
  const Icon = isGroup(stage)
    ? Layers
    : stage.kind === 'document'
      ? FileStack
      : stage.kind === 'exam'
        ? ClipboardCheck
        : PlayCircle
  return (
    <span className={cn(box, 'flex shrink-0 items-center justify-center bg-fill text-accent')}>
      <Icon size={size === 'md' ? 18 : 14} />
    </span>
  )
}

/**
 * Pipeline das etapas do curso. Arrastar uma etapa sobre outra a torna subetapa dela;
 * soltar nos vãos entre as etapas muda a ordem (ou tira a subetapa do grupo).
 */
export function StagePipeline({ stages, selectedKey, sequential, onSelect, onMove, onAdd, examTitles, readOnly }: StagePipelineProps) {
  const [dragKey, setDragKey] = useState<string | null>(null)
  const [over, setOver] = useState<StageDropTarget | null>(null)

  const endDrag = () => {
    setDragKey(null)
    setOver(null)
  }

  const dragProps = (key: string, ignoreSelector?: string) => ({
    draggable: !readOnly,
    onDragStart: (event: DragEvent) => {
      if (ignoreSelector && (event.target as HTMLElement).closest(ignoreSelector)) {
        event.preventDefault()
        return
      }
      event.stopPropagation()
      event.dataTransfer.effectAllowed = 'move'
      event.dataTransfer.setData('text/plain', key)
      setDragKey(key)
    },
    onDragEnd: endDrag,
  })

  const dropProps = (target: StageDropTarget) => ({
    onDragOver: (event: DragEvent) => {
      if (readOnly || !dragKey || !canDrop(stages, dragKey, target)) return
      event.preventDefault()
      event.stopPropagation()
      event.dataTransfer.dropEffect = 'move'
      if (!isSameDropTarget(over, target)) setOver(target)
    },
    onDragLeave: (event: DragEvent) => {
      if (event.currentTarget.contains(event.relatedTarget as Node | null)) return
      setOver((current) => (isSameDropTarget(current, target) ? null : current))
    },
    onDrop: (event: DragEvent) => {
      if (readOnly || !dragKey || !canDrop(stages, dragKey, target)) return
      event.preventDefault()
      event.stopPropagation()
      onMove(dragKey, target)
      endDrag()
    },
  })

  const isOver = (target: StageDropTarget) => isSameDropTarget(over, target)
  const canReceive = (target: StageDropTarget) => Boolean(dragKey && canDrop(stages, dragKey, target))

  const connector = (beforeKey: string | null, index: number) => {
    const target: StageDropTarget = { type: 'gap', parentKey: null, beforeKey }
    const active = isOver(target)
    const edge = index === 0 || beforeKey === null
    return (
      <div
        {...dropProps(target)}
        aria-hidden
        className={cn(
          'relative flex shrink-0 justify-center self-stretch pt-9',
          edge ? (dragKey ? 'w-6' : 'w-2') : 'w-8 sm:w-10',
        )}
      >
        {active ? (
          <span className="absolute inset-y-1 w-1 rounded-full bg-accent shadow-[0_0_10px_var(--soaco-accent)]" />
        ) : !edge ? (
          <ArrowRight size={18} className={cn(sequential ? 'text-accent' : 'text-muted')} />
        ) : canReceive(target) ? (
          <span className="absolute inset-y-3 w-0.5 rounded-full bg-line" />
        ) : null}
      </div>
    )
  }

  const childGap = (parentKey: string, beforeKey: string | null) => {
    const target: StageDropTarget = { type: 'gap', parentKey, beforeKey }
    const receivable = canReceive(target)
    return (
      <li
        {...dropProps(target)}
        aria-hidden
        className={cn('flex items-center overflow-hidden px-1 transition-all', receivable ? 'h-3' : 'h-0')}
      >
        {isOver(target) ? <span className="h-1 w-full rounded-full bg-accent" /> : null}
      </li>
    )
  }

  /** Soltar sobre a metade de cima coloca antes da subetapa; na de baixo, depois. */
  const childRowDrop = (parentKey: string, childKey: string, nextKey: string | null) => {
    const targetFor = (event: DragEvent): StageDropTarget => {
      const rect = event.currentTarget.getBoundingClientRect()
      const before = event.clientY < rect.top + rect.height / 2
      return { type: 'gap', parentKey, beforeKey: before ? childKey : nextKey }
    }

    return {
      onDragOver: (event: DragEvent) => {
        const target = targetFor(event)
        if (readOnly || !dragKey || !canDrop(stages, dragKey, target)) return
        event.preventDefault()
        event.stopPropagation()
        event.dataTransfer.dropEffect = 'move'
        if (!isSameDropTarget(over, target)) setOver(target)
      },
      onDragLeave: (event: DragEvent) => {
        if (event.currentTarget.contains(event.relatedTarget as Node | null)) return
        setOver((current) => {
          if (!current || current.type !== 'gap' || current.parentKey !== parentKey) return current
          if (current.beforeKey === childKey || current.beforeKey === nextKey) return null
          return current
        })
      },
      onDrop: (event: DragEvent) => {
        const target = targetFor(event)
        if (readOnly || !dragKey || !canDrop(stages, dragKey, target)) return
        event.preventDefault()
        event.stopPropagation()
        onMove(dragKey, target)
        endDrag()
      },
    }
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex snap-x scroll-px-4 items-start overflow-x-auto px-2 pt-1 pb-3 sm:px-4">
        {stages.map((stage, index) => {
          const group = isGroup(stage)
          const into: StageDropTarget = { type: 'into', key: stage.key }
          const intoActive = isOver(into)
          const selected = selectedKey === stage.key

          return (
            <Fragment key={stage.key}>
              {connector(stage.key, index)}
              <div
                {...dragProps(stage.key, '[data-substage]')}
                {...dropProps(into)}
                className={cn(
                  'relative w-64 shrink-0 snap-center rounded-2xl border transition sm:w-72',
                  readOnly
                    ? 'cursor-default bg-fill shadow-none'
                    : 'cursor-grab bg-elevated shadow-sm active:cursor-grabbing',
                  selected
                    ? readOnly
                      ? 'border-muted/50'
                      : 'border-accent ring-2 ring-accent/30'
                    : readOnly
                      ? 'border-line'
                      : 'border-line hover:border-accent/40',
                  dragKey === stage.key && 'opacity-40',
                  intoActive && 'border-dashed border-accent ring-4 ring-accent/20',
                )}
              >
                <button
                  type="button"
                  onClick={() => onSelect(stage.key)}
                  aria-pressed={selected}
                  className={cn(
                    'flex w-full flex-col gap-2.5 p-3 text-left focus-visible:ring-2 focus-visible:ring-accent/40 focus-visible:outline-none',
                    group ? 'rounded-t-2xl' : 'rounded-2xl',
                  )}
                >
                  <span className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1 font-display text-[10px] font-semibold tracking-widest text-muted uppercase">
                      {readOnly ? <Lock size={12} className="text-muted" /> : <GripVertical size={13} className="text-muted" />}
                      Etapa {index + 1}
                    </span>
                    <StatusBadge ready={group ? groupReady(stage) : !stageIssue(stage)} />
                  </span>
                  {group ? (
                    <span className={cn('block truncate font-display text-sm font-semibold', stage.title.trim() ? 'text-ink' : 'text-muted italic')}>
                      {stage.title.trim() || 'Etapa sem nome'}
                    </span>
                  ) : (
                    <span className="flex items-center gap-2.5">
                      <StageGlyph stage={stage} />
                      <span className="min-w-0 flex-1">
                        <span className={cn('block truncate font-display text-sm font-semibold', stage.title.trim() ? 'text-ink' : 'text-muted italic')}>
                          {stage.title.trim() || 'Etapa sem nome'}
                        </span>
                        <span className="block truncate text-[11px] text-muted">{contentLabel(stage, examTitles)}</span>
                      </span>
                    </span>
                  )}
                </button>

                {group ? (
                  <ul className="flex flex-col gap-1.5 border-t border-line px-2 py-2">
                    {stage.children.map((child, childIndex) => {
                      const nextKey = stage.children[childIndex + 1]?.key ?? null
                      const dropBefore = isOver({ type: 'gap', parentKey: stage.key, beforeKey: child.key })
                      const dropAfter =
                        childIndex === stage.children.length - 1 &&
                        isOver({ type: 'gap', parentKey: stage.key, beforeKey: null })

                      return (
                        <Fragment key={child.key}>
                          {childGap(stage.key, child.key)}
                          <li
                            data-substage=""
                            {...dragProps(child.key)}
                            {...childRowDrop(stage.key, child.key, nextKey)}
                            className={cn(
                              'relative',
                              readOnly ? 'cursor-default' : 'cursor-grab active:cursor-grabbing',
                              dragKey === child.key && 'opacity-40',
                            )}
                          >
                            {dropBefore ? (
                              <span className="pointer-events-none absolute inset-x-1 -top-1 z-10 h-1 rounded-full bg-accent" />
                            ) : null}
                            {dropAfter ? (
                              <span className="pointer-events-none absolute inset-x-1 -bottom-1 z-10 h-1 rounded-full bg-accent" />
                            ) : null}
                            <button
                              type="button"
                              draggable={!readOnly}
                              onClick={() => onSelect(child.key)}
                              aria-pressed={selectedKey === child.key}
                              className={cn(
                                'flex w-full items-center gap-2 rounded-lg border px-2 py-2 text-left transition',
                                readOnly
                                  ? selectedKey === child.key
                                    ? 'border-muted/50 bg-surface'
                                    : 'border-line/80 bg-surface/80'
                                  : selectedKey === child.key
                                    ? 'border-accent/60 bg-accent/10'
                                    : 'border-line bg-surface hover:border-accent/40',
                              )}
                            >
                              {readOnly ? <Lock size={12} className="shrink-0 text-muted" /> : <GripVertical size={13} className="shrink-0 text-muted" />}
                              <StageGlyph stage={child} size="sm" />
                              <span className="min-w-0 flex-1">
                                <span className="block truncate font-display text-xs font-semibold text-ink">
                                  <span className="text-muted">
                                    {index + 1}.{childIndex + 1}
                                  </span>{' '}
                                  {child.title.trim() || <span className="font-normal text-muted italic">Sem nome</span>}
                                </span>
                                <span className="block truncate text-[10px] text-muted">{contentLabel(child, examTitles)}</span>
                              </span>
                              {stageIssue(child) ? <CircleAlert size={13} className="shrink-0 text-amber-500" /> : null}
                            </button>
                          </li>
                        </Fragment>
                      )
                    })}
                    {childGap(stage.key, null)}
                  </ul>
                ) : null}

                {intoActive ? (
                  <span className="pointer-events-none absolute inset-x-3 -bottom-3 rounded-full bg-accent px-2 py-0.5 text-center font-display text-[10px] font-semibold text-accent-ink shadow">
                    Soltar como subetapa
                  </span>
                ) : null}
              </div>
            </Fragment>
          )
        })}

        {connector(null, stages.length)}
        {readOnly ? null : (
          <button
            type="button"
            onClick={onAdd}
            className="soaco-press flex h-[94px] w-36 shrink-0 snap-center flex-col sm:w-40 items-center justify-center gap-1.5 rounded-2xl border border-dashed border-line text-muted transition hover:border-accent/60 hover:text-accent"
          >
            <Plus size={18} />
            <span className="font-display text-xs font-semibold">Nova etapa</span>
          </button>
        )}
      </div>

      <p className={cn('px-4 pb-4 text-[11px] text-muted sm:hidden', readOnly && 'hidden')}>
        Selecione uma etapa para editar. Os botões logo abaixo mudam a ordem ou a transformam em subetapa.
      </p>
      <p className={cn('px-4 text-[11px] text-muted sm:block sm:px-6', readOnly ? 'pb-4 sm:pb-0' : 'hidden')}>
        {readOnly
          ? 'Etapas e subetapas bloqueadas para consulta. Clique em Editar para alterar.'
          : 'Arraste as etapas para reordenar. Solte uma etapa sobre outra para torná-la subetapa. Arraste as subetapas para mudar a ordem ou levá-las a outra etapa.'}
      </p>
    </div>
  )
}
