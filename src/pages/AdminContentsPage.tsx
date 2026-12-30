import { useCallback, useEffect, useMemo, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { Eye, Layers, ListOrdered, Plus, RefreshCw, Settings, Trash2, UsersRound } from 'lucide-react'
import { AssignAudienceDialog } from '@/components/admin/AssignAudienceDialog'
import { AdminTrailsPanel } from '@/components/admin/AdminTrailsPanel'
import { ResolvableCourseCover } from '@/components/content/CourseCover'
import { PillTabs } from '@/components/ui/PillTabs'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { ConfirmDialog } from '@/components/ui/ConfirmDialog'
import { DataTable, type DataTableColumn } from '@/components/ui/DataTable'
import { EmptyState } from '@/components/ui/EmptyState'
import { Spinner } from '@/components/ui/Spinner'
import { useCatalog } from '@/context/CatalogContext'
import { useFeedback } from '@/context/FeedbackContext'
import { courseAdminApi } from '@/lib/adminApi'
import { documentKindLabel } from '@/lib/documents'
import { formatDate, formatMinutes, formatNumber } from '@/lib/format'
import { studentPreviewPath } from '@/lib/studentPreview'
import { videoProviderLabel } from '@/lib/videoEmbed'
import type { AdminCourse } from '@/types'

function courseUnits(course: AdminCourse) {
  return course.stages.flatMap((stage) => (stage.children.length > 0 ? stage.children : [stage]))
}

function primeiroVideo(course: AdminCourse) {
  return courseUnits(course).find((unit) => unit.kind === 'video' && unit.videoUrl)?.videoUrl ?? null
}

function contentValues(course: AdminCourse) {
  const values = courseUnits(course).flatMap((unit) =>
    unit.kind === 'video'
      ? [unit.videoProvider ? videoProviderLabel[unit.videoProvider] : 'Vídeo']
      : unit.kind === 'exam'
        ? ['Prova']
        : unit.documents.map((doc) => documentKindLabel(doc.mime, doc.name)),
  )
  return values.length > 0 ? [...new Set(values)] : ['Sem conteúdo']
}

function stagesLabel(count: number) {
  return `${count} etapa${count === 1 ? '' : 's'}`
}

/** Etapas do pipeline. Subetapas ficam dentro delas e não entram nessa conta. */
function stageCount(course: AdminCourse) {
  return course.stages.length
}

function hoursLabel(hours: number) {
  return Number.isInteger(hours) ? `${hours}h` : formatMinutes(Math.round(hours * 60))
}

export function AdminContentsPage() {
  const navigate = useNavigate()
  const [params, setParams] = useSearchParams()
  const tab: 'cursos' | 'trilhas' = params.get('aba') === 'trilhas' ? 'trilhas' : 'cursos'
  const { showToast } = useFeedback()
  const { reload: reloadCatalog } = useCatalog()
  const [courses, setCourses] = useState<AdminCourse[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [removing, setRemoving] = useState<AdminCourse | null>(null)
  const [assigning, setAssigning] = useState<AdminCourse | null>(null)

  const load = useCallback(async () => {
    setError(null)
    try {
      setCourses(await courseAdminApi.list())
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Não foi possível carregar os cursos.')
    }
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  const removeCourse = async (confirmation: string) => {
    if (!removing) return
    try {
      await courseAdminApi.remove(removing.id, confirmation)
      setCourses((current) => current?.filter((item) => item.id !== removing.id) ?? current)
      reloadCatalog()
      showToast(`"${removing.title}" foi excluído.`)
      setRemoving(null)
    } catch (caught) {
      showToast(caught instanceof Error ? caught.message : 'Não foi possível excluir o curso.')
    }
  }

  const columns = useMemo<DataTableColumn<AdminCourse>[]>(
    () => [
      {
        key: 'title',
        header: 'Curso',
        filterValues: (course) => [course.title],
        className: 'md:whitespace-nowrap',
        render: (course) => (
          <div className="flex items-center gap-3">
            <ResolvableCourseCover
              accent="navy"
              icon={course.coverImage || primeiroVideo(course) ? 'book' : 'clipboard'}
              image={course.coverImage}
              videoUrl={course.coverImage ? null : primeiroVideo(course)}
              title={course.title}
              compact
              className="h-11 w-20 shrink-0 rounded-lg"
            />
            <div className="min-w-0">
              <p className="font-display text-sm leading-snug font-semibold text-ink md:whitespace-nowrap">{course.title}</p>
              <p className="text-[11px] text-muted md:whitespace-nowrap">{course.category}</p>
            </div>
          </div>
        ),
      },
      {
        key: 'stages',
        header: 'Etapas',
        filterValues: (course) => [stagesLabel(stageCount(course))],
        sortValue: (course) => stageCount(course),
        sortLabels: { asc: 'Menos etapas primeiro', desc: 'Mais etapas primeiro' },
        optionOrder: 'sort-asc',
        className: 'whitespace-nowrap',
        render: (course) => (
          <span className="inline-flex items-center gap-1.5 text-muted">
            <Layers size={15} className="text-accent" />
            {stagesLabel(stageCount(course))}
          </span>
        ),
      },
      {
        key: 'content',
        header: 'Conteúdo',
        filterValues: contentValues,
        className: 'whitespace-nowrap text-muted',
        render: (course) => contentValues(course).join(', '),
      },
      {
        key: 'sequential',
        header: 'Sequência',
        filterValues: (course) => [course.sequential ? 'Obrigatória' : 'Livre'],
        className: 'whitespace-nowrap text-muted',
        render: (course) =>
          course.sequential ? (
            <span className="inline-flex items-center gap-1.5 font-semibold text-ink">
              <ListOrdered size={15} className="text-accent" /> Obrigatória
            </span>
          ) : (
            'Livre'
          ),
      },
      {
        key: 'mandatory',
        header: 'Obrigatório',
        filterValues: (course) => [
          course.mandatory ? (course.dueBusinessDays ? `Sim · ${course.dueBusinessDays} dias úteis` : 'Sim') : 'Não',
        ],
        className: 'whitespace-nowrap text-muted',
        render: (course) =>
          course.mandatory ? (
            <span className="font-semibold text-ink">
              Sim
              {course.dueBusinessDays ? (
                <span className="font-normal text-muted"> · {course.dueBusinessDays} dias úteis</span>
              ) : null}
            </span>
          ) : (
            'Não'
          ),
      },
      {
        key: 'duration',
        header: 'Carga',
        filterValues: (course) => [hoursLabel(course.durationHours)],
        sortValue: (course) => course.durationHours,
        sortLabels: { asc: 'Menor carga primeiro', desc: 'Maior carga primeiro' },
        optionOrder: 'sort-asc',
        className: 'whitespace-nowrap text-muted',
        render: (course) => hoursLabel(course.durationHours),
      },
      {
        key: 'points',
        header: 'Pontos',
        filterValues: (course) => [`${formatNumber(course.points)} pts`],
        sortValue: (course) => course.points,
        sortLabels: { asc: 'Menos pontos primeiro', desc: 'Mais pontos primeiro' },
        optionOrder: 'sort-desc',
        className: 'whitespace-nowrap text-muted',
        render: (course) => `${formatNumber(course.points)} pts`,
      },
      {
        key: 'createdAt',
        header: 'Cadastrado em',
        filterValues: (course) => [formatDate(course.createdAt)],
        sortValue: (course) => new Date(course.createdAt).getTime(),
        sortLabels: { asc: 'Mais antigo primeiro', desc: 'Mais recente primeiro' },
        optionOrder: 'sort-desc',
        className: 'whitespace-nowrap text-muted',
        render: (course) => formatDate(course.createdAt),
      },
      {
        key: 'actions',
        header: 'Ações',
        align: 'right',
        render: (course) => (
          <div className="flex justify-end gap-1">
            <button
              type="button"
              title="Destinar"
              data-label="Destinar"
              aria-label={`Destinar ${course.title}`}
              onClick={() => setAssigning(course)}
              className="rounded-lg p-2 text-muted transition hover:bg-fill hover:text-ink"
            >
              <UsersRound size={16} />
            </button>
            <button
              type="button"
              title="Ver configurações do curso"
              data-label="Configurar"
              aria-label={`Ver configurações do curso ${course.title}`}
              onClick={() => navigate(`/admin/conteudos/${course.id}/editar`)}
              className="rounded-lg p-2 text-muted transition hover:bg-fill hover:text-ink"
            >
              <Settings size={16} />
            </button>
            <button
              type="button"
              title="Testar visão aluno"
              data-label="Simular"
              aria-label={`Testar visão aluno de ${course.title}`}
              onClick={() => navigate(studentPreviewPath(`/aula/${course.id}`, true))}
              className="rounded-lg p-2 text-muted transition hover:bg-fill hover:text-ink"
            >
              <Eye size={16} />
            </button>
            <button
              type="button"
              title="Excluir"
              data-label="Excluir"
              aria-label={`Excluir ${course.title}`}
              onClick={() => setRemoving(course)}
              className="rounded-lg p-2 text-muted transition hover:bg-fill hover:text-danger"
            >
              <Trash2 size={16} />
            </button>
          </div>
        ),
      },
    ],
    [navigate, setAssigning],
  )

  return (
    <div className="mx-auto flex w-full max-w-[1600px] flex-col pb-4 sm:pb-12">
      <div className="mb-4 flex flex-col justify-between sm:mb-6 gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="font-display text-[11px] font-semibold tracking-widest text-accent uppercase">Governança</p>
          <h1 className="mt-1 font-display text-2xl leading-8 font-bold sm:text-[32px] sm:leading-10 tracking-tight text-ink">
            Gestão de conteúdos
          </h1>
          <p className="mt-1 text-sm text-muted">Cadastre os cursos e as trilhas e defina para quem cada um vai.</p>
        </div>
        {tab === 'trilhas' ? (
          <Button data-tour="admin-trails-new" className="max-sm:h-11" icon={<Plus size={16} />} onClick={() => navigate('/admin/trilhas/nova')}>
            Nova trilha
          </Button>
        ) : (
          <Button data-tour="admin-courses-new" className="max-sm:h-11" icon={<Plus size={16} />} onClick={() => navigate('/admin/conteudos/novo')}>
            Novo curso
          </Button>
        )}
      </div>

      <PillTabs
        value={tab}
        onChange={(value) => setParams(value === 'cursos' ? {} : { aba: value }, { replace: true })}
        options={[
          { value: 'cursos', label: 'Cursos', count: courses?.length },
          { value: 'trilhas', label: 'Trilhas' },
        ]}
        size="md"
        className="mb-4 self-start max-sm:self-stretch sm:mb-6"
      />

      {tab === 'trilhas' ? (
        <AdminTrailsPanel />
      ) : error ? (
        <Card className="flex flex-col items-center gap-4 p-8 text-center">
          <p className="text-sm text-muted">{error}</p>
          <Button variant="secondary" icon={<RefreshCw size={16} />} onClick={() => void load()}>
            Tentar novamente
          </Button>
        </Card>
      ) : !courses ? (
        <div className="flex min-h-[40vh] items-center justify-center">
          <Spinner className="h-8 w-8" />
        </div>
      ) : courses.length === 0 ? (
        <Card>
          <EmptyState
            icon={<Plus size={26} />}
            title="Nenhum curso cadastrado ainda"
            description="Monte as etapas com vídeos (YouTube, Vimeo ou Loom) ou documentos PDF, Word e Excel."
            action={<Button onClick={() => navigate('/admin/conteudos/novo')}>Cadastrar curso</Button>}
          />
        </Card>
      ) : (
        <div data-tour="admin-courses-table">
          <DataTable
            rows={courses}
            columns={columns}
            rowKey={(course) => course.id}
            search={{ placeholder: 'Buscar curso ou categoria...', text: (course) => `${course.title} ${course.category}` }}
            initialSort={{ key: 'createdAt', direction: 'desc' }}
            itemLabel={{ singular: 'curso', plural: 'cursos' }}
            minWidth="1100px"
          />
        </div>
      )}

      <ConfirmDialog
        open={Boolean(removing)}
        title="Excluir curso"
        confirmLabel="Excluir"
        confirmIcon={<Trash2 size={16} />}
        onCancel={() => setRemoving(null)}
        requirePassword
        onConfirm={removeCourse}
      >
        <p>
          Tem certeza que deseja excluir <strong className="text-ink">{removing?.title}</strong>? O curso sai da lista de
          todos os colaboradores, junto com o progresso, as avaliações e os arquivos enviados.{' '}
          <strong className="text-ink">Esta ação não pode ser desfeita.</strong>
        </p>
      </ConfirmDialog>

      <AssignAudienceDialog
        target={
          assigning
            ? {
                kind: 'course',
                id: assigning.id,
                title: assigning.title,
                audience: {
                  userIds: assigning.audience.users.map((item) => item.id),
                  classIds: assigning.audience.classes.map((item) => item.id),
                },
                mandatory: assigning.mandatory,
                dueBusinessDays: assigning.dueBusinessDays,
              }
            : null
        }
        onClose={() => setAssigning(null)}
        onSave={async (target, value) => {
          await courseAdminApi.assign(target.id, value)
          setAssigning(null)
          showToast('Destinação do curso salva.')
          reloadCatalog()
          await load()
        }}
      />
    </div>
  )
}
