import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ArrowRight } from 'lucide-react'
import { useCourseOpener } from '@/components/certificates/useCourseOpener'
import { CourseCard } from '@/components/content/CourseCard'
import { PillTabs } from '@/components/ui/PillTabs'
import { useCatalog, useCourseSummary } from '@/context/CatalogContext'
import type { CourseStatus } from '@/types'

type Filter = 'todos' | CourseStatus

const filters: { value: Filter; label: string }[] = [
  { value: 'todos', label: 'Todos' },
  { value: 'em_andamento', label: 'Em andamento' },
  { value: 'pendente', label: 'Não iniciados' },
  { value: 'concluido', label: 'Concluídos' },
]

export function MyCoursesSection() {
  const navigate = useNavigate()
  const [filter, setFilter] = useState<Filter>('todos')
  const { openCourse, element: courseOpener } = useCourseOpener()
  const { courses } = useCatalog()
  const { featured } = useCourseSummary()

  const visible = useMemo(() => {
    if (filter === 'todos') return featured.length > 0 ? featured : courses.slice(0, 3)
    return courses.filter((course) => course.status === filter).slice(0, 3)
  }, [courses, featured, filter])

  return (
    <section
      id="tour-courses"
      className="flex h-full flex-col gap-4 rounded-2xl border border-line bg-elevated p-4 shadow-md sm:p-6"
    >
      <div className="flex flex-col justify-between gap-3 border-b border-line/80 pb-3 sm:flex-row sm:items-center">
        <div>
          <h2 className="font-display text-xl leading-7 font-semibold tracking-tight text-ink">Meus cursos</h2>
          <p className="text-xs text-muted">Continue de onde parou</p>
        </div>
        <PillTabs value={filter} options={filters} onChange={setFilter} />
      </div>

      {visible.length === 0 ? (
        <div className="flex flex-1 items-center justify-center rounded-xl border border-dashed border-line p-8 text-center text-sm text-muted">
          {courses.length === 0 ? 'Nenhum curso foi destinado a você ainda.' : 'Nenhum curso nesta categoria.'}
        </div>
      ) : (
        <div className="flex snap-x snap-mandatory scroll-px-4 gap-3 overflow-x-auto [scrollbar-width:none] max-sm:-mx-4 max-sm:px-4 sm:grid sm:grid-cols-2 sm:overflow-visible md:grid-cols-3 [&::-webkit-scrollbar]:hidden">
          {visible.map((course) => (
            <div key={course.id} className="w-[66%] shrink-0 snap-start only:w-full sm:w-auto">
              <CourseCard course={course} onOpen={() => openCourse(course)} />
            </div>
          ))}
        </div>
      )}

      <button
        type="button"
        onClick={() => navigate('/conteudos')}
        className="mt-auto inline-flex items-center gap-1.5 self-end font-display max-sm:-m-2 max-sm:p-2 text-xs font-semibold text-accent hover:underline"
      >
        Ver todos os cursos <ArrowRight size={14} />
      </button>
      {courseOpener}
    </section>
  )
}
