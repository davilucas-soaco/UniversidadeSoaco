import { api } from '@/lib/api'
import type {
  AdminCourse,
  AdminCourseInput,
  AdminTrail,
  AdminTrailInput,
  AdminUser,
  ClassGroup,
  CourseAudienceOptions,
  CourseCategoryItem,
  EmailSettings,
  EmailSettingsInput,
  ExamDetail,
  ExamInput,
  ExamSummary,
  Sector,
} from '@/types'

/** Gestão de cursos (administrador e gestor de conteúdo). */
export const courseAdminApi = {
  list: () => api<{ courses: AdminCourse[] }>('/admin/cursos').then((data) => data.courses),
  get: (id: string) => api<{ course: AdminCourse }>(`/admin/cursos/${id}`).then((data) => data.course),
  options: () => api<CourseAudienceOptions>('/admin/cursos/opcoes'),
  /** Retorna o curso salvo e o id gravado de cada etapa, pela `key` enviada. */
  create: (input: AdminCourseInput) =>
    api<{ course: AdminCourse; stageIds: Record<string, string> }>('/admin/cursos', { method: 'POST', body: input }),
  update: (id: string, input: AdminCourseInput, confirmation?: string | null) =>
    api<{ course: AdminCourse; stageIds: Record<string, string> }>(`/admin/cursos/${id}`, {
      method: 'PUT',
      body: input,
      confirmation,
    }),
  remove: (id: string, confirmation: string) => api(`/admin/cursos/${id}`, { method: 'DELETE', confirmation }),
  assign: (
    id: string,
    input: { audience: AdminCourseInput['audience']; mandatory: boolean; dueBusinessDays: number | null },
  ) => api<{ course: AdminCourse }>(`/admin/cursos/${id}/destinacao`, { method: 'PATCH', body: input }).then((data) => data.course),
  uploadCover: (id: string, file: File) => {
    const form = new FormData()
    form.append('file', file)
    return api<{ course: AdminCourse }>(`/admin/cursos/${id}/capa`, { method: 'POST', body: form }).then((data) => data.course)
  },
  uploadStageDocuments: (id: string, stageId: string, files: File[]) => {
    const form = new FormData()
    for (const file of files) form.append('files', file)
    return api<{ course: AdminCourse }>(`/admin/cursos/${id}/etapas/${stageId}/documentos`, {
      method: 'POST',
      body: form,
    }).then((data) => data.course)
  },
  removeDocument: (id: string, documentId: string) =>
    api<{ course: AdminCourse }>(`/admin/cursos/${id}/documentos/${documentId}`, { method: 'DELETE' }).then(
      (data) => data.course,
    ),
  videoDuration: (url: string) =>
    api<{ seconds: number | null }>(`/admin/cursos/medidas/video?url=${encodeURIComponent(url)}`).then((data) => data.seconds),
  documentReading: (documentId: string) =>
    api<{ seconds: number | null }>(`/admin/cursos/medidas/documento/${documentId}`).then((data) => data.seconds),
  fileReading: (file: File) => {
    const form = new FormData()
    form.append('file', file)
    return api<{ seconds: number | null }>('/admin/cursos/medidas/leitura', { method: 'POST', body: form }).then(
      (data) => data.seconds,
    )
  },
}

/** Trilhas de cursos (administrador e gestor de conteúdo). */
export const trailAdminApi = {
  list: () => api<{ trails: AdminTrail[] }>('/admin/trilhas').then((data) => data.trails),
  get: (id: string) => api<{ trail: AdminTrail }>(`/admin/trilhas/${id}`).then((data) => data.trail),
  create: (input: AdminTrailInput) =>
    api<{ trail: AdminTrail }>('/admin/trilhas', { method: 'POST', body: input }).then((data) => data.trail),
  update: (id: string, input: AdminTrailInput) =>
    api<{ trail: AdminTrail }>(`/admin/trilhas/${id}`, { method: 'PUT', body: input }).then((data) => data.trail),
  remove: (id: string, confirmation: string) => api(`/admin/trilhas/${id}`, { method: 'DELETE', confirmation }),
  assign: (
    id: string,
    input: { audience: AdminTrailInput['audience']; mandatory: boolean; dueBusinessDays: number | null },
  ) => api<{ trail: AdminTrail }>(`/admin/trilhas/${id}/destinacao`, { method: 'PATCH', body: input }).then((data) => data.trail),
}

export type UserInput = {
  name: string
  email: string
  password?: string
  /** administrador gerencia a universidade; colaborador é o aluno. */
  role: 'administrador' | 'colaborador' | 'gestor_conteudo'
  sectorId: number | null
  classIds: number[]
}

export const adminApi = {
  listUsers: () => api<{ users: AdminUser[] }>('/admin/usuarios').then((data) => data.users),
  createUser: (input: UserInput & { password: string }) =>
    api<{ user: AdminUser; emailWarning: string | null }>('/admin/usuarios', { method: 'POST', body: input }),
  updateUser: (id: string, input: Partial<UserInput> & { active?: boolean }) =>
    api<{ user: AdminUser }>(`/admin/usuarios/${id}`, { method: 'PATCH', body: input }).then((data) => data.user),
  deleteUser: (id: string, confirmation: string) => api(`/admin/usuarios/${id}`, { method: 'DELETE', confirmation }),

  listSectors: () => api<{ sectors: Sector[] }>('/admin/setores').then((data) => data.sectors),
  createSector: (name: string) =>
    api<{ sector: Sector }>('/admin/setores', { method: 'POST', body: { name } }).then((data) => data.sector),
  updateSector: (id: number, name: string) =>
    api<{ sector: Sector }>(`/admin/setores/${id}`, { method: 'PATCH', body: { name } }).then((data) => data.sector),
  deleteSector: (id: number, confirmation: string) => api(`/admin/setores/${id}`, { method: 'DELETE', confirmation }),

  listCategories: () =>
    api<{ categories: CourseCategoryItem[] }>('/admin/categorias').then((data) => data.categories),
  createCategory: (name: string) =>
    api<{ category: CourseCategoryItem }>('/admin/categorias', { method: 'POST', body: { name } }).then(
      (data) => data.category,
    ),
  updateCategory: (id: number, name: string) =>
    api<{ category: CourseCategoryItem }>(`/admin/categorias/${id}`, { method: 'PATCH', body: { name } }).then(
      (data) => data.category,
    ),
  deleteCategory: (id: number, confirmation: string) => api(`/admin/categorias/${id}`, { method: 'DELETE', confirmation }),

  listExams: () => api<{ exams: ExamSummary[] }>('/admin/provas').then((data) => data.exams),
  getExam: (id: string) => api<{ exam: ExamDetail }>(`/admin/provas/${id}`).then((data) => data.exam),
  createExam: (input: ExamInput) =>
    api<{ exam: ExamDetail }>('/admin/provas', { method: 'POST', body: input }).then((data) => data.exam),
  updateExam: (id: string, input: ExamInput) =>
    api<{ exam: ExamDetail }>(`/admin/provas/${id}`, { method: 'PUT', body: input }).then((data) => data.exam),
  deleteExam: (id: string, confirmation: string) => api(`/admin/provas/${id}`, { method: 'DELETE', confirmation }),

  getEmailSettings: () => api<{ settings: EmailSettings; publicUrl: string }>('/admin/email'),
  saveEmailSettings: (input: EmailSettingsInput) =>
    api<{ settings: EmailSettings }>('/admin/email', { method: 'PUT', body: input }).then((data) => data.settings),
  sendTestEmail: (to?: string) =>
    api<{ sentTo: string; settings: EmailSettings }>('/admin/email/teste', { method: 'POST', body: to ? { to } : {} }),
  /** Abre num navegador comum; a sessão vai pelo cookie. */
  emailPreviewUrl: '/api/admin/email/previa',

  listClasses: () => api<{ classes: ClassGroup[] }>('/admin/classes').then((data) => data.classes),
  createClass: (name: string, description: string | null) =>
    api<{ class: ClassGroup }>('/admin/classes', { method: 'POST', body: { name, description } }).then((data) => data.class),
  updateClass: (id: number, name: string, description: string | null) =>
    api<{ class: ClassGroup }>(`/admin/classes/${id}`, { method: 'PATCH', body: { name, description } }).then(
      (data) => data.class,
    ),
  deleteClass: (id: number, confirmation: string) => api(`/admin/classes/${id}`, { method: 'DELETE', confirmation }),
}

export type IndicatorsQuery = {
  inicio: string
  fim: string
  setorId?: number
  classeId?: number
  cursoId?: string
  trilhaId?: string
}

export type AdminIndicators = {
  filters: {
    sectors: { id: number; name: string }[]
    classes: { id: number; name: string }[]
    courses: { id: string; title: string }[]
    trails: { id: string; title: string }[]
  }
  cards: {
    completionRate: number | null
    assignedCount: number
    completedCount: number
    mandatoryOpen: number
    overdueCount: number
    notStartedCount: number
    examAverage: number | null
    examApprovalRate: number | null
    courseRating: number | null
    ratingCount: number
    certificateCount: number
    courseCertificateCount: number
    trailCertificateCount: number
    studyMinutes: number
  }
  ratingDistribution: { stars: number; count: number }[]
  comments: {
    id: string
    author: string
    role: string
    sectorName: string | null
    courseTitle: string
    category: string
    rating: number
    comment: string
    createdAt: string
  }[]
  assignments: {
    id: string
    userName: string
    sectorName: string | null
    courseTitle: string
    category: string
    status: string
    progress: number
    mandatory: boolean
    assignedAt: string
    completedAt: string | null
  }[]
  exams: {
    id: string
    userName: string
    sectorName: string | null
    courseTitle: string
    category: string
    examTitle: string
    score: number
    approved: boolean
    takenAt: string
  }[]
  ratings: {
    id: string
    userName: string
    sectorName: string | null
    courseTitle: string
    category: string
    rating: number
    comment: string | null
    createdAt: string
  }[]
  certificates: {
    id: string
    kind: 'curso' | 'trilha'
    userName: string
    sectorName: string | null
    title: string
    category: string
    hours: number
    coursesCount: number | null
    code: string
    issuedAt: string
  }[]
  status: {
    completed: number
    inProgress: number
    notStarted: number
  }
  studySeries: { key: string; label: string; minutes: number }[]
  completionSeries: { key: string; label: string; completed: number }[]
  engaged: {
    id: string
    userName: string
    studyMinutes: number
    assignedCount: number
    startedCount: number
    completedCount: number
    averageProgress: number
    lastAccessAt: string | null
  }[]
  overdue: {
    id: string
    userName: string
    sectorName: string | null
    courseTitle: string
    dueDate: string | null
    progress: number
  }[]
  notStarted: {
    id: string
    userName: string
    sectorName: string | null
    courseTitle: string
    category: string
    mandatory: boolean
    assignedAt: string
  }[]
  bySector: {
    id: string
    name: string
    users: number
    assigned: number
    completed: number
    inProgress: number
    completionRate: number
    overdue: number
    notStarted: number
  }[]
  byCourse: {
    id: string
    title: string
    category: string
    assigned: number
    started: number
    completed: number
    completionRate: number
    averageRating: number | null
    examApprovalRate: number | null
  }[]
}

/** Indicadores gerenciais (administrador e gestor de conteúdo). */
export const indicatorsAdminApi = {
  get: (query: IndicatorsQuery) => {
    const params = new URLSearchParams({ inicio: query.inicio, fim: query.fim })
    if (query.setorId) params.set('setorId', String(query.setorId))
    if (query.classeId) params.set('classeId', String(query.classeId))
    if (query.cursoId) params.set('cursoId', query.cursoId)
    if (query.trilhaId) params.set('trilhaId', query.trilhaId)
    return api<{ indicators: AdminIndicators }>(`/admin/indicadores?${params}`).then((data) => data.indicators)
  },
}
