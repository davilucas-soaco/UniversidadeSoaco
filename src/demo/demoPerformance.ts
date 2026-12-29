import type { PerformancePoint, PerformanceSource, PeriodKey } from '@/types'

function demoSources(label: string, points: number, userName: string): PerformanceSource[] {
  if (points <= 0) return []
  return [
    {
      id: `${label}-${userName}-${points}`,
      userName,
      courseTitle: 'Curso de demonstração',
      reason: 'Conclusão de curso',
      points,
      createdAt: '2026-11-13T12:00:00.000Z',
    },
  ]
}

function demoPoint(label: string, points: number, average: number): PerformancePoint {
  return {
    label,
    points,
    average,
    sources: demoSources(label, points, 'Você'),
    teamSources: demoSources(label, average, 'Equipe'),
  }
}

export const performanceByPeriod: Record<PeriodKey, PerformancePoint[]> = {
  '30d': [
    demoPoint('06/10', 0, 4),
    demoPoint('09/10', 8, 6),
    demoPoint('12/10', 0, 5),
    demoPoint('15/10', 10, 7),
    demoPoint('18/10', 7, 8),
    demoPoint('21/10', 0, 6),
    demoPoint('24/10', 9, 8),
    demoPoint('27/10', 8, 7),
    demoPoint('30/10', 0, 5),
    demoPoint('02/11', 10, 8),
    demoPoint('05/11', 8, 7),
  ],
  '6m': [
    demoPoint('Jun', 16, 12),
    demoPoint('Jul', 8, 11),
    demoPoint('Ago', 11, 13),
    demoPoint('Set', 15, 12),
    demoPoint('Out', 12, 14),
    demoPoint('Nov', 18, 13),
  ],
  '12m': [
    demoPoint('Dez', 8, 9),
    demoPoint('Jan', 10, 10),
    demoPoint('Fev', 7, 11),
    demoPoint('Mar', 14, 12),
    demoPoint('Abr', 9, 11),
    demoPoint('Mai', 12, 12),
    demoPoint('Jun', 16, 13),
    demoPoint('Jul', 8, 12),
    demoPoint('Ago', 11, 13),
    demoPoint('Set', 15, 12),
    demoPoint('Out', 12, 14),
    demoPoint('Nov', 6, 11),
  ],
}
