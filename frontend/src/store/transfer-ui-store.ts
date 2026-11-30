import { create } from 'zustand'
import type { OperationType } from '@/types/api'

export interface TransferInput {
  type: OperationType
  palletNumber: string
  source: string
  destination: string
  operationId?: string
  performedBy?: string | null
  timestamp?: string
  backendStatus?: string
  replay?: boolean
}
export interface VisualTransfer extends TransferInput { startedAt: number; duration: number; key: string }
interface TransferState {
  active: VisualTransfer | null
  selectedLocation: string | null
  startTransfer: (input: TransferInput) => void
  clearTransfer: () => void
  attachOperation: (palletNumber: string, type: OperationType, metadata: { operationId: string; backendStatus: string; performedBy: string | null; timestamp: string }) => void
  selectLocation: (code: string | null) => void
}
let clearTimer: ReturnType<typeof setTimeout> | undefined
export const useTransferStore = create<TransferState>((set, get) => ({
  active: null,
  selectedLocation: null,
  startTransfer: (input) => {
    if (clearTimer) clearTimeout(clearTimer)
    const reduced = typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches
    const startedAt = Date.now()
    const duration = reduced ? 900 : 4000
    const key = `${startedAt}-${Math.random().toString(36).slice(2)}`
    set({ active: { ...input, startedAt, duration, key } })
    clearTimer = setTimeout(() => { if (get().active?.key === key) set({ active: null }) }, duration + 120)
  },
  clearTransfer: () => { if (clearTimer) clearTimeout(clearTimer); set({ active: null }) },
  attachOperation: (palletNumber, type, metadata) => {
    const active = get().active
    if (active && !active.replay && active.palletNumber === palletNumber && active.type === type) set({ active: { ...active, ...metadata } })
  },
  selectLocation: (code) => set({ selectedLocation: code }),
}))

export function transferProgress(transfer: VisualTransfer, now = Date.now()) {
  return Math.max(0, Math.min(1, (now - transfer.startedAt) / transfer.duration))
}
export function transferPhase(transfer: VisualTransfer, progress: number) {
  if (progress < 0.12) return transfer.replay ? 'Preparing visual replay' : 'Transfer confirmed'
  if (progress < 0.32) return transfer.type === 'UNLOAD' ? `Shuttle approaching ${transfer.source}` : 'Pallet pickup visualization'
  if (progress < 0.80) return `Travelling to ${transfer.destination}`
  if (progress < 0.96) return transfer.type === 'UNLOAD' ? 'Pallet leaving transfer point' : 'Pallet placement visualization'
  return 'Visualization completed'
}
