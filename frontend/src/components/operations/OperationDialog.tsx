import { useEffect, useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { ArrowRight, Info } from 'lucide-react'
import { useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Dialog } from '@/components/ui/dialog'
import { DetailRow, Field, Spinner } from '@/components/ui/common'
import { api } from '@/services/api'
import { useAuthStore } from '@/store/auth-store'
import { useTransferStore } from '@/store/transfer-ui-store'
import type { LocationDetail, OperationType } from '@/types/api'

const schema = z.object({
  pallet_number: z.string().trim().min(1, 'Enter a pallet identifier.').max(50),
  barcode: z.string().trim().min(1, 'Enter a barcode.').max(100),
  product_name: z.string().trim().min(1, 'Enter a product name.').max(255),
  quantity: z.number().int('Enter a whole number.').min(1, 'Quantity must be at least 1.'),
})
type Values = z.infer<typeof schema>
export function OperationDialog({ location, mode, open, onOpenChange }: { location: LocationDetail; mode: OperationType; open: boolean; onOpenChange: (open: boolean) => void }) {
  const queryClient = useQueryClient()
  const user = useAuthStore((s) => s.session!.user)
  const startTransfer = useTransferStore((s) => s.startTransfer)
  const attachOperation = useTransferStore((s) => s.attachOperation)
  const active = useTransferStore((s) => s.active)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')
  const { register, handleSubmit, reset, formState: { errors } } = useForm<Values>({ resolver: zodResolver(schema), defaultValues: { pallet_number:'', barcode:'', product_name:'', quantity:1 } })
  useEffect(() => { if (open) { setError(''); reset({ pallet_number:'', barcode:'', product_name:'', quantity:1 }) } }, [open, reset, location.code])
  async function perform(values?: Values) {
    if (pending || active || (mode === 'LOAD' && !values)) return
    setPending(true); setError('')
    const requestedAt = Date.now()
    try {
      const result = mode === 'LOAD' && values ? await api.load({ ...values, destination_location: location.code }) : await api.unload(location.code)
      const palletNumber = result.pallet_number
      const source = mode === 'LOAD' ? 'A1' : location.code
      const destination = mode === 'LOAD' ? location.code : 'A1'
      startTransfer({ type: mode, palletNumber, source, destination, performedBy: user.username })
      // Mutation responses do not include an operation UUID or status. Look it up in history,
      // but never delay or fabricate the confirmed visualization if that read fails.
      void api.operations({ search: palletNumber, page_size: 20 }).then((page) => {
        const record = page.data.find((op) => op.pallet_number === palletNumber && op.operation_type === mode && op.source_location_code === source && op.destination_location_code === destination && op.performed_by_username === user.username && new Date(op.created_at).getTime() >= requestedAt - 5000)
        if (record) attachOperation(palletNumber, mode, { operationId: record.id, backendStatus: record.status, performedBy: record.performed_by_username, timestamp: record.created_at })
      }).catch(() => { /* A successful mutation stays confirmed even if history is unavailable. */ })
      void Promise.all(['warehouse', 'location', 'pallets', 'pallet', 'pallet-number', 'operations', 'operation', 'analytics', 'shuttle'].map((key) => queryClient.invalidateQueries({ queryKey:[key] }))).catch(() => { /* Queries expose their own refresh errors. */ })
      toast.success(`${mode === 'LOAD' ? 'Load' : 'Unload'} confirmed`, { description: `${palletNumber}: ${source} → ${destination}. Visualizing the confirmed result.` })
      onOpenChange(false)
    } catch (err) {
      const message = err instanceof Error ? err.message : 'The operation could not be completed.'
      setError(message); toast.error('Operation failed', { description: message })
      void queryClient.invalidateQueries({ queryKey:['warehouse'] }); void queryClient.invalidateQueries({ queryKey:['location', location.code] })
    } finally { setPending(false) }
  }
  const isLoad = mode === 'LOAD'
  return <Dialog open={open} onOpenChange={(next) => { if (!pending) onOpenChange(next) }} title={isLoad ? 'Load pallet' : 'Unload pallet'} description={isLoad ? 'Create a pallet and move it from A1 into this location.' : 'Confirm the pallet leaving this storage location.'}>
    <form onSubmit={isLoad ? handleSubmit((v) => perform(v)) : (event) => { event.preventDefault(); void perform() }}>
      <div className="dialog-body"><div className="summary-box"><DetailRow label="Transfer route"><span style={{display:'flex',alignItems:'center',gap:6}}>{isLoad ? 'A1' : location.code} <ArrowRight size={13} /> {isLoad ? location.code : 'A1'}</span></DetailRow>{!isLoad && <DetailRow label="Pallet">{location.pallet?.pallet_number || '—'}</DetailRow>}</div>
        {isLoad && <><div className="form-grid"><Field label="Pallet identifier" htmlFor="pallet_number" error={errors.pallet_number?.message}><input id="pallet_number" className="input" placeholder="e.g. PLT-001" maxLength={50} {...register('pallet_number')} /></Field><Field label="Barcode" htmlFor="barcode" error={errors.barcode?.message}><input id="barcode" className="input" placeholder="e.g. BC-001" maxLength={100} {...register('barcode')} /></Field></div><Field label="Product name" htmlFor="product_name" error={errors.product_name?.message}><input id="product_name" className="input" placeholder="Enter product name" maxLength={255} {...register('product_name')} /></Field><Field label="Quantity" htmlFor="quantity" error={errors.quantity?.message}><input id="quantity" type="number" min="1" step="1" className="input" {...register('quantity', { valueAsNumber: true })} /></Field></>}
        {!isLoad && <p className="dialog-footnote"><Info size={13} style={{display:'inline',verticalAlign:'-2px',marginRight:5}} /> The pallet will be marked unloaded. Its history remains available; A1 is not permanent storage.</p>}
        <p className="dialog-footnote">The backend completes this operation immediately. The shuttle movement shown afterwards is a visualization, not physical telemetry.</p>
        {error && <div className="form-error" role="alert">{error}</div>}{active && <div className="form-error">Wait for the current visualization to finish before starting another.</div>}
      </div><div className="dialog-footer"><Button variant="outline" onClick={() => onOpenChange(false)} disabled={pending}>Cancel</Button><Button variant="primary" type="submit" disabled={pending || !!active}>{pending ? <><Spinner /> Submitting {isLoad ? 'load' : 'unload'} request…</> : <>Confirm {isLoad ? 'load' : 'unload'} <ArrowRight size={14} /></>}</Button></div>
    </form>
  </Dialog>
}
