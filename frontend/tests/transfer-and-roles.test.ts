import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { canManageUsers, canOperate, canViewAnalytics } from '@/store/auth-store'
import { transferPhase, transferProgress, useTransferStore } from '@/store/transfer-ui-store'

describe('role permissions', () => {
  it('matches the backend role matrix', () => {
    expect([canOperate('admin'),canViewAnalytics('admin'),canManageUsers('admin')]).toEqual([true,true,true])
    expect([canOperate('technician'),canViewAnalytics('technician'),canManageUsers('technician')]).toEqual([true,false,false])
    expect([canOperate('auditor'),canViewAnalytics('auditor'),canManageUsers('auditor')]).toEqual([false,true,false])
    expect(canOperate(undefined)).toBe(false)
  })
})
describe('visual transfer state', () => {
  beforeEach(() => { vi.useFakeTimers(); vi.setSystemTime(new Date('2026-11-30T10:00:00Z')); useTransferStore.getState().clearTransfer() })
  afterEach(() => { useTransferStore.getState().clearTransfer(); vi.useRealTimers() })
  it('uses elapsed wall time, survives independent store reads and clears at the end', () => {
    useTransferStore.getState().startTransfer({type:'LOAD',palletNumber:'PLT-1',source:'A1',destination:'C3'})
    const started = useTransferStore.getState().active!
    expect(transferPhase(started, transferProgress(started))).toBe('Transfer confirmed')
    vi.advanceTimersByTime(2000)
    const afterNavigation = useTransferStore.getState().active!
    expect(afterNavigation.startedAt).toBe(started.startedAt)
    expect(transferProgress(afterNavigation)).toBeCloseTo(.5)
    expect(transferPhase(afterNavigation, transferProgress(afterNavigation))).toBe('Travelling to C3')
    vi.advanceTimersByTime(2200)
    expect(useTransferStore.getState().active).toBeNull()
  })
  it('uses a shorter static timeline for reduced-motion preferences', () => {
    vi.spyOn(window, 'matchMedia').mockReturnValue({ matches: true } as MediaQueryList)
    useTransferStore.getState().startTransfer({type:'LOAD',palletNumber:'PLT-1',source:'A1',destination:'B2'})
    expect(useTransferStore.getState().active?.duration).toBe(900)
    vi.advanceTimersByTime(1100)
    expect(useTransferStore.getState().active).toBeNull()
  })
  it('only attaches an actual matching operation record and identifies replays', () => {
    useTransferStore.getState().startTransfer({type:'UNLOAD',palletNumber:'PLT-1',source:'C3',destination:'A1'})
    const metadata = {operationId:'real-id',backendStatus:'COMPLETED',performedBy:'admin',timestamp:'2026-11-30T10:00:00Z'}
    useTransferStore.getState().attachOperation('other','UNLOAD',metadata)
    expect(useTransferStore.getState().active?.operationId).toBeUndefined()
    useTransferStore.getState().attachOperation('PLT-1','UNLOAD',metadata)
    expect(useTransferStore.getState().active?.operationId).toBe('real-id')
    useTransferStore.getState().startTransfer({type:'LOAD',palletNumber:'PLT-2',source:'A1',destination:'B2',replay:true})
    expect(transferPhase(useTransferStore.getState().active!, 0)).toBe('Preparing visual replay')
  })
})
