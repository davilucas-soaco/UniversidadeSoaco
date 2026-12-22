/** Query da gestão ao abrir curso ou trilha em "Testar visão aluno". */
export const STUDENT_PREVIEW_QUERY = 'simulacao=1'

export function isStudentPreview(search: string | URLSearchParams) {
  const params = typeof search === 'string' ? new URLSearchParams(search) : search
  return params.get('simulacao') === '1'
}

export function studentPreviewPath(path: string, preview: boolean) {
  return preview ? `${path}?${STUDENT_PREVIEW_QUERY}` : path
}
