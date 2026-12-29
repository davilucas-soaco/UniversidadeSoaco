export const UNAUTHORIZED_EVENT = 'soaco:unauthorized'

export class ApiError extends Error {
  status: number
  code?: string

  constructor(status: number, message: string, code?: string) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.code = code
  }
}

export function isPasswordRequired(error: unknown) {
  return error instanceof ApiError && error.code === 'PASSWORD_REQUIRED'
}

type RequestOptions = {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE'
  body?: unknown
  signal?: AbortSignal
  /** Autorização emitida depois de confirmar a senha de login. */
  confirmation?: string | null
}

/** Chamada à API do backend (mesma origem; em dev o Vite faz proxy de /api). */
export async function api<T>(path: string, { method = 'GET', body, signal, confirmation }: RequestOptions = {}): Promise<T> {
  const offlineMessage = 'Não foi possível conectar ao servidor. Verifique se o backend está rodando.'
  let response: Response
  try {
    const isForm = body instanceof FormData
    const headers: Record<string, string> = {}
    if (body !== undefined && !isForm) headers['Content-Type'] = 'application/json'
    if (confirmation) headers['X-Confirmacao-Senha'] = confirmation
    response = await fetch(`/api${path}`, {
      method,
      signal,
      credentials: 'same-origin',
      headers,
      body: body === undefined ? undefined : isForm ? body : JSON.stringify(body),
    })
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') throw error
    throw new ApiError(0, offlineMessage)
  }

  const payload = (await response.json().catch(() => null)) as (T & { error?: string; code?: string }) | null

  if (!response.ok) {
    if (response.status === 401 && !path.startsWith('/auth/login')) {
      window.dispatchEvent(new Event(UNAUTHORIZED_EVENT))
    }
    const fallback = response.status >= 502 && response.status <= 504 ? offlineMessage : 'Erro ao comunicar com o servidor.'
    throw new ApiError(response.status, payload?.error ?? fallback, payload?.code)
  }

  return payload as T
}

/** Confere a senha de login e devolve a autorização para uma exclusão sensível. */
export function confirmPassword(password: string, courseId?: string) {
  return api<{ confirmation: string }>('/auth/confirmar-senha', { method: 'POST', body: { password, courseId } }).then(
    (data) => data.confirmation,
  )
}
