import type { CourseAudienceOptions } from '@/types'

export type AudienceSelection = { userIds: string[]; classIds: number[] }

type AudienceUser = CourseAudienceOptions['users'][number]

/** O colaborador já recebe o curso por uma das classes escolhidas. */
export function coveredByGroup(user: AudienceUser, value: AudienceSelection) {
  return user.classIds.some((classId) => value.classIds.includes(classId))
}

/** Quantos colaboradores recebem o curso (classes escolhidas + avulsos). */
export function audienceReach(options: CourseAudienceOptions, value: AudienceSelection) {
  return options.users.filter((user) => coveredByGroup(user, value) || value.userIds.includes(user.id)).length
}
