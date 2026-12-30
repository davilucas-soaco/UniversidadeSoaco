import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { Award, BadgeCheck, Clock3, Eye, FileText, FolderOpen, ImagePlus, ListOrdered, Pencil, RefreshCw, Trash2, Type } from 'lucide-react'
import { BusinessDaysField } from '@/components/admin/BusinessDaysField'
import { AudiencePicker } from '@/components/admin/AudiencePicker'
import { ExamEditorModal } from '@/components/admin/ExamEditorModal'
import { CertificateModal } from '@/components/certificates/CertificateModal'
import { audienceReach, type AudienceSelection } from '@/lib/audience'
import type { AdminCourseInput } from '@/types'
import { hoursLabel, type CertificateData } from '@/lib/certificate'
import { hoursFromSeconds, measureCourse } from '@/lib/courseDuration'
import { StageEditor } from '@/components/admin/StageEditor'
import { ResolvableCourseCover } from '@/components/content/CourseCover'
import { StagePipeline } from '@/components/admin/StagePipeline'
import { lockedFieldClass, profileFieldClass } from '@/components/profile/fields'
import { BackButton } from '@/components/ui/BackButton'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { ConfirmDialog } from '@/components/ui/ConfirmDialog'
import { Spinner } from '@/components/ui/Spinner'
import { Switch } from '@/components/ui/Switch'
import { useCatalog } from '@/context/CatalogContext'
import { useFeedback } from '@/context/FeedbackContext'
import { adminApi, courseAdminApi } from '@/lib/adminApi'
import { isPasswordRequired } from '@/lib/api'
import {
  addChild,
  createStage,
  findStage,
  firstIssue,
  isGroup,
  moveStage,
  removeStage,
  stageFromAdmin,
  stageHasContent,
  stageNumber,
  stagesToInput,
  stageUnits,
  updateStage,
  type DraftStage,
  type StageDropTarget,
} from '@/lib/stageDraft'
import { cn } from '@/lib/cn'
import type { AdminCourse, CourseAudienceOptions, ExamSummary } from '@/types'

type FormState = {
  title: string
  category: string
  description: string
  durationHours: string
  points: string
  sequential: boolean
  certificate: boolean
  audience: AudienceSelection
  mandatory: boolean
  dueBusinessDays: string
}

const emptyForm: FormState = {
  title: '',
  category: '',
  description: '',
  durationHours: '1',
  points: '10',
  sequential: false,
  certificate: true,
  audience: { userIds: [], classIds: [] },
  mandatory: false,
  dueBusinessDays: '',
}

function formFromCourse(course: AdminCourse): FormState {
  return {
    title: course.title,
    category: course.category,
    description: course.description,
    durationHours: String(course.durationHours),
    points: String(course.points),
    sequential: course.sequential,
    certificate: course.certificate,
    audience: {
      userIds: course.audience.users.map((item) => item.id),
      classIds: course.audience.classes.map((item) => item.id),
    },
    mandatory: course.mandatory,
    dueBusinessDays: course.dueBusinessDays ? String(course.dueBusinessDays) : '',
  }
}

/** Cadastro e edição de cursos (rota /admin/conteudos/novo e /admin/conteudos/:courseId/editar). */
export function CourseCreatePage() {
  const { courseId } = useParams()
  const editing = Boolean(courseId)
  const navigate = useNavigate()
  const { showToast } = useFeedback()
  const { reload: reloadCatalog } = useCatalog()

  const [options, setOptions] = useState<CourseAudienceOptions | null>(null)
  const [form, setForm] = useState<FormState>(emptyForm)
  const [stages, setStages] = useState<DraftStage[]>(() => [createStage('Introdução')])
  const [selectedKey, setSelectedKey] = useState<string | null>(() => stages[0]?.key ?? null)
  const [pendingRemoval, setPendingRemoval] = useState<DraftStage | null>(null)
  // Autorização por senha para apagar etapas salvas; o servidor confere ao salvar o curso.
  const [removalConfirmation, setRemovalConfirmation] = useState<string | null>(null)
  const [reconfirmRemoval, setReconfirmRemoval] = useState(false)
  const [certificatePreview, setCertificatePreview] = useState<CertificateData | null>(null)
  const [exams, setExams] = useState<ExamSummary[] | null>(null)
  // Prova aberta no editor: id (edição) ou null (nova), e a etapa que vai recebê-la.
  const [examEditor, setExamEditor] = useState<{ examId: string | null; stageKey: string } | null>(null)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [coverCustom, setCoverCustom] = useState(false)
  const [coverFile, setCoverFile] = useState<File | null>(null)
  const [coverPreview, setCoverPreview] = useState<string | null>(null)
  const [unlocked, setUnlocked] = useState(false)
  const [measuringDuration, setMeasuringDuration] = useState(false)
  const [durationReady, setDurationReady] = useState(false)
  const [durationNote, setDurationNote] = useState('A soma entra quando houver vídeo ou documento.')
  const coverInputRef = useRef<HTMLInputElement>(null)
  const snapshotRef = useRef<{ form: FormState; stages: DraftStage[]; coverCustom: boolean; coverPreview: string | null } | null>(null)
  const readOnly = editing && !unlocked

  useEffect(() => {
    let active = true
    Promise.all([courseAdminApi.options(), courseId ? courseAdminApi.get(courseId) : Promise.resolve(null)])
      .then(([loadedOptions, course]) => {
        if (!active) return
        setOptions(loadedOptions)
        if (!course) {
          const first = loadedOptions.categories[0] ?? ''
          setForm((current) => (current.category ? current : { ...current, category: first }))
        }
        if (course) {
          const nextForm = formFromCourse(course)
          const loaded = course.stages.length > 0 ? course.stages.map((stage) => stageFromAdmin(stage)) : [createStage('Introdução')]
          setForm(nextForm)
          setCoverCustom(course.coverCustom)
          setCoverFile(null)
          setCoverPreview(course.coverCustom ? course.coverImage : null)
          setStages(loaded)
          setSelectedKey(loaded[0].key)
          setUnlocked(false)
          snapshotRef.current = {
            form: {
              ...nextForm,
              audience: {
                userIds: [...nextForm.audience.userIds],
                classIds: [...nextForm.audience.classIds],
              },
            },
            stages: loaded.map((stage) => ({
              ...stage,
              documents: stage.documents.map((doc) => ({ ...doc })),
              removedDocumentIds: [...stage.removedDocumentIds],
              files: [...stage.files],
              children: stage.children.map((child) => ({
                ...child,
                documents: child.documents.map((doc) => ({ ...doc })),
                removedDocumentIds: [...child.removedDocumentIds],
                files: [...child.files],
              })),
            })),
            coverCustom: course.coverCustom,
            coverPreview: course.coverCustom ? course.coverImage : null,
          }
        }
      })
      .catch((caught: unknown) => {
        if (active) setLoadError(caught instanceof Error ? caught.message : 'Não foi possível carregar o curso.')
      })
    return () => {
      active = false
    }
  }, [courseId])

  const loadExams = useCallback(() => {
    adminApi
      .listExams()
      .then(setExams)
      .catch(() => setExams([]))
  }, [])

  useEffect(() => {
    loadExams()
  }, [loadExams])

  const durationKey = useMemo(
    () =>
      stageUnits(stages)
        .map((unit) => {
          if (unit.kind === 'video') return `v:${unit.videoUrl.trim()}`
          if (unit.kind !== 'document') return ''
          const saved = unit.documents.map((document) => document.id).join(',')
          const pending = unit.files.map((item) => `${item.file.name}:${item.file.size}:${item.file.lastModified}`).join(',')
          return `d:${saved}|${pending}`
        })
        .join('\n'),
    [stages],
  )

  useEffect(() => {
    let active = true
    setMeasuringDuration(true)
    measureCourse(stages)
      .then((result) => {
        if (!active) return
        const parts = [
          result.videoSeconds > 0 ? `Vídeos: ${hoursLabel(hoursFromSeconds(result.videoSeconds))}` : '',
          result.readingSeconds > 0 ? `Leitura: ${hoursLabel(hoursFromSeconds(result.readingSeconds))}` : '',
        ].filter(Boolean)
        const missing = result.missing.length > 0 ? `Sem medida: ${result.missing.slice(0, 3).join(', ')}.` : ''
        const leitura = result.readingSeconds > 0 ? 'A leitura usa 200 palavras por minuto.' : ''
        setDurationNote(
          result.seconds === 0 && result.missing.length === 0
            ? 'A soma entra quando houver vídeo ou documento.'
            : [parts.length > 0 ? `${parts.join(' · ')}.` : '', leitura, missing].filter(Boolean).join(' '),
        )
        if (!result.failed) {
          setForm((current) => ({ ...current, durationHours: String(hoursFromSeconds(result.seconds)) }))
        }
        setDurationReady(true)
      })
      .catch(() => {
        if (active) setDurationNote('Não foi possível calcular agora. A soma é refeita ao salvar.')
      })
      .finally(() => {
        if (active) setMeasuringDuration(false)
      })
    return () => {
      active = false
    }
    // durationKey muda só quando vídeos ou documentos mudam.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [durationKey])

  const examTitles = useMemo(() => Object.fromEntries((exams ?? []).map((exam) => [exam.id, exam.title])), [exams])

  /** Certificado de exemplo com os dados do formulário (ainda não salvos). */
  const previewCertificate = (): CertificateData => {
    const hours = Number(form.durationHours.replace(',', '.'))
    return {
      name: 'Nome do Colaborador',
      course: form.title.trim() || 'Nome do curso',
      category: form.category || 'Categoria',
      hours: Number.isFinite(hours) && hours > 0 ? hours : 1,
      issuedAt: new Date().toISOString(),
      code: `USA-${new Date().getFullYear()}-EXEMPLO`,
    }
  }

  const update = <K extends keyof FormState>(key: K, value: FormState[K]) =>
    setForm((current) => ({ ...current, [key]: value }))

  const videoDaCapa = useMemo(() => {
    for (const stage of stages) {
      const units = stage.children.length > 0 ? stage.children : [stage]
      for (const unit of units) {
        if (unit.kind === 'video' && unit.videoUrl.trim()) return unit.videoUrl
      }
    }
    return null
  }, [stages])

  const escolherCapa = (file: File | null) => {
    if (!file) return
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) return showToast('Envie uma imagem JPG, PNG ou WebP.')
    if (file.size > 5 * 1024 * 1024) return showToast('A capa pode ter até 5 MB.')
    if (coverPreview?.startsWith('blob:')) URL.revokeObjectURL(coverPreview)
    setCoverFile(file)
    setCoverCustom(true)
    setCoverPreview(URL.createObjectURL(file))
  }

  const usarImagemDoVideo = () => {
    if (coverPreview?.startsWith('blob:')) URL.revokeObjectURL(coverPreview)
    setCoverFile(null)
    setCoverCustom(false)
    setCoverPreview(null)
  }

  const selected = useMemo(() => (selectedKey ? findStage(stages, selectedKey) : null), [stages, selectedKey])
  const unitsCount = stageUnits(stages).length
  const audienceCount = options ? audienceReach(options, form.audience) : 0

  const warnBecomesGroup = (host: DraftStage) => {
    if (isGroup(host) || !stageHasContent(host)) return
    showToast(`“${host.title.trim() || 'Etapa'}” continua na lista, como a primeira subetapa.`)
  }

  const handleMove = (dragKey: string, target: StageDropTarget) => {
    if (target.type === 'into') {
      const host = findStage(stages, target.key)
      if (host) warnBecomesGroup(host.stage)
    }
    setStages((current) => moveStage(current, dragKey, target))
  }

  const moveSelected = (direction: -1 | 1) => {
    if (!selected) return
    const list = selected.parent ? selected.parent.children : stages
    const beforeKey = direction === -1 ? list[selected.index - 1]?.key : (list[selected.index + 2]?.key ?? null)
    if (beforeKey === undefined) return
    handleMove(selected.stage.key, { type: 'gap', parentKey: selected.parent?.key ?? null, beforeKey })
  }

  const nestSelected = () => {
    const next = selected && !selected.parent ? stages[selected.topIndex + 1] : undefined
    if (selected && next) handleMove(selected.stage.key, { type: 'into', key: next.key })
  }

  const unnestSelected = () => {
    if (!selected?.parent) return
    const beforeKey = selected.index === 0 ? selected.parent.key : (stages[selected.topIndex + 1]?.key ?? null)
    handleMove(selected.stage.key, { type: 'gap', parentKey: null, beforeKey })
  }

  const addStage = () => {
    const stage = createStage()
    setStages((current) => [...current, stage])
    setSelectedKey(stage.key)
  }

  const addChildTo = (parentKey: string) => {
    const host = findStage(stages, parentKey)
    if (!host || host.parent) return
    warnBecomesGroup(host.stage)
    const child = createStage()
    setStages((current) => addChild(current, parentKey, child))
    setSelectedKey(child.key)
  }

  const removeNow = (key: string) => {
    const found = findStage(stages, key)
    if (!found) return
    const next = removeStage(stages, key)
    const siblings = found.parent ? (findStage(next, found.parent.key)?.stage.children ?? []) : next
    const neighbor = siblings[Math.min(found.index, siblings.length - 1)] ?? (found.parent ? found.parent : next[0])
    setStages(next)
    setSelectedKey(neighbor?.key ?? null)
  }

  const requestRemove = (stage: DraftStage) => {
    if (stage.id || isGroup(stage)) setPendingRemoval(stage)
    else removeNow(stage.key)
  }

  const removalNeedsPassword = Boolean(
    courseId && pendingRemoval && (pendingRemoval.id || pendingRemoval.children.some((child) => child.id)),
  )

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    await save(removalConfirmation)
  }

  const save = async (confirmation: string | null) => {
    if (readOnly) return
    const durationHours = Number(form.durationHours.replace(',', '.'))
    const points = Number(form.points)
    if (form.title.trim().length < 2) return showToast('Informe o nome do curso.')
    if (!form.category) return showToast('Escolha a categoria (cadastre em Configurações).')
    const problem = firstIssue(stages)
    if (problem) {
      setSelectedKey(problem.stage.key)
      return showToast(`Etapa ${stageNumber(stages, problem.stage.key)}: ${problem.issue}`)
    }
    if (!Number.isFinite(durationHours) || durationHours < 0) return showToast('Aguarde o cálculo da carga horária.')
    if (!Number.isInteger(points) || points < 0) return showToast('Informe os pontos como um número inteiro.')
    const dueBusinessDays = Number(form.dueBusinessDays)
    if (form.mandatory && (!Number.isInteger(dueBusinessDays) || dueBusinessDays < 1)) {
      return showToast('Defina o prazo do curso obrigatório em dias úteis.')
    }

    const input: AdminCourseInput = {
      title: form.title.trim(),
      category: form.category,
      description: form.description.trim(),
      durationHours,
      points,
      sequential: form.sequential,
      certificate: form.certificate,
      stages: stagesToInput(stages),
      audience: form.audience,
      mandatory: form.mandatory,
      dueBusinessDays: form.mandatory ? Number(form.dueBusinessDays) : null,
      coverSource: coverCustom ? 'custom' : 'video',
    }

    setSaving(true)
    let saved = false
    try {
      const { course, stageIds } = courseId ? await courseAdminApi.update(courseId, input, confirmation) : await courseAdminApi.create(input)
      saved = true
      for (const unit of stageUnits(stages)) {
        const stageId = stageIds[unit.key]
        if (unit.kind !== 'document' || !stageId) continue
        if (unit.id) for (const documentId of unit.removedDocumentIds) await courseAdminApi.removeDocument(course.id, documentId)
        if (unit.files.length > 0) {
          await courseAdminApi.uploadStageDocuments(course.id, stageId, unit.files.map((item) => item.file))
        }
      }
      if (coverFile) await courseAdminApi.uploadCover(course.id, coverFile)
      reloadCatalog()
      showToast(editing ? 'Curso atualizado.' : 'Curso cadastrado.')
      navigate('/admin/conteudos')
    } catch (caught) {
      const message = caught instanceof Error ? caught.message : 'Não foi possível salvar o curso.'
      if (saved) {
        reloadCatalog()
        showToast(`O curso foi salvo, mas o envio de arquivos falhou (${message}). Edite o curso para reenviar.`)
        navigate('/admin/conteudos')
      } else if (isPasswordRequired(caught)) {
        setRemovalConfirmation(null)
        setReconfirmRemoval(true)
        setSaving(false)
      } else {
        showToast(message)
        setSaving(false)
      }
    }
  }

  if (loadError) {
    return (
      <div className="mx-auto flex w-full max-w-4xl flex-col items-center gap-4 py-16 text-center">
        <p className="text-sm text-muted">{loadError}</p>
        <Button variant="secondary" icon={<RefreshCw size={16} />} onClick={() => navigate('/admin/conteudos')}>
          Voltar para a Gestão de conteúdos
        </Button>
      </div>
    )
  }

  if (!options) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center">
        <Spinner className="h-8 w-8" />
      </div>
    )
  }

  const selectedList = selected ? (selected.parent ? selected.parent.children : stages) : []
  const nextTopStage = selected && !selected.parent ? stages[selected.topIndex + 1] : undefined

  const stopEditing = () => {
    const snapshot = snapshotRef.current
    if (!snapshot) {
      setUnlocked(false)
      return
    }
    setForm(snapshot.form)
    setStages(snapshot.stages)
    setCoverCustom(snapshot.coverCustom)
    setCoverPreview(snapshot.coverPreview)
    setCoverFile(null)
    setSelectedKey(snapshot.stages[0]?.key ?? null)
    setUnlocked(false)
  }

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col pb-4 sm:pb-12">
      <BackButton fallback="/admin/conteudos" className="mb-4 sm:mb-6" />

      <div className="mb-5 sm:mb-8">
        <p className="font-display text-[11px] font-semibold tracking-widest text-accent uppercase">
          {readOnly ? 'Consulta' : editing ? 'Edição' : 'Cadastro'}
        </p>
        <h1 className="mt-1 font-display text-2xl leading-8 font-bold sm:text-[32px] sm:leading-10 tracking-tight text-ink">
          {readOnly ? form.title || 'Curso' : editing ? 'Editar curso' : 'Novo curso'}
        </h1>
        <p className="mt-1 text-sm text-muted">
          {readOnly
            ? 'As informações estão só para visualização.'
            : 'Preencha as informações, escolha para quem o curso vai e monte as etapas.'}
        </p>
      </div>

      <form onSubmit={(event) => void submit(event)} className="flex flex-col gap-4 sm:gap-6" noValidate>
        {/* 1 · Informações */}
        <Card data-tour="course-info">
          <div className="border-b border-line px-4 py-4 sm:px-6">
            <p className="font-display text-[11px] font-semibold tracking-widest text-muted uppercase">1 · Informações</p>
          </div>
          <div className="grid gap-5 p-4 sm:p-6 md:grid-cols-2">
            <Field label="Nome do curso" icon={<Type size={15} />} locked={readOnly} className="md:col-span-2">
              <input
                value={form.title}
                disabled={readOnly}
                onChange={(event) => update('title', event.target.value)}
                className={cn(profileFieldClass, readOnly && lockedFieldClass)}
                placeholder="Ex.: Integração de novos colaboradores"
                autoFocus={!editing && window.matchMedia('(pointer: fine)').matches}
              />
            </Field>
            <Field label="Categoria" icon={<FolderOpen size={15} />} locked={readOnly}>
              <select value={form.category} disabled={readOnly} onChange={(event) => update('category', event.target.value)} className={cn(profileFieldClass, readOnly && lockedFieldClass)}>
                {options.categories.length === 0 ? <option value="">Cadastre em Configurações</option> : null}
                {[...new Set([...options.categories, form.category].filter(Boolean))].map((category) => (
                  <option key={category} value={category}>
                    {category}
                  </option>
                ))}
              </select>
            </Field>
            <div className="grid grid-cols-2 gap-4">
              <Field label="Carga horária" icon={<Clock3 size={15} />} locked={readOnly}>
                <div className={cn(profileFieldClass, 'flex items-center bg-fill text-ink', readOnly && lockedFieldClass)}>
                  {measuringDuration && !durationReady ? 'Calculando…' : hoursLabel(Number(form.durationHours) || 0)}
                </div>
                <span className="text-[11px] leading-4 text-muted">{durationNote}</span>
              </Field>
              <Field label="Pontos" icon={<Award size={15} />} locked={readOnly}>
                <input
                  type="number"
                  min={0}
                  step={1}
                  value={form.points}
                  disabled={readOnly}
                  onChange={(event) => update('points', event.target.value)}
                  className={cn(profileFieldClass, readOnly && lockedFieldClass)}
                />
              </Field>
            </div>
            <Field label="Descrição" icon={<FileText size={15} />} locked={readOnly} className="md:col-span-2">
              <textarea
                value={form.description}
                disabled={readOnly}
                onChange={(event) => update('description', event.target.value)}
                rows={3}
                maxLength={2000}
                placeholder="Resumo exibido na aba Visão geral da aula"
                className={cn(profileFieldClass, 'h-auto resize-y py-2.5', readOnly && lockedFieldClass)}
              />
            </Field>
            <div className="flex gap-3 md:col-span-2 sm:items-center">
              <ResolvableCourseCover
                accent="navy"
                icon="book"
                title={form.title || 'Capa do curso'}
                image={coverCustom ? coverPreview : null}
                videoUrl={coverCustom ? null : videoDaCapa}
                className="h-16 w-28 shrink-0 rounded-xl sm:h-24 sm:w-40"
              />
              <div className="flex min-w-0 flex-col gap-2">
                <p className="inline-flex items-center gap-1.5 font-display text-xs font-semibold tracking-wide text-ink">
                  <ImagePlus size={15} className="text-muted" /> Capa do curso
                </p>
                <p className="text-xs text-muted">
                  {coverCustom
                    ? 'Esta imagem aparece na lista de cursos. Você pode voltar a usar a imagem do vídeo.'
                    : 'Sem capa cadastrada, a lista usa uma imagem do primeiro vídeo do curso.'}
                </p>
                {readOnly ? null : (
                  <div className="flex flex-wrap gap-2">
                    <Button type="button" variant="secondary" size="sm" onClick={() => coverInputRef.current?.click()}>
                      {coverCustom ? 'Trocar capa' : 'Cadastrar capa'}
                    </Button>
                    {coverCustom ? (
                      <Button type="button" variant="ghost" size="sm" onClick={usarImagemDoVideo}>
                        Usar imagem do vídeo
                      </Button>
                    ) : null}
                  </div>
                )}
                <input
                  ref={coverInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="hidden"
                  onChange={(event) => {
                    escolherCapa(event.target.files?.[0] ?? null)
                    event.target.value = ''
                  }}
                />
              </div>
            </div>
            <div
              data-tour="course-certificate"
              className="flex flex-col gap-3 rounded-xl border border-line bg-surface p-4 sm:flex-row sm:items-center sm:justify-between md:col-span-2"
            >
              <div className="flex items-center gap-3">
                <Switch checked={form.certificate} disabled={readOnly} onChange={(value) => update('certificate', value)} label="Gera certificado" />
                <div>
                  <p className="inline-flex items-center gap-1.5 text-sm font-medium text-ink">
                    <BadgeCheck size={15} className="text-muted" /> Gera certificado?
                  </p>
                  <p className="text-xs text-muted">
                    {form.certificate
                      ? 'Ao concluir, o colaborador recebe o certificado com nome, curso, carga horária e código de verificação.'
                      : 'O curso não emite certificado ao ser concluído.'}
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

        {/* 2 · Destinado a (vale para o curso inteiro) */}
        <Card data-tour="course-audience">
          <div className="flex flex-col gap-1 border-b border-line px-4 py-4 sm:px-6 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="font-display text-[11px] font-semibold tracking-widest text-muted uppercase">2 · Destinado a</p>
              <p className="mt-0.5 text-xs text-muted">Vale para o curso inteiro, com todas as etapas.</p>
            </div>
            <span className="text-xs text-muted">
              {audienceCount === 0
                ? 'Ninguém selecionado'
                : `${audienceCount} colaborador${audienceCount > 1 ? 'es recebem' : ' recebe'} o curso`}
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

            <div
              data-tour="course-mandatory"
              className="flex flex-col gap-3 rounded-xl border border-line bg-surface p-4 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="flex items-center gap-3">
                <Switch checked={form.mandatory} disabled={readOnly} onChange={(value) => update('mandatory', value)} label="Curso obrigatório" />
                <div>
                  <p className="text-sm font-medium text-ink">Curso obrigatório</p>
                  <p className="text-xs text-muted">
                    O colaborador tem esses dias úteis para concluir. Fins de semana não contam. Depois do prazo, o acesso é bloqueado.
                  </p>
                </div>
              </div>
              {form.mandatory ? (
                <BusinessDaysField readOnly={readOnly} value={form.dueBusinessDays} onChange={(value) => update('dueBusinessDays', value)} />
              ) : null}
            </div>
          </div>
        </Card>

        {/* 3 · Etapas (pipeline) e conteúdo da etapa selecionada */}
        <Card className="overflow-hidden">
          <div className="flex flex-col gap-4 border-b border-line px-4 py-4 sm:px-6 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="font-display text-[11px] font-semibold tracking-widest text-muted uppercase">3 · Etapas</p>
              <h2 className="mt-0.5 font-display text-lg font-semibold text-ink">Pipeline do curso</h2>
              <p className="text-xs text-muted">
                {stages.length} etapa{stages.length > 1 ? 's' : ''} · {unitsCount} para concluir
              </p>
            </div>
            <div data-tour="course-sequence" className="flex items-center gap-3 rounded-xl border border-line bg-surface px-4 py-3">
              <Switch
                checked={form.sequential}
                disabled={readOnly}
                onChange={(value) => update('sequential', value)}
                label="Sequência obrigatória"
              />
              <div>
                <p className="inline-flex items-center gap-1.5 text-sm font-medium text-ink">
                  <ListOrdered size={15} className="text-muted" /> Sequência obrigatória
                </p>
                <p className="text-xs text-muted">
                  {form.sequential ? 'Cada etapa libera após concluir a anterior.' : 'O colaborador faz as etapas em qualquer ordem.'}
                </p>
              </div>
            </div>
          </div>

          <div data-tour="course-pipeline" className="bg-surface/60 pt-5">
            <StagePipeline
              stages={stages}
              selectedKey={selectedKey}
              sequential={form.sequential}
              onSelect={setSelectedKey}
              onMove={handleMove}
              onAdd={addStage}
              examTitles={examTitles}
              readOnly={readOnly}
            />
          </div>

          {selected ? (
            <div data-tour="course-stage-editor" className="border-t border-line">
              <StageEditor
                key={selected.stage.key}
                stage={selected.stage}
                number={stageNumber(stages, selected.stage.key)}
                isChild={Boolean(selected.parent)}
                canMoveBack={selected.index > 0}
                canMoveForward={selected.index < selectedList.length - 1}
                nextTitle={nextTopStage ? nextTopStage.title.trim() || `Etapa ${selected.topIndex + 2}` : null}
                canRemove={Boolean(selected.parent) || stages.length > 1}
                onChange={(patch) => setStages((current) => updateStage(current, selected.stage.key, patch))}
                onMove={moveSelected}
                onNest={nestSelected}
                onUnnest={unnestSelected}
                onAddChild={() => addChildTo(selected.parent?.key ?? selected.stage.key)}
                onRemove={() => requestRemove(selected.stage)}
                exams={exams}
                onCreateExam={() => setExamEditor({ examId: null, stageKey: selected.stage.key })}
                onEditExam={(examId) => setExamEditor({ examId, stageKey: selected.stage.key })}
                readOnly={readOnly}
              />
            </div>
          ) : null}
        </Card>

        <div
          data-tour="course-footer"
          className="soaco-form-bar flex flex-col-reverse gap-3 rounded-2xl border border-line bg-surface px-6 py-4 sm:flex-row sm:items-center sm:justify-end"
        >
          {readOnly ? (
            <Button type="button" icon={<Pencil size={16} />} onClick={() => setUnlocked(true)}>
              Editar
            </Button>
          ) : (
            <>
              <Button variant="ghost" type="button" onClick={editing ? stopEditing : () => navigate('/admin/conteudos')}>
                Cancelar
              </Button>
              <Button type="submit" disabled={saving} icon={saving ? <Spinner className="h-4 w-4" /> : undefined}>
                {saving ? 'Salvando…' : editing ? 'Salvar alterações' : 'Cadastrar curso'}
              </Button>
            </>
          )}
        </div>
      </form>

      <CertificateModal data={certificatePreview} onClose={() => setCertificatePreview(null)} preview />

      <ExamEditorModal
        open={examEditor !== null}
        examId={examEditor?.examId ?? null}
        onClose={() => setExamEditor(null)}
        onSaved={(exam) => {
          if (examEditor) setStages((current) => updateStage(current, examEditor.stageKey, { examId: exam.id }))
          setExamEditor(null)
          loadExams()
        }}
      />

      <ConfirmDialog
        open={pendingRemoval !== null}
        title="Excluir etapa?"
        confirmLabel="Excluir etapa"
        confirmIcon={<Trash2 size={16} />}
        tone="danger"
        requirePassword={removalNeedsPassword}
        passwordCourseId={courseId}
        onCancel={() => setPendingRemoval(null)}
        onConfirm={(confirmation) => {
          if (confirmation) setRemovalConfirmation(confirmation)
          if (pendingRemoval) removeNow(pendingRemoval.key)
          setPendingRemoval(null)
        }}
      >
        <p>
          <strong className="text-ink">{pendingRemoval?.title.trim() || 'Esta etapa'}</strong>
          {pendingRemoval && isGroup(pendingRemoval)
            ? ` e suas ${pendingRemoval.children.length} subetapa${pendingRemoval.children.length > 1 ? 's' : ''} serão removidas`
            : ' será removida'}{' '}
          ao salvar o curso. O progresso dos colaboradores nela é perdido.
        </p>
      </ConfirmDialog>

      <ConfirmDialog
        open={reconfirmRemoval}
        title="Confirmar exclusão de etapas"
        confirmLabel="Confirmar exclusão"
        confirmIcon={<Trash2 size={16} />}
        requirePassword
        startAtPassword
        passwordCourseId={courseId}
        onCancel={() => setReconfirmRemoval(false)}
        onConfirm={(confirmation) => {
          setRemovalConfirmation(confirmation)
          setReconfirmRemoval(false)
          void save(confirmation)
        }}
      >
        <p>
          Ao salvar, etapas deste curso serão excluídas junto com o progresso dos colaboradores nelas. Confirme com a sua
          senha para continuar.
        </p>
      </ConfirmDialog>
    </div>
  )
}

function Field({
  label,
  icon,
  className,
  locked,
  children,
}: {
  label: string
  icon: ReactNode
  className?: string
  locked?: boolean
  children: ReactNode
}) {
  return (
    <label className={cn('flex flex-col gap-2', locked && 'cursor-not-allowed', className)}>
      <span className="inline-flex items-center gap-1.5 font-display text-xs font-semibold tracking-wide text-ink">
        <span className="text-muted">{icon}</span>
        {label}
      </span>
      {children}
    </label>
  )
}
