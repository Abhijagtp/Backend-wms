import { useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import { Activity, ArrowRight, Radio } from 'lucide-react'
import { Badge, Card, DetailRow, ErrorState, LoadingState, PageHeading, SectionHeading, StatusBadge } from '@/components/ui/common'
import { Button } from '@/components/ui/button'
import { ShuttleCard } from '@/components/shared/OperationalCards'
import { OperationsTable } from '@/components/operations/OperationsTable'
import { WarehouseMap } from '@/components/warehouse/WarehouseMap'
import { useWarehouse } from '@/services/queries'
import { transferPhase, useTransferStore } from '@/store/transfer-ui-store'
import { formatDateTime, shortId, titleCase, useVisualProgress } from '@/utils/format'

function TransferDetails() {
  const active = useTransferStore((s) => s.active); const progress = useVisualProgress(active)
  const steps = active?.replay ? [
    ['Recorded operation', 'Backend history'], ['Replay started', 'Client event'], ['Pickup', 'Visual phase'], ['Travel', 'Visual phase'], ['Placement', 'Visual phase'], ['Replay completed', 'Client event'],
  ] : [
    ['Request submitted', 'Client event'], ['Backend confirmation', 'API result'], ['Shuttle pickup', 'Visual phase'], ['Travel', 'Visual phase'], ['Placement', 'Visual phase'], ['Visualization completed', 'Client event'],
  ]
  const step = progress < .12 ? 1 : progress < .32 ? 2 : progress < .80 ? 3 : progress < .96 ? 4 : 5
  return <Card className="live-status-card"><SectionHeading title="Visual transfer" description="Client-side representation, not telemetry" action={<Activity size={16} color="#58d9df" />} />
    {!active ? <div className="live-empty"><Radio className="live-empty-icon" size={22}/><strong>No active visual transfer</strong><p>A confirmed load or unload will appear here as a short visualization.</p></div> : <><div className="transfer-status"><span>{active.replay ? 'VISUAL REPLAY' : 'VISUAL TRANSFER'}</span><strong>{Math.round(progress*100)}%</strong></div><div style={{color:'#d8eef0',fontSize:12,fontWeight:650,marginBottom:10}}>{transferPhase(active, progress)}</div><DetailRow label="Operation">{active.operationId ? `#${shortId(active.operationId)}` : 'Reference not provided'}</DetailRow><DetailRow label="Type">{titleCase(active.type)}</DetailRow><DetailRow label="Pallet">{active.palletNumber}</DetailRow><DetailRow label="Route"><span style={{display:'flex',alignItems:'center',gap:5}}>{active.source}<ArrowRight size={12}/>{active.destination}</span></DetailRow><DetailRow label="Performed by">{active.performedBy || '—'}</DetailRow><DetailRow label="Recorded at">{active.timestamp ? formatDateTime(active.timestamp) : 'Not provided in response'}</DetailRow><DetailRow label="Backend result">{active.backendStatus ? <StatusBadge status={active.backendStatus}/> : <Badge tone="green">Request confirmed</Badge>}</DetailRow><div className="drawer-section-title">TRANSFER TIMELINE</div><div className="timeline">{steps.map(([label,kind],i) => <div key={label} className={`timeline-item ${i < step ? 'done' : i === step ? 'current' : ''}`}><span className="timeline-dot"/><div className="timeline-copy"><strong>{label}</strong><small>{kind}</small></div></div>)}</div></>}
  </Card>
}
export function LivePage() {
  const warehouse = useWarehouse(); const navigate = useNavigate(); const select = useTransferStore((s) => s.selectLocation); const selected = useTransferStore((s) => s.selectedLocation)
  const onSelect = useCallback((code: string) => { select(code); navigate('/warehouse') }, [select,navigate])
  return <><PageHeading eyebrow="OPERATIONAL MONITORING" title="Live status" description="Backend status and a shared visualization of confirmed transfers." action={<Button variant="outline" onClick={() => warehouse.refetch()} disabled={warehouse.isFetching}><Activity size={14}/> Refresh status</Button>} />
    <div className="live-layout"><Card className="live-map"><div className="card-heading"><SectionHeading eyebrow="WAREHOUSE VISUALIZATION" title="Transfer monitor" description="Warehouse state is backend-confirmed; movement is illustrative." /></div>{!warehouse.data ? warehouse.isLoading ? <LoadingState /> : <ErrorState error={warehouse.error} onRetry={() => warehouse.refetch()} title="Unable to retrieve warehouse data" /> : <WarehouseMap data={warehouse.data} selected={selected} onSelect={onSelect} />}</Card><div className="live-stack"><TransferDetails/><ShuttleCard/></div></div><div className="live-history"><OperationsTable embedded /></div>
  </>
}
