import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import {
  BookOpenText,
  Check,
  ChevronDown,
  CircleDashed,
  ListChecks,
  Lock,
  PlayCircle,
  Route,
  Volume2,
} from 'lucide-react'
import { curriculumStats, isLessonLocked, isModuleLocked, moduleMinutes } from '@/data/curriculum'
import { formatMinutes } from '@/lib/format'
import { cn } from '@/lib/cn'
import type { CourseModule, Lesson } from '@/types'

type CurriculumPanelProps = {
  modules: CourseModule[]
  currentLessonId: string | null
  playing: boolean
  onSelectLesson: (lesson: Lesson, moduleIndex: number) => void
  /** Curso montado por etapas; `sequential` bloqueia o que vem depois de uma etapa pendente. */
  stages?: { sequential: boolean }
  /** false = o curso não emite certificado. */
  certificate?: boolean
  /** Só a lista de etapas, sem cartão nem cabeçalho (dentro do pipeline da trilha). */
  embedded?: boolean
}

function lessonMeta(lesson: Lesson) {
  if (lesson.stageId) {
    if (lesson.kind === 'video') return 'Vídeo'
    if (lesson.kind === 'quiz') return 'Prova'
    return 'Documento'
  }
  if (lesson.kind === 'pdf') return `PDF · ${lesson.pages} páginas`
  if (lesson.kind === 'quiz') return `${lesson.questions} questões`
  return `${lesson.durationMin} min`
}

export function CurriculumPanel({
  modules,
  currentLessonId,
  playing,
  onSelectLesson,
  stages,
  certificate = true,
  embedded = false,
}: CurriculumPanelProps) {
  const stats = curriculumStats(modules)
  const sequential = stages?.sequential ?? false
  const lessonLocked = (lesson: Lesson) => sequential && isLessonLocked(modules, lesson.id)
  const moduleLocked = (moduleIndex: number) => {
    if (!stages) return isModuleLocked(modules, moduleIndex)
    const first = modules[moduleIndex].lessons[0]
    return Boolean(first) && lessonLocked(first)
  }
  // Sem entrada explícita, o módulo atual começa expandido; os demais, recolhidos.
  const [open, setOpen] = useState<Record<string, boolean>>({})
  const isExpanded = (moduleId: string, moduleIndex: number) =>
    open[moduleId] ?? moduleIndex === stats.currentModuleIndex

  const toggle = (id: string, moduleIndex: number) =>
    setOpen((value) => ({ ...value, [id]: !isExpanded(id, moduleIndex) }))

  // Trilha de progresso: linha que liga os círculos e se preenche até onde o colaborador está.
  const trackRef = useRef<HTMLDivElement>(null)
  const moduleCircles = useRef(new Map<string, HTMLDivElement>())
  const lessonCircles = useRef(new Map<string, HTMLDivElement>())
  const [rail, setRail] = useState<{ x: number; top: number; height: number; fill: number } | null>(null)
  const [shownFill, setShownFill] = useState(0)
  const complete = stats.total > 0 && stats.done === stats.total
  const currentModuleId = modules[stats.currentModuleIndex]?.id
  const progressLessonId = complete ? null : (stats.currentLesson?.id ?? null)
  const lastModule = modules[modules.length - 1]

  const measure = useCallback(() => {
    const track = trackRef.current
    if (!track || modules.length === 0) return
    const origin = track.getBoundingClientRect()
    const center = (element: HTMLElement | undefined) => {
      if (!element) return null
      const rect = element.getBoundingClientRect()
      return { x: rect.left - origin.left + rect.width / 2, y: rect.top - origin.top + rect.height / 2 }
    }
    const start = center(moduleCircles.current.get(modules[0].id))
    // A trilha termina no último círculo visível (a última subetapa, se a última etapa estiver aberta).
    const endCandidates = [
      center(moduleCircles.current.get(lastModule.id)),
      ...lastModule.lessons.map((lesson) => center(lessonCircles.current.get(lesson.id))),
    ].filter((point): point is { x: number; y: number } => point !== null)
    const end = endCandidates.reduce<{ x: number; y: number } | null>((lowest, point) => (!lowest || point.y > lowest.y ? point : lowest), null)
    if (!start || !end || end.y - start.y < 1) {
      setRail(null)
      return
    }
    const target = complete
      ? end
      : ((progressLessonId ? center(lessonCircles.current.get(progressLessonId)) : null) ??
        (currentModuleId ? center(moduleCircles.current.get(currentModuleId)) : null) ??
        start)
    setRail({ x: start.x, top: start.y, height: end.y - start.y, fill: Math.min(end.y, Math.max(start.y, target.y)) - start.y })
  }, [complete, currentModuleId, lastModule, modules, progressLessonId])

  useLayoutEffect(() => {
    measure()
    const track = trackRef.current
    if (!track) return
    const observer = new ResizeObserver(() => measure())
    observer.observe(track)
    return () => observer.disconnect()
  }, [measure, open])

  // Começa vazia e anima até o progresso (também ao concluir uma etapa).
  const targetFill = rail?.fill ?? 0
  useEffect(() => {
    const frame = window.requestAnimationFrame(() => setShownFill(targetFill))
    return () => window.cancelAnimationFrame(frame)
  }, [targetFill])

  const circleRef = (kind: 'module' | 'lesson', id: string) => (element: HTMLDivElement | null) => {
    const map = (kind === 'module' ? moduleCircles : lessonCircles).current
    if (element) map.set(id, element)
    else map.delete(id)
  }

  const track = (
    <div ref={trackRef} className="relative">
      {rail ? (
        <div
          aria-hidden
          className="pointer-events-none absolute z-[1] w-px -translate-x-1/2 bg-line"
          style={{ left: rail.x, top: rail.top, height: rail.height }}
        >
          <div
            className="absolute inset-x-0 top-0 bg-ink/35 transition-[height] duration-700 ease-out motion-reduce:transition-none"
            style={{ height: shownFill }}
          />
        </div>
      ) : null}
      <div className={cn('flex flex-col', embedded ? 'gap-0.5' : 'divide-y divide-line')}>
        {modules.map((module, moduleIndex) => {
          const done = module.lessons.every((lesson) => lesson.done)
          const locked = moduleLocked(moduleIndex)
          const current = moduleIndex === stats.currentModuleIndex && !done
          const expanded = isExpanded(module.id, moduleIndex)
          const minutes = moduleMinutes(module)
          const videoCount = module.lessons.filter((lesson) => lesson.kind === 'video').length
          const flat = Boolean(stages) && module.lessons.length === 1
          const selected = flat && module.lessons[0]?.id === currentLessonId
          const holdsCurrent = module.lessons.some((lesson) => lesson.id === currentLessonId)

          return (
            <div
              key={module.id}
              className={cn(
                embedded ? 'rounded-lg' : holdsCurrent ? 'bg-accent/10' : current ? 'bg-fill/40' : 'bg-surface/60',
              )}
            >
              <button
                type="button"
                onClick={() => {
                  if (flat) {
                    if (!locked) onSelectLesson(module.lessons[0], moduleIndex)
                    return
                  }
                  toggle(module.id, moduleIndex)
                }}
                aria-expanded={flat ? undefined : expanded}
                aria-current={selected ? 'true' : undefined}
                title={flat && locked ? 'Liberada após concluir a etapa anterior.' : undefined}
                className={cn(
                  'flex w-full items-center justify-between pr-4 text-left transition-colors hover:bg-fill/50',
                  embedded ? 'rounded-lg py-2.5 pl-[13px]' : 'py-4 pl-[21px]',
                  flat && locked && 'cursor-not-allowed',
                  selected && 'bg-accent/15 shadow-[inset_3px_0_0_var(--soaco-accent)] hover:bg-accent/15',
                  holdsCurrent && !flat && 'bg-accent/10',
                )}
              >
                <div className="flex items-center gap-2">
                  <div
                    ref={circleRef('module', module.id)}
                    className={cn(
                      'relative z-10 flex h-6 w-6 shrink-0 items-center justify-center rounded-full border',
                      selected
                        ? 'border-accent bg-accent text-accent-ink ring-2 ring-accent/40'
                        : done || current
                          ? 'border-ink bg-ink text-canvas'
                          : 'border-line bg-elevated text-muted',
                    )}
                  >
                    {done ? <Check size={15} strokeWidth={3} /> : locked ? <Lock size={13} /> : <CircleDashed size={15} />}
                  </div>
                  <div className="flex flex-col">
                    <span className={cn('text-sm text-ink', selected || holdsCurrent || current ? 'font-semibold' : 'font-normal')}>
                      {module.title}
                    </span>
                    <span className={cn('text-xs', selected ? 'font-semibold text-accent' : 'text-muted')}>
                      {selected
                        ? stages
                          ? 'Etapa atual'
                          : 'Aula atual'
                        : stages
                          ? module.lessons.length > 1
                            ? `${module.lessons.length} subetapas`
                            : lessonMeta(module.lessons[0])
                          : `${videoCount} aulas · ${formatMinutes(minutes)}`}
                    </span>
                  </div>
                </div>
                {flat ? null : (
                  <ChevronDown size={18} className={cn('text-muted transition-transform', expanded && 'rotate-180')} />
                )}
              </button>

              {!flat && expanded ? (
                locked ? (
                  <div className={cn('pr-4 pb-4 text-xs text-muted', embedded ? 'pl-10' : 'pl-11')}>
                    {stages
                      ? 'Liberada após concluir a etapa anterior.'
                      : 'Liberação automática após concluir o módulo anterior.'}
                  </div>
                ) : (
                  <div className={cn('flex flex-col gap-1 pr-4', embedded ? 'pb-2 pl-1' : 'pb-4 pl-3')}>
                    {module.lessons.map((lesson) => {
                      const active = lesson.id === currentLessonId
                      return (
                        <button
                          key={lesson.id}
                          type="button"
                          onClick={() => onSelectLesson(lesson, moduleIndex)}
                          aria-current={active ? 'true' : undefined}
                          className={cn(
                            'group relative flex w-full items-start gap-3 rounded-lg border p-2 text-left transition-colors',
                            active
                              ? 'my-1 border-accent/60 bg-accent/15 shadow-[inset_3px_0_0_var(--soaco-accent)]'
                              : 'border-transparent hover:bg-elevated/60',
                          )}
                        >
                          <div
                            ref={circleRef('lesson', lesson.id)}
                            className={cn(
                              'relative z-10 mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full border',
                              active
                                ? 'border-accent bg-accent text-accent-ink ring-2 ring-accent/40'
                                : lesson.done
                                  ? 'border-ink bg-ink text-canvas'
                                  : 'border-line bg-elevated text-muted',
                            )}
                          >
                            {lesson.done ? (
                              <Check size={13} strokeWidth={3} />
                            ) : active ? (
                              <Volume2 size={13} />
                            ) : lessonLocked(lesson) ? (
                              <Lock size={12} />
                            ) : lesson.kind === 'pdf' ? (
                              <BookOpenText size={13} />
                            ) : lesson.kind === 'quiz' ? (
                              <ListChecks size={13} />
                            ) : (
                              <PlayCircle size={13} />
                            )}
                          </div>
                          <div className="flex min-w-0 flex-1 flex-col">
                            <span
                              className={cn(
                                'truncate text-sm transition-colors',
                                active ? 'font-semibold text-ink' : 'text-ink',
                              )}
                            >
                              {lesson.title}
                            </span>
                            <div className="mt-0.5 flex items-center gap-2 text-xs text-muted">
                              {active ? (
                                <span className="flex items-center gap-1 font-semibold text-accent">
                                  <span className={cn('h-1.5 w-1.5 rounded-full bg-accent', playing && 'animate-ping')} />
                                  {playing ? 'Reproduzindo agora' : stages ? 'Etapa atual' : 'Aula atual'}
                                </span>
                              ) : stages ? (
                                <span>{lessonMeta(lesson)}</span>
                              ) : (
                                <span className="flex items-center gap-1">
                                  {lesson.kind === 'video' ? <PlayCircle size={12} className="text-accent" /> : null}
                                  {lessonMeta(lesson)}
                                </span>
                              )}
                              {stages ? null : (
                                <>
                                  <span>·</span>
                                  {lesson.done ? (
                                    <span>Concluído</span>
                                  ) : lessonLocked(lesson) ? (
                                    <span>Bloqueada</span>
                                  ) : lesson.kind === 'quiz' ? (
                                    <span className="font-semibold text-accent">+{lesson.points} pts</span>
                                  ) : lesson.mandatory ? (
                                    <span>Obrigatória</span>
                                  ) : active ? (
                                    <span>{lessonMeta(lesson)}</span>
                                  ) : (
                                    <span>Pendente</span>
                                  )}
                                </>
                              )}
                            </div>
                          </div>
                        </button>
                      )
                    })}
                  </div>
                )
              ) : null}
            </div>
          )
        })}
      </div>
    </div>
  )

  if (embedded) return track

  return (
    <div className="flex flex-col overflow-hidden rounded-xl border border-line bg-surface shadow-2xl">
      <div className="flex flex-col gap-2 border-b border-line bg-elevated p-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Route size={22} className="text-accent" />
            <span className="font-display text-base font-bold text-ink">Conteúdo</span>
          </div>
          <span className="rounded-full border border-accent/30 bg-fill px-2.5 py-0.5 font-display text-[11px] font-semibold text-accent">
            {modules.length} {stages ? (modules.length === 1 ? 'etapa' : 'etapas') : 'módulos'}
          </span>
        </div>
        <div className="mt-2 flex flex-col gap-1.5">
          <div className="flex items-center justify-between font-display text-xs">
            <span className="font-medium text-muted">Progresso</span>
            <span className="font-bold text-accent">
              {stats.done}/{stats.total} {stages ? 'concluídas' : 'aulas'}
            </span>
          </div>
          <div className="h-2.5 w-full overflow-hidden rounded-full border border-line/60 bg-fill">
            <div
              className="h-full rounded-full bg-gradient-to-r from-accent to-accent-strong shadow-[0_0_8px_var(--soaco-accent)] transition-all duration-500"
              style={{ width: `${stats.percent}%` }}
            />
          </div>
          <div className="mt-0.5 flex items-center justify-between font-display text-[11px] text-muted">
            <span>{stats.remaining} restantes</span>
            {certificate ? (
              <span className="flex items-center gap-1 font-semibold text-accent">
                {stats.percent === 100 ? <Check size={13} /> : <Lock size={13} />}
                {stats.percent === 100 ? 'Certificado liberado' : 'Certificado em 100%'}
              </span>
            ) : (
              <span className="font-semibold">{stats.percent === 100 ? 'Curso concluído' : 'Sem certificado'}</span>
            )}
          </div>
        </div>
      </div>

      <div className="max-h-[calc(100vh-320px)] overflow-y-auto">
        {track}
      </div>
    </div>
  )
}
