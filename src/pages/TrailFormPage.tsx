import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { BadgeCheck, Eye, FileText, ListOrdered, Pencil, RefreshCw, Type } from 'lucide-react'
import { AudiencePicker } from '@/components/admin/AudiencePicker'
import { BusinessDaysField } from '@/components/admin/BusinessDaysField'
import { TrailCoursesEditor } from '@/components/admin/TrailCoursesEditor'
import { CertificateModal } from '@/components/certificates/CertificateModal'
import { lockedFieldClass, profileFieldClass } from '@/components/profile/fields'
import { BackButton } from '@/components/ui/BackButton'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Spinner } from '@/components/ui/Spinner'
import { Switch } from '@/components/ui/Switch'
import { useCatalog } from '@/context/CatalogContext'
import { useFeedback } from '@/context/FeedbackContext'
import { courseAdminApi, trailAdminApi } from '@/lib/adminApi'
import { audienceReach, type AudienceSelection } from '@/lib/audience'
import type { CertificateData } from '@/lib/certificate'
import { cn } from '@/lib/cn'
import type { AdminCourse, AdminTrail, CourseAudienceOptions } from '@/types'

type FormState = {
  title: string
  description: string
  sequential: boolean
  certificate: boolean
  courseIds: string[]
  audience: AudienceSelection
  mandatory: boolean
  dueBusinessDays: string
}

const emptyForm: FormState = {
  title: '',
  description: '',
  sequential: true,
  certificate: true,
  courseIds: [],
  audience: { userIds: [], classIds: [] },
  mandatory: false,
  dueBusinessDays: '',
}

function formFromTrail(trail: AdminTrail): FormState {
  return {
    title: trail.title,
    description: trail.description,
    sequential: trail.sequential,
    certificate: trail.certificate,
    courseIds: trail.courses.map((course) => course.id),
    audience: {
      userIds: trail.audience.users.map((item) => item.id),
      classIds: trail.audience.classes.map((item) => item.id),
    },
    mandatory: trail.mandatory,
    dueBusinessDays: trail.dueBusinessDays ? String(trail.dueBusinessDays) : '',
  }
}

/** Cadastro e edição de trilhas (rota /admin/trilhas/nova e /admin/trilhas/:trailId/editar). */
export function TrailFormPage() {
  const { trailId } = useParams()
  const editing = Boolean(trailId)
  const navigate = useNavigate()
  const { showToast } = useFeedback()
  const { reload: reloadCatalog } = useCatalog()

  const [options, setOptions] = useState<CourseAudienceOptions | null>(null)
  const [courses, setCourses] = useState<AdminCourse[] | null>(null)
  const [form, setForm] = useState<FormState>(emptyForm)
  const [certificatePreview, setCertificatePreview] = useState<CertificateData | null>(null)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [unlocked, setUnlocked] = useState(false)
  const snapshotRef = useRef<FormState | null>(null)
  const readOnly = editing && !unlocked

  useEffect(() => {
    let active = true
    Promise.all([courseAdminApi.options(), courseAdminApi.list(), trailId ? trailAdminApi.get(trailId) : Promise.resolve(null)])
      .then(([loadedOptions, loadedCourses, trail]) => {
        if (!active) return
        setOptions(loadedOptions)
        setCourses(loadedCourses)
        if (trail) {
          const nextForm = formFromTrail(trail)
          setForm(nextForm)
          setUnlocked(false)
          snapshotRef.current = {
            ...nextForm,
            courseIds: [...nextForm.courseIds],
            audience: {
              userIds: [...nextForm.audience.userIds],
              classIds: [...nextForm.audience.classIds],
            },
          }
        }
      })
      .catch((caught: unknown) => {
        if (active) setLoadError(caught instanceof Error ? caught.message : 'Não foi possível carregar a trilha.')
      })
    return () => {
      active = false
    }
  }, [trailId])

  const update = <K extends keyof FormState>(key: K, value: FormState[K]) =>
    setForm((current) => ({ ...current, [key]: value }))

  const audienceCount = options ? audienceReach(options, form.audience) : 0
  const totalHours = (courses ?? [])
    .filter((course) => form.courseIds.includes(course.id))
    .reduce((total, course) => total + course.durationHours, 0)

  const previewCertificate = (): CertificateData => ({
    name: 'Nome do Colaborador',
    course: form.title.trim() || 'Nome da trilha',
    category: 'Trilha',
    hours: totalHours > 0 ? totalHours : 1,
    issuedAt: new Date().toISOString(),
    code: `USA-${new Date().getFullYear()}-EXEMPLO`,
    trail: { coursesCount: Math.max(form.courseIds.length, 2) },
  })

  const stopEditing = () => {
    const snapshot = snapshotRef.current
    if (snapshot) {
      setForm({
        ...snapshot,
        courseIds: [...snapshot.courseIds],
        audience: {
          userIds: [...snapshot.audience.userIds],
          classIds: [...snapshot.audience.classIds],
        },
      })
    }
    setUnlocked(false)
  }

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    if (readOnly) return
    if (form.title.trim().length < 2) return showToast('Informe o nome da trilha.')
    if (form.courseIds.length < 2) return showToast('Vincule pelo menos dois cursos à trilha.')
    const dueBusinessDays = Number(form.dueBusinessDays)
    if (form.mandatory && (!Number.isInteger(dueBusinessDays) || dueBusinessDays < 1)) {
      return showToast('Defina o prazo da trilha obrigatória em dias úteis.')
    }

    const input = {
      title: form.title.trim(),
      description: form.description.trim(),
      sequential: form.sequential,
      certificate: form.certificate,
      courseIds: form.courseIds,
      audience: form.audience,
      mandatory: form.mandatory,
      dueBusinessDays: form.mandatory ? Number(form.dueBusinessDays) : null,
    }

    setSaving(true)
    try {
      if (trailId) await trailAdminApi.update(trailId, input)
      else await trailAdminApi.create(input)
      reloadCatalog()
      showToast(editing ? 'Trilha atualizada.' : 'Trilha cadastrada.')
      navigate('/admin/conteudos?aba=trilhas')
    } catch (caught) {
      showToast(caught instanceof Error ? caught.message : 'Não foi possível salvar a trilha.')
      setSaving(false)
    }
  }

  if (loadError) {
    return (
      <div className="mx-auto flex w-full max-w-4xl flex-col items-center gap-4 py-16 text-center">
        <p className="text-sm text-muted">{loadError}</p>
        <Button variant="secondary" icon={<RefreshCw size={16} />} onClick={() => navigate('/admin/conteudos?aba=trilhas')}>
          Voltar para a Gestão de conteúdos
        </Button>
      </div>
    )
  }

  if (!options || !courses) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center">
        <Spinner className="h-8 w-8" />
      </div>
    )
  }

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col pb-4 sm:pb-12">
      <BackButton fallback="/admin/conteudos?aba=trilhas" className="mb-4 sm:mb-6" />

      <div className="mb-5 sm:mb-8">
        <p className="font-display text-[11px] font-semibold tracking-widest text-accent uppercase">
          {readOnly ? 'Consulta' : editing ? 'Edição' : 'Cadastro'}
        </p>
        <h1 className="mt-1 font-display text-2xl leading-8 font-bold sm:text-[32px] sm:leading-10 tracking-tight text-ink">
          {readOnly ? form.title || 'Trilha' : editing ? 'Editar trilha' : 'Nova trilha'}
        </h1>
        <p className="mt-1 text-sm text-muted">
          {readOnly
            ? 'As informações estão só para visualização.'
            : 'Dê um nome, escolha para quem a trilha vai e coloque os cursos na ordem.'}
        </p>
      </div>

      <form onSubmit={(event) => void submit(event)} className="flex flex-col gap-4 sm:gap-6" noValidate>
        {/* 1 · Informações */}
        <Card data-tour="trail-info">
          <div className="border-b border-line px-4 py-4 sm:px-6">
            <p className="font-display text-[11px] font-semibold tracking-widest text-muted uppercase">1 · Informações</p>
          </div>
          <div className="flex flex-col gap-5 p-4 sm:p-6">
            <Field label="Nome da trilha" icon={<Type size={15} />} locked={readOnly}>
              <input
                value={form.title}
                disabled={readOnly}
                onChange={(event) => update('title', event.target.value)}
                className={cn(profileFieldClass, readOnly && lockedFieldClass)}
                placeholder="Ex.: Formação em Compras"
                autoFocus={!editing && window.matchMedia('(pointer: fine)').matches}
              />
            </Field>
            <Field label="Descrição" icon={<FileText size={15} />} locked={readOnly}>
              <textarea
                value={form.description}
                disabled={readOnly}
                onChange={(event) => update('description', event.target.value)}
                rows={3}
                maxLength={2000}
                placeholder="O que o colaborador aprende ao concluir a trilha"
                className={cn(profileFieldClass, 'h-auto resize-y py-2.5', readOnly && lockedFieldClass)}
              />
            </Field>
            <div
              data-tour="trail-certificate"
              className="flex flex-col gap-3 rounded-xl border border-line bg-surface p-4 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="flex items-center gap-3">
                <Switch checked={form.certificate} disabled={readOnly} onChange={(value) => update('certificate', value)} label="Gera certificado" />
                <div>
                  <p className="inline-flex items-center gap-1.5 text-sm font-medium text-ink">
                    <BadgeCheck size={15} className="text-muted" /> Gera certificado?
                  </p>
                  <p className="text-xs text-muted">
                    {form.certificate
                      ? 'Ao concluir todos os cursos, o colaborador recebe o certificado da trilha com a carga horária total.'
                      : 'A trilha não emite certificado próprio (os cursos seguem com o certificado deles).'}
                  </p>
                </div>
              </div>
              {form.certificate ? (
                <Button
                  variant="secondary"
                  size="sm"
                  icon={<Eye size={15} />}
                  onClick={() => setCertificatePreview(previewCertificate())}
                  className="shrink-0 max-sm:h-11 sm:self-center"
                >
                  Ver prévia
                </Button>
              ) : null}
            </div>
          </div>
        </Card>

        {/* 2 · Destinado a */}
        <Card data-tour="trail-audience">
          <div className="flex flex-col gap-1 border-b border-line px-4 py-4 sm:px-6 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="font-display text-[11px] font-semibold tracking-widest text-muted uppercase">2 · Destinado a</p>
              <p className="mt-0.5 text-xs text-muted">Quem recebe a trilha passa a ter todos os cursos dela.</p>
            </div>
            <span className="text-xs text-muted">
              {audienceCount === 0
                ? 'Ninguém selecionado'
                : `${audienceCount} colaborador${audienceCount > 1 ? 'es recebem' : ' recebe'} a trilha`}
            </span>
          </div>
          <div className="flex flex-col gap-5 p-4 sm:gap-6 sm:p-6">
            <fieldset
              disabled={readOnly}
              className={cn(
                'min-w-0 border-0 p-0',
                readOnly &&
                  'cursor-not-allowed [&_button]:pointer-events-none [&_input]:pointer-events-none [&_button]:cursor-not-allowed [&_button]:border-line [&_button]:bg-fill [&_button]:text-muted [&_input]:bg-fill [&_input]:text-muted',
              )}
            >
              <AudiencePicker options={options} value={form.audience} onChange={(value) => update('audience', value)} />
            </fieldset>

            <div className="flex flex-col gap-3 rounded-xl border border-line bg-surface p-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-3">
                <Switch checked={form.mandatory} disabled={readOnly} onChange={(value) => update('mandatory', value)} label="Trilha obrigatória" />
                <div>
                  <p className="text-sm font-medium text-ink">Trilha obrigatória</p>
                  <p className="text-xs text-muted">
                    O colaborador tem esses dias úteis para concluir a trilha. Fins de semana não contam. Depois do prazo, o acesso é bloqueado.
                  </p>
                </div>
              </div>
              {form.mandatory ? (
                <BusinessDaysField readOnly={readOnly} value={form.dueBusinessDays} onChange={(value) => update('dueBusinessDays', value)} />
              ) : null}
            </div>
          </div>
        </Card>

        {/* 3 · Cursos */}
        <Card data-tour="trail-courses">
          <div className="flex flex-col gap-4 border-b border-line px-4 py-4 sm:px-6 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="font-display text-[11px] font-semibold tracking-widest text-muted uppercase">3 · Cursos</p>
              <p className="mt-0.5 text-xs text-muted">
                {readOnly ? 'Cursos na ordem da trilha.' : 'Adicione os cursos e defina a ordem.'}
              </p>
            </div>
            <div className="flex items-center gap-3 rounded-xl border border-line bg-surface px-4 py-3">
              <Switch checked={form.sequential} disabled={readOnly} onChange={(value) => update('sequential', value)} label="Sequência obrigatória" />
              <div>
                <p className="inline-flex items-center gap-1.5 text-sm font-medium text-ink">
                  <ListOrdered size={15} className="text-muted" /> Sequência obrigatória
                </p>
                <p className="text-xs text-muted">
                  {form.sequential ? 'Cada curso libera ao concluir o anterior.' : 'Os cursos podem ser feitos em qualquer ordem.'}
                </p>
              </div>
            </div>
          </div>
          <div className="p-4 sm:p-6">
            <TrailCoursesEditor
              courses={courses}
              value={form.courseIds}
              sequential={form.sequential}
              onChange={(value) => update('courseIds', value)}
              readOnly={readOnly}
            />
          </div>
        </Card>

        <div className="soaco-form-bar flex flex-col-reverse gap-3 rounded-2xl border border-line bg-surface px-6 py-4 sm:flex-row sm:items-center sm:justify-end">
          {readOnly ? (
            <Button type="button" icon={<Pencil size={16} />} onClick={() => setUnlocked(true)}>
              Editar
            </Button>
          ) : (
            <>
              <Button variant="ghost" type="button" onClick={editing ? stopEditing : () => navigate('/admin/conteudos?aba=trilhas')}>
                Cancelar
              </Button>
              <Button type="submit" disabled={saving} icon={saving ? <Spinner className="h-4 w-4" /> : undefined}>
                {saving ? 'Salvando…' : editing ? 'Salvar alterações' : 'Cadastrar trilha'}
              </Button>
            </>
          )}
        </div>
      </form>

      <CertificateModal data={certificatePreview} onClose={() => setCertificatePreview(null)} preview />
    </div>
  )
}

function Field({
  label,
  icon,
  locked,
  children,
}: {
  label: string
  icon: ReactNode
  locked?: boolean
  children: ReactNode
}) {
  return (
    <label className={cn('flex flex-col gap-2', locked && 'cursor-not-allowed')}>
      <span className="inline-flex items-center gap-1.5 font-display text-xs font-semibold tracking-wide text-ink">
        <span className="text-muted">{icon}</span>
        {label}
      </span>
      {children}
    </label>
  )
}
