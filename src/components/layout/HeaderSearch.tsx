import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { useNavigate } from 'react-router-dom'
import { BookOpen, LayoutGrid, Search, X } from 'lucide-react'
import { useCatalog } from '@/context/CatalogContext'
import { useSessionUser } from '@/context/AuthContext'
import { canAccessPath, pageMeta } from '@/data/navigation'
import { useClickOutside } from '@/hooks/useClickOutside'
import { cn } from '@/lib/cn'

const screens = Object.entries(pageMeta)
  .filter(([to]) => !to.includes(':'))
  .map(([to, meta]) => ({
    to,
    label: meta.title,
    subtitle: meta.subtitle,
  }))

function normalize(text: string) {
  return text
    .toLocaleLowerCase('pt-BR')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
}

function useSearchResults(typedQuery: string) {
  const { courses } = useCatalog()
  const { role } = useSessionUser()

  return useMemo(() => {
    const value = normalize(typedQuery)
    if (!value) return { screens: [], courses: [] }
    return {
      screens: screens
        .filter((screen) => canAccessPath(screen.to, role))
        .filter(
          (screen) => normalize(screen.label).includes(value) || normalize(screen.subtitle).includes(value),
        )
        .slice(0, 4),
      courses: courses
        .filter(
          (course) => normalize(course.title).includes(value) || normalize(course.category).includes(value),
        )
        .slice(0, 5),
    }
  }, [courses, role, typedQuery])
}

type SearchResults = ReturnType<typeof useSearchResults>

function ResultRow({ icon, title, subtitle, onClick }: { icon: ReactNode; title: string; subtitle: string; onClick: () => void }) {
  return (
    <button
      type="button"
      className="flex w-full items-center gap-3 px-4 py-3 text-left hover:bg-fill active:bg-fill md:py-2.5"
      onClick={onClick}
    >
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-fill text-accent md:h-8 md:w-8">{icon}</span>
      <span className="min-w-0">
        <span className="block truncate text-sm font-semibold text-ink">{title}</span>
        <span className="block truncate text-xs text-muted">{subtitle}</span>
      </span>
    </button>
  )
}

function ResultList({
  results,
  query,
  onCourse,
  onScreen,
}: {
  results: SearchResults
  query: string
  onCourse: (title: string) => void
  onScreen: (to: string) => void
}) {
  if (results.screens.length === 0 && results.courses.length === 0) {
    return <p className="px-4 py-4 text-sm text-muted">Nenhum resultado para “{query}”.</p>
  }
  const heading = 'px-4 pt-3 pb-1 text-[11px] font-semibold tracking-[0.12em] text-muted uppercase'
  return (
    <>
      {results.courses.length ? (
        <>
          <p className={heading}>Cursos</p>
          {results.courses.map((course) => (
            <ResultRow
              key={course.id}
              icon={<BookOpen size={15} />}
              title={course.title}
              subtitle={`${course.category} · ${course.progress}%`}
              onClick={() => onCourse(course.title)}
            />
          ))}
        </>
      ) : null}
      {results.screens.length ? (
        <>
          <p className={cn(heading, results.courses.length > 0 && 'mt-1 border-t border-line')}>Telas</p>
          {results.screens.map((screen) => (
            <ResultRow
              key={screen.to}
              icon={<LayoutGrid size={15} />}
              title={screen.label}
              subtitle={screen.subtitle}
              onClick={() => onScreen(screen.to)}
            />
          ))}
        </>
      ) : null}
    </>
  )
}

/** Busca no celular: o ícone do cabeçalho abre a busca em tela cheia. */
export function HeaderSearchButton({ className }: { className?: string }) {
  const [open, setOpen] = useState(false)
  return (
    <>
      <button type="button" className={className} aria-label="Buscar cursos e telas" onClick={() => setOpen(true)}>
        <Search size={20} strokeWidth={1.8} />
      </button>
      {open ? <SearchOverlay onClose={() => setOpen(false)} /> : null}
    </>
  )
}

function SearchOverlay({ onClose }: { onClose: () => void }) {
  const navigate = useNavigate()
  const { courses } = useCatalog()
  const [query, setQuery] = useState('')
  const typedQuery = query.trim()
  const results = useSearchResults(typedQuery)
  const recent = useMemo(
    () => ({ screens: [], courses: courses.filter((course) => course.status === 'em_andamento').slice(0, 5) }),
    [courses],
  )

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [onClose])

  const go = (path: string) => {
    onClose()
    navigate(path)
  }
  const openContents = (term: string) => go(`/conteudos?busca=${encodeURIComponent(term)}`)

  return createPortal(
    <div role="dialog" aria-modal="true" aria-label="Buscar" className="soaco-search-overlay">
      <form
        className="flex items-center gap-2 border-b border-line px-3 py-2.5"
        onSubmit={(event) => {
          event.preventDefault()
          if (results.courses[0]) openContents(typedQuery)
          else if (results.screens[0]) go(results.screens[0].to)
        }}
      >
        <label className="flex h-11 min-w-0 flex-1 items-center rounded-xl border border-line bg-fill pl-3 text-muted focus-within:border-accent/60">
          <Search size={18} className="shrink-0" />
          <input
            autoFocus
            enterKeyHint="search"
            autoComplete="off"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Buscar cursos e telas"
            aria-label="Buscar cursos e telas"
            className="h-full min-w-0 flex-1 bg-transparent px-2.5 text-ink outline-none placeholder:text-muted"
          />
          {query ? (
            <button type="button" aria-label="Limpar busca" onClick={() => setQuery('')} className="flex h-11 w-11 items-center justify-center">
              <X size={18} />
            </button>
          ) : null}
        </label>
        <button type="button" onClick={onClose} className="h-11 shrink-0 px-2 text-sm font-semibold text-accent">
          Cancelar
        </button>
      </form>
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain pb-6">
        {typedQuery ? (
          <ResultList results={results} query={query} onCourse={openContents} onScreen={go} />
        ) : recent.courses.length > 0 ? (
          <>
            <p className="px-4 pt-4 text-sm font-semibold text-ink">Continue de onde parou</p>
            <ResultList results={recent} query="" onCourse={openContents} onScreen={go} />
          </>
        ) : (
          <p className="px-4 py-6 text-center text-sm text-muted">Digite o nome de um curso ou de uma tela.</p>
        )}
      </div>
    </div>,
    document.body,
  )
}

export function HeaderSearch({ className }: { className?: string }) {
  const navigate = useNavigate()
  const rootRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const [query, setQuery] = useState('')
  const [focused, setFocused] = useState(false)

  const typedQuery = query.trim()
  const showResults = typedQuery.length > 0
  const results = useSearchResults(typedQuery)

  const close = () => {
    setQuery('')
    setFocused(false)
    inputRef.current?.blur()
  }

  const openContents = (term: string) => {
    const busca = term.trim()
    navigate(busca ? `/conteudos?busca=${encodeURIComponent(busca)}` : '/conteudos')
    close()
  }

  useClickOutside(rootRef, close, showResults || focused)

  return (
    <div ref={rootRef} className={cn('relative w-full max-w-[420px]', className)}>
      <label className="flex h-11 w-full items-center rounded-lg bg-surface text-muted ring-1 ring-line transition focus-within:ring-[var(--soaco-accent)]">
        <Search size={18} strokeWidth={1.8} className="ml-3.5 shrink-0" />
        <input
          ref={inputRef}
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          onKeyDown={(event) => {
            if (event.key === 'Escape') close()
            if (event.key === 'Enter') {
              if (results.courses[0]) {
                openContents(typedQuery)
                return
              }
              const screen = results.screens[0]?.to
              if (screen) {
                navigate(screen)
                close()
              }
            }
          }}
          placeholder="Buscar cursos..."
          aria-label="Buscar cursos"
          className="h-full min-w-0 flex-1 bg-transparent pr-3 pl-2.5 text-sm text-ink outline-none placeholder:text-muted"
        />
      </label>

      {showResults ? (
        <div className="absolute top-[calc(100%+0.6rem)] left-0 z-[80] w-full min-w-80 overflow-hidden rounded-xl border border-line bg-elevated shadow-float">
          <ResultList
            results={results}
            query={query}
            onCourse={openContents}
            onScreen={(to) => {
              navigate(to)
              close()
            }}
          />
        </div>
      ) : null}
    </div>
  )
}
