import type { NavItem, UserRole } from '@/types'

const MANAGERS: UserRole[] = ['administrador', 'gestor_conteudo']
const ADMINS: UserRole[] = ['administrador']

export const collaboratorNav: NavItem[] = [
  { to: '/', label: 'Dashboard', icon: 'dashboard' },
  { to: '/conteudos', label: 'Meus Cursos', icon: 'contents' },
]

export const adminNav: NavItem[] = [
  { to: '/admin/conteudos', label: 'Gestão de conteúdos', icon: 'admin-courses', roles: MANAGERS },
  { to: '/admin/colaboradores', label: 'Colaboradores', icon: 'admin-users', roles: ADMINS },
  { to: '/admin/indicadores', label: 'Indicadores', icon: 'admin-metrics', roles: MANAGERS },
  { to: '/admin/configuracoes', label: 'Configurações', icon: 'settings', roles: ADMINS },
]

export function navForRole(items: NavItem[], role: UserRole) {
  return items.filter((item) => !item.roles || item.roles.includes(role))
}

/** Aula e trilha ficam em Meus Cursos; na simulação da gestão, o menu continua em Gestão de conteúdos. */
export function isNavItemActive(itemTo: string, pathname: string, search = '') {
  const preview = new URLSearchParams(search).get('simulacao') === '1'
  const inLesson = pathname.startsWith('/aula/') || pathname.startsWith('/trilha/')

  if (itemTo === '/') return pathname === '/'
  if (itemTo === '/conteudos') return pathname === '/conteudos' || (inLesson && !preview)
  if (itemTo === '/admin/conteudos') {
    return pathname === '/admin/conteudos' || pathname.startsWith('/admin/conteudos/') || pathname.startsWith('/admin/trilhas/') || (inLesson && preview)
  }
  return pathname === itemTo || pathname.startsWith(`${itemTo}/`)
}

/** Aluno acessa a plataforma; gestão de usuários e configurações é só do administrador. */
export function canAccessPath(path: string, role: UserRole) {
  if (path.startsWith('/admin/colaboradores') || path.startsWith('/admin/configuracoes')) {
    return role === 'administrador'
  }
  if (path.startsWith('/admin')) return MANAGERS.includes(role)
  return true
}

export const mainNav: NavItem[] = [...collaboratorNav, ...adminNav]

export const pageMeta: Record<string, { title: string; subtitle: string }> = {
  '/': {
    title: 'Dashboard',
    subtitle: 'Acompanhe sua evolução na Universidade Corporativa.',
  },
  '/conteudos': {
    title: 'Meus Cursos',
    subtitle: 'Cursos e conteúdos destinados a você.',
  },
  '/aula/:courseId': {
    title: 'Aula',
    subtitle: 'Ambiente interativo de aprendizagem.',
  },
  '/desempenho': {
    title: 'Meu Desempenho',
    subtitle: 'Histórico de progresso, conclusões e pontuação.',
  },
  '/perfil': {
    title: 'Meu Perfil',
    subtitle: 'Dados pessoais, setor e preferências da conta.',
  },
  '/ajuda': {
    title: 'Ajuda',
    subtitle: 'Orientação de uso e suporte da plataforma.',
  },
  '/admin/conteudos': {
    title: 'Gestão de conteúdos',
    subtitle: 'Organize cursos e materiais da universidade.',
  },
  '/admin/conteudos/novo': {
    title: 'Novo curso',
    subtitle: 'Cadastre um vídeo ou documentos para a Universidade Corporativa.',
  },
  '/admin/colaboradores': {
    title: 'Colaboradores',
    subtitle: 'Cadastre alunos e administradores e defina a permissão de cada um.',
  },
  '/admin/indicadores': {
    title: 'Indicadores',
    subtitle: 'Visão gerencial de progresso, pontuação e conclusão.',
  },
  '/admin/configuracoes': {
    title: 'Configurações',
    subtitle: 'Cadastre os setores, as classes usadas na destinação de cursos e as categorias.',
  },
}
