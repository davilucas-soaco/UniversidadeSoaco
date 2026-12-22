import type { AdminCourse, CourseAudienceOptions } from '@/types'

export type AudienceSelection = { userIds: string[]; sectorIds: number[]; classIds: number[] }

export const AUDIENCE_NOT_ASSIGNED = '(Não atribuído)'

export type AudienceDestinationKind = 'class' | 'sector' | 'user' | 'trail'

export type AudienceDestination = {
  kind: AudienceDestinationKind
  key: string
  name: string
  label: string
}

const destinationPrefix: Record<AudienceDestinationKind, string> = {
  class: 'Classe',
  sector: 'Setor',
  user: 'Colaborador',
  trail: 'Trilha',
}

function destination(kind: AudienceDestinationKind, id: string | number, name: string): AudienceDestination {
  return { kind, key: `${kind}-${id}`, name, label: `${destinationPrefix[kind]} · ${name}` }
}

/** Destinações visíveis na tabela: grupos, colaboradores avulsos e, no curso, as trilhas em que ele entra. */
export function audienceDestinations(
  audience: AdminCourse['audience'],
  trails: { id: string; title: string }[] = [],
): AudienceDestination[] {
  return [
    ...audience.classes.map((item) => destination('class', item.id, item.name)),
    ...audience.sectors.map((item) => destination('sector', item.id, item.name)),
    ...audience.users.map((item) => destination('user', item.id, item.name)),
    ...trails.map((item) => destination('trail', item.id, item.title)),
  ]
}

export function audienceFilterValues(destinations: AudienceDestination[]) {
  return destinations.length > 0 ? destinations.map((item) => item.label) : [AUDIENCE_NOT_ASSIGNED]
}

type AudienceUser = CourseAudienceOptions['users'][number]

/** O colaborador já recebe o curso por um dos setores ou das classes escolhidos. */
export function coveredByGroup(user: AudienceUser, value: AudienceSelection) {
  if (user.sectorId !== null && value.sectorIds.includes(user.sectorId)) return true
  return user.classIds.some((classId) => value.classIds.includes(classId))
}

/** Quantos colaboradores recebem o curso (grupo escolhido + avulsos). */
export function audienceReach(options: CourseAudienceOptions, value: AudienceSelection) {
  return options.users.filter((user) => coveredByGroup(user, value) || value.userIds.includes(user.id)).length
}
