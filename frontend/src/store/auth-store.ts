import { create } from 'zustand'
import type { AuthTokens, User } from '@/types/api'

type Session = AuthTokens
const SESSION_KEY = 'warehouseos.session'
function readSession(): Session | null {
  try {
    const raw = sessionStorage.getItem(SESSION_KEY)
    if (!raw) return null
    const session = JSON.parse(raw) as Session
    return session.access && session.refresh && session.user ? session : null
  } catch { return null }
}
function writeSession(session: Session | null) {
  try {
    if (session) sessionStorage.setItem(SESSION_KEY, JSON.stringify(session))
    else sessionStorage.removeItem(SESSION_KEY)
  } catch { /* The in-memory session still works when storage is unavailable. */ }
}
interface AuthState {
  session: Session | null
  setSession: (session: Session) => void
  setTokens: (access: string, refresh: string) => void
  setUser: (user: User) => void
  clearSession: () => void
}
export const useAuthStore = create<AuthState>((set, get) => ({
  session: readSession(),
  setSession: (session) => { writeSession(session); set({ session }) },
  setTokens: (access, refresh) => {
    const current = get().session
    if (!current) return
    const session = { ...current, access, refresh }
    writeSession(session); set({ session })
  },
  setUser: (user) => {
    const current = get().session
    if (!current) return
    const session = { ...current, user }
    writeSession(session); set({ session })
  },
  clearSession: () => { writeSession(null); set({ session: null }) },
}))

export const canOperate = (role?: string) => role === 'admin' || role === 'technician'
export const canViewAnalytics = (role?: string) => role === 'admin' || role === 'auditor'
export const canManageUsers = (role?: string) => role === 'admin'
