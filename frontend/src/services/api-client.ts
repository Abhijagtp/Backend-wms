import { useAuthStore } from '@/store/auth-store'
import type { ApiEnvelope } from '@/types/api'

export const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || '/api/v1').replace(/\/$/, '')

export class ApiError extends Error {
  status: number
  errors?: Record<string, unknown>
  constructor(message: string, status: number, errors?: Record<string, unknown>) {
    super(message); this.name = 'ApiError'; this.status = status; this.errors = errors
  }
}
function detailMessage(message: string | undefined, errors?: Record<string, unknown>): string {
  if (!errors) return message || 'Something went wrong.'
  const details = Object.entries(errors).flatMap(([key, value]) => {
    const label = key === 'non_field_errors' ? '' : `${key.replaceAll('_', ' ')}: `
    if (Array.isArray(value)) return value.map((v) => `${label}${String(v)}`)
    if (typeof value === 'string') return [`${label}${value}`]
    return []
  })
  return details.length ? `${message && message !== 'Validation error.' ? `${message} ` : ''}${details.join(' ')}` : (message || 'Something went wrong.')
}
let refreshPromise: Promise<string> | null = null
async function refreshAccess(): Promise<string> {
  if (refreshPromise) return refreshPromise
  refreshPromise = (async () => {
    const refresh = useAuthStore.getState().session?.refresh
    if (!refresh) throw new ApiError('Your session has expired. Please sign in again.', 401)
    let response: Response
    try {
      response = await fetch(`${API_BASE_URL}/auth/token/refresh/`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ refresh }),
      })
    } catch { throw new ApiError('Unable to reach the server. Please check your connection.', 0) }
    const body = await response.json().catch(() => ({})) as ApiEnvelope<{ access: string; refresh: string }>
    if (!response.ok || !body.data?.access) {
      useAuthStore.getState().clearSession()
      throw new ApiError('Your session has expired. Please sign in again.', 401)
    }
    useAuthStore.getState().setTokens(body.data.access, body.data.refresh || refresh)
    return body.data.access
  })().finally(() => { refreshPromise = null })
  return refreshPromise
}

interface RequestOptions { method?: 'GET' | 'POST' | 'PATCH'; body?: unknown; auth?: boolean; signal?: AbortSignal }
export async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { method = 'GET', body, auth = true, signal } = options
  const send = async (token?: string) => {
    const headers: Record<string, string> = { Accept: 'application/json' }
    if (body !== undefined) headers['Content-Type'] = 'application/json'
    if (token && auth) headers.Authorization = `Bearer ${token}`
    try {
      return await fetch(`${API_BASE_URL}${path}`, { method, headers, body: body === undefined ? undefined : JSON.stringify(body), signal })
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') throw error
      throw new ApiError('Unable to reach the server. Please check your connection.', 0)
    }
  }
  let response = await send(useAuthStore.getState().session?.access)
  if (response.status === 401 && auth && useAuthStore.getState().session?.refresh) {
    const token = await refreshAccess()
    response = await send(token)
    if (response.status === 401) useAuthStore.getState().clearSession()
  }
  const result = await response.json().catch(() => ({})) as ApiEnvelope<unknown>
  if (!response.ok || result.success === false) {
    const message = response.status === 403 ? 'You do not have permission to perform this action.' : detailMessage(result.message, result.errors)
    throw new ApiError(message, response.status, result.errors)
  }
  return result as T
}
export async function data<T>(path: string, options?: RequestOptions): Promise<T> {
  const result = await request<ApiEnvelope<T>>(path, options)
  return result.data as T
}
export function queryString(values: Record<string, string | number | undefined | null>) {
  const params = new URLSearchParams()
  Object.entries(values).forEach(([key, value]) => { if (value !== undefined && value !== null && value !== '') params.set(key, String(value)) })
  const result = params.toString()
  return result ? `?${result}` : ''
}
