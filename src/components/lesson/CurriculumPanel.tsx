import { useState } from 'react'
import { Check, Lock, Route } from 'lucide-react'
import { AnimatePresence, LayoutGroup, motion, useReducedMotion } from 'motion/react'
import { curriculumStats, isLessonLocked, isModuleLocked } from '@/data/curriculum'
import { cn } from '@/lib/cn'
import type { CourseModule, Lesson } from '@/types'

const STAGE_SPRING = { type: 'spring', bounce: 0, duration: 0.38 } as const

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

type MarkState = 'done' | 'current' | 'pending'

type RailRow = {
  key: string
  title: string
  caption?: string
  locked?: boolean
  active?: boolean
  indented?: boolean
  emphasis?: boolean
  mark?: MarkState
  leader?: boolean
  highlight?: boolean
  done?: boolean
  expanded?: boolean
  onClick: () => void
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

function RailMark({
  state,
  highlight,
  done,
  reduceMotion,
}: {
  state: MarkState
  highlight?: boolean
  done?: boolean
  reduceMotion: boolean
}) {
  return (
    <span className="relative z-10 flex h-4 w-4 items-center justify-center">
      {state === 'current' ? (
        <motion.span
          layoutId={reduceMotion ? undefined : 'curriculum-capsule'}
          className={cn('h-4 w-1.5 rounded-full', done ? 'bg-success' : 'bg-accent')}
          transition={STAGE_SPRING}
        />
      ) : state === 'done' ? (
        <motion.span
          className="h-2 w-2 rounded-full bg-success"
          initial={reduceMotion ? false : { scale: 0.4, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={STAGE_SPRING}
        />
      ) : (
        <span
          className={cn(
            'h-2 w-2 rounded-full border',
            done ? 'border-success/50' : 'border-accent/50',
            highlight ? (done ? 'bg-success/10' : 'bg-accent/10') : 'bg-elevated',
          )}
        />
      )}
    </span>
  )
}

function ContentRow({
  row,
  first,
  last,
  reduceMotion,
}: {
  row: RailRow
  first: boolean
  last: boolean
  reduceMotion: boolean
}) {
  return (
    <button
      type="button"
      onClick={row.onClick}
      aria-current={row.active ? 'true' : undefined}
      aria-expanded={row.expanded}
      className={cn(
        'relative flex w-full items-stretch gap-3 rounded-xl px-2 text-left transition-colors',
        row.indented ? 'pl-5' : 'pl-2',
        row.locked ? 'cursor-not-allowed' : 'hover:opacity-80 active:scale-[0.99] motion-reduce:active:scale-100',
      )}
    >
      {row.highlight ? (
        <motion.span
          aria-hidden
          layoutId={reduceMotion ? undefined : 'curriculum-highlight'}
          className={cn('absolute inset-0 rounded-xl', row.done ? 'bg-success/10' : 'bg-accent/10')}
          transition={STAGE_SPRING}
        />
      ) : null}
      <span className="relative z-10 flex min-w-0 flex-1 flex-col justify-center py-2.5">
        <span
          className={cn(
            'flex items-center gap-1.5 text-sm',
            row.emphasis || row.active ? 'font-semibold text-ink' : row.locked ? 'text-muted' : 'text-muted',
            row.indented && !row.active && 'text-[13px]',
          )}
        >
          <span className="line-clamp-2">{row.title}</span>
          {row.locked ? <Lock size={13} className="shrink-0 text-muted" /> : null}
        </span>
        {row.caption ? (
          <span className={cn('mt-0.5 text-xs', row.active ? (row.done ? 'font-medium text-success' : 'font-medium text-accent') : 'text-muted')}>
            {row.caption}
          </span>
        ) : null}
      </span>
      {row.leader ? <span aria-hidden className="relative z-10 my-auto h-px w-5 bg-muted/40 sm:w-auto sm:min-w-8 sm:flex-1" /> : <span className="w-5 sm:w-auto sm:min-w-8 sm:flex-1" />}
      <span className="relative z-10 flex w-4 shrink-0 items-center justify-center">
        <span
          aria-hidden
          className={cn(
            'absolute left-1/2 w-px -translate-x-1/2 bg-muted/40',
            first ? 'top-1/2' : 'top-0',
            last ? 'bottom-1/2' : 'bottom-0',
          )}
        />
        {row.mark ? <RailMark state={row.mark} highlight={row.highlight} done={row.done} reduceMotion={reduceMotion} /> : null}
      </span>
    </button>
  )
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
  const [open, setOpen] = useState<Record<string, boolean>>({})
  const isExpanded = (moduleId: string, moduleIndex: number) => open[moduleId] ?? moduleIndex === stats.currentModuleIndex

  const toggle = (id: string, moduleIndex: number) =>
    setOpen((value) => ({ ...value, [id]: !isExpanded(id, moduleIndex) }))

  const remainingLabel = stats.remaining === 1 ? '1 restante' : `${stats.remaining} restantes`
  const currentCaption = playing ? 'Reproduzindo agora' : stages ? 'Etapa atual' : 'Aula atual'
  const reduceMotion = Boolean(useReducedMotion())

  const groups = modules.map((module, moduleIndex) => {
    const done = module.lessons.every((lesson) => lesson.done)
    const locked = moduleLocked(moduleIndex)
    const expanded = isExpanded(module.id, moduleIndex)
    const flat = module.lessons.length === 1
    const lesson = module.lessons[0]
    const selected = flat && lesson?.id === currentLessonId
    const holdsCurrent = module.lessons.some((item) => item.id === currentLessonId)
    const childLabel = stages
      ? `${module.lessons.length} ${module.lessons.length === 1 ? 'subetapa' : 'subetapas'}`
      : `${module.lessons.length} ${module.lessons.length === 1 ? 'aula' : 'aulas'}`

    const rows: RailRow[] = [
      {
        key: module.id,
        title: module.title,
        caption: selected
          ? currentCaption
          : flat
            ? locked
              ? 'Bloqueada'
              : lesson
                ? lessonMeta(lesson)
                : undefined
            : holdsCurrent || expanded
              ? childLabel
              : locked
                ? 'Bloqueada'
                : undefined,
        locked,
        active: selected || holdsCurrent,
        emphasis: selected || holdsCurrent,
        mark: flat || !expanded ? (selected || (!flat && holdsCurrent) ? 'current' : done ? 'done' : 'pending') : undefined,
        leader: flat || !expanded,
        highlight: holdsCurrent,
        done,
        expanded: flat ? undefined : expanded,
        onClick: () => {
          if (flat) {
            if (!lesson) return
            if (locked && !stages) return
            onSelectLesson(lesson, moduleIndex)
            return
          }
          toggle(module.id, moduleIndex)
        },
      },
    ]

    if (!flat && expanded) {
      if (locked && !stages) {
        rows.push({
          key: `${module.id}-lock`,
          title: 'Liberação automática após concluir o módulo anterior.',
          locked: true,
          indented: true,
          onClick: () => undefined,
        })
      } else {
        for (const item of module.lessons) {
          const active = item.id === currentLessonId
          const itemLocked = locked || lessonLocked(item)
          rows.push({
            key: item.id,
            title: item.title,
            caption: active ? currentCaption : itemLocked ? 'Bloqueada' : lessonMeta(item),
            locked: itemLocked,
            active,
            indented: true,
            mark: active ? 'current' : item.done ? 'done' : 'pending',
            done: item.done,
            leader: true,
            onClick: () => {
              if (itemLocked && !stages) return
              onSelectLesson(item, moduleIndex)
            },
          })
        }
      }
    }

    return { id: module.id, highlight: holdsCurrent, rows }
  })

  const flatRows = groups.flatMap((group) => group.rows)

  const track = (
    <LayoutGroup id="curriculum">
      <div className={cn(embedded ? 'px-1 py-1' : 'px-3 py-2')}>
        {groups.map((group) => {
          const [head, ...children] = group.rows
          const headIndex = flatRows.findIndex((item) => item.key === head.key)
          return (
            <div key={group.id}>
              <ContentRow
                row={head}
                first={headIndex === 0}
                last={headIndex === flatRows.length - 1}
                reduceMotion={reduceMotion}
              />
              <AnimatePresence initial={false}>
                {children.length > 0 ? (
                  <motion.div
                    key={`${group.id}-children`}
                    initial={reduceMotion ? false : { height: 0, opacity: 0 }}
                    animate={{ height: 'auto', opacity: 1 }}
                    exit={reduceMotion ? undefined : { height: 0, opacity: 0 }}
                    transition={STAGE_SPRING}
                    className="overflow-hidden"
                  >
                    {children.map((row) => {
                      const index = flatRows.findIndex((item) => item.key === row.key)
                      return (
                        <ContentRow
                          key={row.key}
                          row={row}
                          first={index === 0}
                          last={index === flatRows.length - 1}
                          reduceMotion={reduceMotion}
                        />
                      )
                    })}
                  </motion.div>
                ) : null}
              </AnimatePresence>
            </div>
          )
        })}
      </div>
    </LayoutGroup>
  )

  if (embedded) return track

  return (
    <div className="flex flex-col overflow-hidden rounded-2xl border border-line bg-elevated shadow-card">
      <div className="flex flex-col gap-3 px-4 pt-4 pb-3 sm:px-5 sm:pt-5">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Route size={20} className="text-accent" />
            <span className="font-display text-lg font-bold text-ink">Conteúdo</span>
          </div>
          <span className="font-display text-sm font-semibold text-ink tabular-nums">
            {stats.done}/{stats.total}
          </span>
        </div>
        <div className="h-1 w-full overflow-hidden rounded-full bg-fill">
          <div className="h-full rounded-full bg-accent transition-all duration-500" style={{ width: `${stats.percent}%` }} />
        </div>
        <div className="flex items-center justify-between gap-3 text-xs text-muted">
          <span>{remainingLabel}</span>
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

      <div className="pb-2 lg:max-h-[calc(100vh-320px)] lg:overflow-y-auto">{track}</div>
    </div>
  )
}
