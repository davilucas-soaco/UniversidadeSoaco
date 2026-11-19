/** URL que o navegador consegue abrir. Arquivo enviado vira a rota autenticada da capa. */
export function urlCapa(cursoId: string, capa: string | null | undefined, versao?: string | number) {
  if (!capa) return null
  if (/^https?:\/\//i.test(capa)) return capa
  const marca = versao ? `?v=${encodeURIComponent(String(versao))}` : ''
  return `/api/cursos/${cursoId}/capa${marca}`
}
