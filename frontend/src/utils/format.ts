import { useEffect, useState } from 'react'
import { clsx, type ClassValue } from 'clsx'
import { twMerge } from 'tailwind-merge'
import type { VisualTransfer } from '@/store/transfer-ui-store'
import { transferProgress } from '@/store/transfer-ui-store'

export const cn = (...classes: ClassValue[]) => twMerge(clsx(classes))
export const formatDate = (value?: string | number | null, options?: Intl.DateTimeFormatOptions) => {
  if (!value) return '—'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return '—'
  return new Intl.DateTimeFormat(undefined, options || { month: 'short', day: 'numeric', year: 'numeric' }).format(date)
}
export const formatDateTime = (value?: string | number | null) => formatDate(value, { month: 'short', day: 'numeric', year: 'numeric', hour: '2-digit', minute: '2-digit' })
export const formatTime = (value?: string | number | null) => formatDate(value, { hour: '2-digit', minute: '2-digit', second: '2-digit' })
export const titleCase = (value?: string | null) => (value || 'Unknown').toLowerCase().replaceAll('_', ' ').replace(/\b\w/g, (s) => s.toUpperCase())
export const shortId = (id?: string | null) => id ? id.slice(0, 8).toUpperCase() : '—'
export const initials = (name: string) => name.trim().split(/\s+/).slice(0, 2).map((x) => x[0]).join('').toUpperCase() || 'U'
export function useDebounced<T>(value: T, delay = 300) {
  const [debounced, setDebounced] = useState(value)
  useEffect(() => { const id = setTimeout(() => setDebounced(value), delay); return () => clearTimeout(id) }, [value, delay])
  return debounced
}
export function useVisualProgress(active: VisualTransfer | null) {
  const [now, setNow] = useState(Date.now())
  useEffect(() => {
    if (!active) return
    setNow(Date.now())
    const timer = setInterval(() => setNow(Date.now()), 100)
    return () => clearInterval(timer)
  }, [active])
  return active ? transferProgress(active, now) : 0
}
export function greeting() {
  const hour = new Date().getHours()
  return hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening'
}
