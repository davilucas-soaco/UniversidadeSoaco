import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import {
  ArrowRight,
  ArrowUpDown,
  Award,
  BadgeCheck,
  BookOpen,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock3,
  LayoutGrid,
  List,
  Route,
  Search,
  Timer,
  TrendingUp,
  X,
} from 'lucide-react'
import { useCourseOpener } from '@/components/certificates/useCourseOpener'
import { CourseCard } from '@/components/content/CourseCard'
import { TrailCard } from '@/components/content/TrailCard'
import { CourseKpiOriginModal, type CourseKpiKey } from '@/components/courses/CourseKpiOriginModal'
import { AmigacoPose } from '@/components/ui/AmigacoPose'
import { useCatalog, useCourseSummary } from '@/context/CatalogContext'
import { instructorById } from '@/data/instructors'
import { useTrails } from '@/hooks/useTrails'
import { formatMinutes, formatNumber } from '@/lib/format'
import { cn } from '@/lib/cn'
import type { CourseStatus } from '@/types'

type Filter = 'todos' | CourseStatus
type SortKey = 'recentes' | 'progresso' | 'duracao' | 'pontuacao'
type ViewMode = 'grid' | 'list'

const PAGE_SIZE = 16

const sortLabels: Record<SortKey, string> = {
  recentes: 'Mais recentes',
  progresso: 'Progresso',
  duracao: 'Duração',
  pontuacao: 'Pontuação',
}

function normalize(text: string) {
  return text
    .toLocaleLowerCase('pt-BR')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
}

function SectionHeader({ icon, title, subtitle, count }: { icon: ReactNode; title: string; subtitle: string; count: string }) {
  return (
    <div className="mb-5 flex items-center justify-between gap-4">
      <div className="flex items-center gap-3">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-line bg-fill text-accent">
          {icon}
        </span>
        <div>
          <h2 className="font-display text-lg leading-tight font-semibold text-ink">{title}</h2>
          <p className="text-xs text-muted">{subtitle}</p>
        </div>
      </div>
      <span className="shrink-0 rounded-full border border-line bg-fill px-2.5 py-1 text-xs font-medium text-muted tabular-nums">
        {count}
      </span>
    </div>
  )
}

export function CoursesPage() {
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const busca = params.get('busca') ?? ''
  const { courses } = useCatalog()
  const summary = useCourseSummary()
  const courseCategories = useMemo(
    () => Array.from(new Set(courses.map((course) => course.category))).sort((a, b) => a.localeCompare(b, 'pt-BR')),
    [courses],
  )
  const [query, setQuery] = useState(busca)

  useEffect(() => {
    setQuery(busca)
    setPage(1)
  }, [busca])
  const [filter, setFilter] = useState<Filter>('todos')
  const [category, setCategory] = useState('Todas')
  const [sort, setSort] = useState<SortKey>('recentes')
  const [view, setView] = useState<ViewMode>('grid')
  const [requestedPage, setPage] = useState(1)
  const [openKpi, setOpenKpi] = useState<CourseKpiKey | null>(null)
  const { openCourse, element: courseOpener } = useCourseOpener()
  const { trails } = useTrails()
  const certificatesCount =
    courses.filter((course) => course.certificate?.code).length +
    trails.filter((trail) => trail.certificate.code).length

  const counts = useMemo(
    () => ({
      todos: courses.length,
      em_andamento: courses.filter((c) => c.status === 'em_andamento').length,
      pendente: courses.filter((c) => c.status === 'pendente').length,
      concluido: courses.filter((c) => c.status === 'concluido').length,
    }),
    [courses],
  )

  const filtered = useMemo(() => {
    const value = normalize(query.trim())
    const list = courses.filter((course) => {
      const matchesFilter = filter === 'todos' || course.status === filter
      const matchesCategory = category === 'Todas' || course.category === category
      const matchesQuery =
        !value ||
        normalize(course.title).includes(value) ||
        normalize(course.category).includes(value) ||
        normalize(instructorById[course.instructorId]?.name ?? '').includes(value)
      return matchesFilter && matchesCategory && matchesQuery
    })

    const sorted = [...list]
    if (sort === 'progresso') sorted.sort((a, b) => b.progress - a.progress)
    if (sort === 'duracao') sorted.sort((a, b) => b.durationHours - a.durationHours)
    if (sort === 'pontuacao') sorted.sort((a, b) => b.points - a.points)
    return sorted
  }, [category, courses, filter, query, sort])

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE))
  const page = Math.min(requestedPage, totalPages)

  const pageItems = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE)
  const rangeStart = filtered.length === 0 ? 0 : (page - 1) * PAGE_SIZE + 1
  const rangeEnd = Math.min(filtered.length, page * PAGE_SIZE)

  // Qualquer mudança de filtro volta para a primeira página.
  const changeQuery = (value: string) => {
    setQuery(value)
    setPage(1)
  }
  const changeFilter = (value: Filter) => {
    setFilter(value)
    setPage(1)
  }
  const changeCategory = (value: string) => {
    setCategory(value)
    setPage(1)
  }
  const changeSort = (value: SortKey) => {
    setSort(value)
    setPage(1)
  }

  const inProgress = summary.inProgress
  const notStarted = summary.pending
  const remainingMinutes = Math.round(
    inProgress.reduce((sum, c) => sum + c.durationHours * 60 * (1 - c.progress / 100), 0),
  )
  const notStartedMinutes = Math.round(notStarted.reduce((sum, c) => sum + c.durationHours * 60, 0))
  const inProgressAverage = Math.round(
    inProgress.reduce((sum, c) => sum + c.progress, 0) / Math.max(1, inProgress.length),
  )
  const annualPercent = summary.goalPercent

  const tabs: { value: Filter; label: string }[] = [
    { value: 'todos', label: `Todos (${counts.todos})` },
    { value: 'em_andamento', label: `Em andamento (${counts.em_andamento})` },
    { value: 'pendente', label: `Não iniciados (${counts.pendente})` },
    { value: 'concluido', label: `Concluídos (${counts.concluido})` },
  ]

  return (
    <div className="mx-auto flex w-full max-w-[1600px] flex-col pb-12">
      <div className="mb-8 flex flex-col justify-between gap-4 md:flex-row md:items-end">
        <div className="flex max-w-3xl flex-col">
          <div className="mb-1 flex items-center gap-2">
            <span className="font-display text-[11px] font-semibold tracking-widest text-accent uppercase">
              Universidade Só Aço
            </span>
          </div>
          <h1 className="font-display text-[32px] leading-10 font-bold tracking-tight text-ink">Meus cursos</h1>
          <p className="mt-1 text-sm leading-relaxed text-muted">
            Continue seus cursos, conclua os obrigatórios e explore novos conteúdos.
          </p>
        </div>
        <div data-tour="courses-actions" className="flex items-center gap-3 self-start md:self-auto">
          <button
            type="button"
            onClick={() => setOpenKpi('certificados')}
            className="inline-flex items-center gap-2 rounded-xl border border-line bg-elevated px-4 py-2.5 font-display text-xs font-medium text-ink shadow-sm transition-colors hover:border-accent/40 hover:bg-fill"
          >
            <Award size={18} className="text-accent" />
            Certificados
          </button>
        </div>
      </div>

      <div data-tour="courses-kpis" className="mb-12 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <button
          type="button"
          onClick={() => setOpenKpi('em_andamento')}
          aria-label="Ver origem de Em andamento"
          className="group relative flex flex-col justify-between overflow-hidden rounded-2xl border border-line bg-elevated p-4 text-left shadow-lg transition-all hover:border-accent/40"
        >
          <div className="mb-3 flex items-center justify-between">
            <span className="font-display text-[11px] font-semibold tracking-wider text-muted uppercase">Em andamento</span>
            <div className="flex h-8 w-8 items-center justify-center rounded-xl border border-line bg-fill text-accent">
              <Timer size={18} />
            </div>
          </div>
          <div>
            <div className="flex items-baseline gap-2">
              <span className="font-display text-2xl leading-8 font-bold text-ink">{inProgress.length}</span>
              <span className="text-xs text-muted">iniciados</span>
            </div>
            <p className="mt-1 flex items-center gap-1 text-xs font-medium text-accent">
              <Clock3 size={14} />~{formatMinutes(remainingMinutes)} restantes
            </p>
          </div>
          <div className="absolute right-0 bottom-0 left-0 h-1 bg-canvas">
            <div className="h-full rounded-full bg-accent" style={{ width: `${inProgressAverage}%` }} />
          </div>
        </button>

        <button
          type="button"
          onClick={() => setOpenKpi('nao_iniciados')}
          aria-label="Ver origem de Não iniciados"
          className="group relative flex flex-col justify-between overflow-hidden rounded-2xl border border-line bg-elevated p-4 text-left shadow-lg transition-all hover:border-accent/40"
        >
          <div className="mb-3 flex items-center justify-between">
            <span className="font-display text-[11px] font-semibold tracking-wider text-muted uppercase">Não iniciados</span>
            <div className="flex h-8 w-8 items-center justify-center rounded-xl border border-line bg-fill text-accent">
              <BookOpen size={18} />
            </div>
          </div>
          <div>
            <div className="flex items-baseline gap-2">
              <span className="font-display text-2xl leading-8 font-bold text-ink">{notStarted.length}</span>
              <span className="text-xs text-muted">destinados</span>
            </div>
            <p className="mt-1 flex items-center gap-1 text-xs font-medium text-accent">
              <Clock3 size={14} />~{formatMinutes(notStartedMinutes)} para começar
            </p>
          </div>
          <div className="absolute right-0 bottom-0 left-0 h-1 bg-canvas">
            <div className="h-full w-full rounded-full bg-accent/40" />
          </div>
        </button>

        <button
          type="button"
          onClick={() => setOpenKpi('certificados')}
          aria-label="Ver origem de Certificados"
          className="group relative flex flex-col justify-between overflow-hidden rounded-2xl border border-line bg-elevated p-4 text-left shadow-lg transition-all hover:border-accent-2/40"
        >
          <div className="mb-3 flex items-center justify-between">
            <span className="font-display text-[11px] font-semibold tracking-wider text-muted uppercase">Certificados</span>
            <div className="flex h-8 w-8 items-center justify-center rounded-xl border border-accent-2/30 bg-accent-2/15 text-accent-2">
              <BadgeCheck size={18} />
            </div>
          </div>
          <div>
            <div className="flex items-baseline gap-2">
              <span className="font-display text-2xl leading-8 font-bold text-ink">{certificatesCount}</span>
              <span className="text-xs text-muted">emitidos</span>
            </div>
            <span className="mt-1 flex items-center gap-1 font-display text-xs font-medium text-accent-2">
              Ver origem <ArrowRight size={14} />
            </span>
          </div>
          <div className="absolute right-0 bottom-0 left-0 h-1 bg-canvas">
            <div className="h-full w-full rounded-full bg-accent-2" />
          </div>
        </button>

        <button
          type="button"
          onClick={() => setOpenKpi('meta')}
          aria-label="Ver origem de Meta anual"
          className="group relative flex flex-col justify-between overflow-hidden rounded-2xl border border-line bg-elevated p-4 text-left shadow-lg transition-all hover:border-accent/40"
        >
          <div className="mb-3 flex items-center justify-between">
            <span className="font-display text-[11px] font-semibold tracking-wider text-muted uppercase">Meta anual</span>
            <div className="flex h-8 w-8 items-center justify-center rounded-xl border border-line bg-fill text-accent">
              <TrendingUp size={18} />
            </div>
          </div>
          <div>
            <div className="flex items-baseline justify-between">
              <span className="font-display text-2xl leading-8 font-bold text-ink">{annualPercent}%</span>
              <span className="font-display text-xs font-medium text-muted">
                {summary.studiedHours}h / {formatNumber(summary.targetHours)}h
              </span>
            </div>
            <div className="mt-2 h-2 w-full overflow-hidden rounded-full border border-line/60 bg-canvas">
              <div className="h-full rounded-full bg-gradient-to-r from-accent to-accent-strong" style={{ width: `${annualPercent}%` }} />
            </div>
          </div>
          <div className="absolute right-0 bottom-0 left-0 h-1 bg-canvas">
            <div className="h-full rounded-full bg-accent" style={{ width: `${annualPercent}%` }} />
          </div>
        </button>
      </div>

      {trails.length > 0 ? (
        <section data-tour="courses-trails" className="mb-8 rounded-3xl border border-line bg-surface p-5 shadow-card sm:p-6">
          <SectionHeader
            icon={<Route size={18} />}
            title="Minhas trilhas"
            subtitle="Sequências de cursos pensadas para você."
            count={`${trails.length} ${trails.length === 1 ? 'trilha' : 'trilhas'}`}
          />
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
            {trails.map((trail) => (
              <TrailCard key={trail.id} trail={trail} onOpen={() => navigate(`/trilha/${trail.id}`)} />
            ))}
          </div>
        </section>
      ) : null}

      <section className="rounded-3xl border border-line bg-surface p-5 shadow-card sm:p-6">
        <SectionHeader
          icon={<BookOpen size={18} />}
          title="Cursos"
          subtitle="Todos os cursos destinados a você, inclusive os das trilhas."
          count={`${courses.length} ${courses.length === 1 ? 'curso' : 'cursos'}`}
        />

        <div className="mb-5 flex flex-col gap-4 rounded-2xl border border-line bg-elevated p-4">
          <div data-tour="courses-filters" className="flex flex-col justify-between gap-3 lg:flex-row lg:items-center">
            <label className="flex max-w-xl flex-1 items-center rounded-xl border border-line bg-fill px-4 py-2 shadow-inner transition-colors focus-within:border-accent/60">
              <Search size={20} className="mr-2 text-muted" />
              <input
                value={query}
                onChange={(event) => changeQuery(event.target.value)}
                placeholder="Buscar curso, categoria ou instrutor..."
                className="w-full bg-transparent text-xs text-ink placeholder:text-muted focus:outline-none"
              />
              {query ? (
                <button type="button" aria-label="Limpar busca" onClick={() => changeQuery('')} className="text-muted hover:text-ink">
                  <X size={18} />
                </button>
              ) : null}
            </label>

            <div className="flex flex-wrap items-center gap-2 sm:gap-3">
              <div className="relative inline-block text-left">
                <select
                  value={category}
                  onChange={(event) => changeCategory(event.target.value)}
                  className="cursor-pointer appearance-none rounded-xl border border-line bg-fill py-2.5 pr-9 pl-4 font-display text-xs font-semibold text-ink shadow-sm transition-colors hover:border-accent/40 focus:outline-none"
                >
                  <option value="Todas">Todas</option>
                  {courseCategories.map((item) => (
                    <option key={item} value={item}>{item}</option>
                  ))}
                </select>
                <ChevronDown size={18} className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-muted" />
              </div>
              <div className="relative inline-block text-left">
                <select
                  value={sort}
                  onChange={(event) => changeSort(event.target.value as SortKey)}
                  className="cursor-pointer appearance-none rounded-xl border border-line bg-fill py-2.5 pr-9 pl-4 font-display text-xs font-semibold text-ink shadow-sm transition-colors hover:border-accent/40 focus:outline-none"
                >
                  {(Object.keys(sortLabels) as SortKey[]).map((key) => (
                    <option key={key} value={key}>{sortLabels[key]}</option>
                  ))}
                </select>
                <ArrowUpDown size={16} className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-muted" />
              </div>
              <div className="hidden h-6 w-px bg-line sm:block" />
              <div className="flex items-center rounded-xl border border-line bg-fill p-1 shadow-inner">
                <button
                  type="button"
                  title="Visualização em grade"
                  onClick={() => setView('grid')}
                  className={cn('flex items-center justify-center rounded-lg p-1.5 transition-all', view === 'grid' ? 'bg-elevated text-accent shadow-sm' : 'text-muted hover:text-ink')}
                >
                  <LayoutGrid size={18} />
                </button>
                <button
                  type="button"
                  title="Visualização em lista"
                  onClick={() => setView('list')}
                  className={cn('flex items-center justify-center rounded-lg p-1.5 transition-all', view === 'list' ? 'bg-elevated text-accent shadow-sm' : 'text-muted hover:text-ink')}
                >
                  <List size={18} />
                </button>
              </div>
            </div>
          </div>

          <div data-tour="courses-tabs" className="flex items-center gap-1 overflow-x-auto pb-1">
            {tabs.map((tab) => (
              <button
                key={tab.value}
                type="button"
                onClick={() => changeFilter(tab.value)}
                className={cn(
                  'flex items-center gap-1.5 rounded-full border px-4 py-1.5 font-display text-xs whitespace-nowrap transition-colors',
                  filter === tab.value
                    ? 'border-accent bg-accent font-semibold text-accent-ink shadow-sm'
                    : 'border-transparent text-muted hover:border-line hover:bg-fill hover:text-ink',
                )}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {pageItems.length === 0 ? (
          <div className="flex flex-col items-center gap-3 rounded-2xl border border-dashed border-line px-6 py-7 text-center text-sm text-muted">
            <AmigacoPose pose="busca" className="h-24" />
            {courses.length === 0
              ? 'Nenhum curso foi destinado a você ainda.'
              : 'Nenhum curso encontrado com esses filtros.'}
          </div>
        ) : (
          <div data-tour="courses-grid" className={cn(view === 'grid' ? 'grid grid-cols-1 gap-3 overflow-visible px-1 pt-2 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4' : 'flex flex-col gap-1')}>
            {pageItems.map((course) => (
              <CourseCard key={course.id} course={course} view={view} onOpen={() => openCourse(course)} />
            ))}
          </div>
        )}

        <div className="mt-6 flex flex-col items-center justify-between gap-4 border-t border-line pt-5 sm:flex-row">
          <div className="text-xs text-muted">
            Exibindo <span className="font-bold text-ink">{rangeStart}-{rangeEnd}</span> de{' '}
            <span className="font-bold text-ink">{filtered.length}</span> cursos
          </div>
          <div className="flex items-center gap-1">
            <button
              type="button"
              aria-label="Página anterior"
              disabled={page === 1}
              onClick={() => setPage((value) => Math.max(1, value - 1))}
              className="rounded-xl border border-line bg-fill p-2 text-muted transition-colors hover:text-ink disabled:opacity-70"
            >
              <ChevronLeft size={18} />
            </button>
            {Array.from({ length: totalPages }, (_, index) => index + 1).map((number) => (
              <button
                key={number}
                type="button"
                onClick={() => setPage(number)}
                className={cn(
                  'flex h-9 w-9 items-center justify-center rounded-xl font-display text-xs transition-colors',
                  number === page
                    ? 'bg-accent font-bold text-accent-ink shadow-md'
                    : 'border border-line bg-fill text-ink hover:border-accent/40',
                )}
              >
                {number}
              </button>
            ))}
            <button
              type="button"
              aria-label="Próxima página"
              disabled={page === totalPages}
              onClick={() => setPage((value) => Math.min(totalPages, value + 1))}
              className="rounded-xl border border-line bg-fill p-2 text-ink transition-colors hover:border-accent/40 disabled:opacity-70"
            >
              <ChevronRight size={18} />
            </button>
          </div>
        </div>
      </section>

      <CourseKpiOriginModal
        card={openKpi}
        courses={courses}
        trails={trails}
        summary={summary}
        onClose={() => setOpenKpi(null)}
        onOpenCourse={openCourse}
      />
      {courseOpener}
    </div>
  )
}
