import { useNavigate } from 'react-router-dom'
import { Activity, ArrowDownLeft, ArrowRight, ArrowUpRight, Battery, Bot, Box, ChartNoAxesCombined, CircleGauge, Grid2X2, Layers3, PackageCheck } from 'lucide-react'
import { Card, EmptyState, ErrorState, LoadingState, SectionHeading, StatusBadge, TextLink } from '@/components/ui/common'
import { useRecentOperations, useShuttle } from '@/services/queries'
import { useTransferStore, transferPhase } from '@/store/transfer-ui-store'
import type { OccupancySnapshot, WarehouseMapData } from '@/types/api'
import { formatDate, formatDateTime, formatTime, titleCase, useVisualProgress } from '@/utils/format'

export function KpiGrid({ map }: { map: WarehouseMapData }) {
  const shuttle = useShuttle()
  const occupancy = map.storage_capacity ? Math.round((map.occupied / map.storage_capacity) * 1000) / 10 : 0
  const items = [
    { label:'Storage capacity', value:String(map.storage_capacity), caption:'Storage locations · A1 excluded', icon:Grid2X2, color:'cyan' },
    { label:'Occupied locations', value:String(map.occupied).padStart(2, '0'), caption:'Pallets currently in storage', icon:PackageCheck, color:'blue' },
    { label:'Available locations', value:String(map.free).padStart(2, '0'), caption:'Ready for storage', icon:Box, color:'green' },
    { label:'Occupancy rate', value:`${occupancy}%`, caption:'Of total storage capacity', icon:CircleGauge, color:'purple', progress:occupancy },
    { label:'Shuttle status', value:shuttle.data ? titleCase(shuttle.data.status) : shuttle.isLoading ? 'Checking' : 'Unavailable', caption:shuttle.data?.identifier || 'Backend-reported status', icon:Bot, color:'amber', textual:true },
  ]
  return <div className="kpi-grid">{items.map((item) => { const Icon = item.icon; return <Card className="kpi-card" key={item.label}><div className="kpi-top"><span>{item.label}</span><span className={`kpi-icon ${item.color}`}><Icon size={15} strokeWidth={1.8} /></span></div><div className={`kpi-value${item.textual ? ' textual' : ''}`}>{item.value}</div><div className="kpi-caption">{item.caption}</div>{item.progress !== undefined && <div className="inline-progress"><span style={{width:`${Math.min(100,item.progress)}%`}} /></div>}</Card> })}</div>
}
export function ShuttleCard() {
  const query = useShuttle()
  return <Card className="shuttle-card"><SectionHeading title="Shuttle status" description="Backend-reported information" action={<span className="kpi-icon cyan"><Bot size={15} /></span>} />
    {query.isLoading ? <LoadingState compact label="Checking shuttle…" /> : query.isError || !query.data ? <ErrorState compact error={query.error} onRetry={() => query.refetch()} title="Shuttle unavailable" /> : <><div className="shuttle-topline"><div className="shuttle-graphic-box"><Bot size={23} strokeWidth={1.5} /></div><div className="shuttle-name"><strong>{query.data.identifier}</strong><small>Automated shuttle</small></div><StatusBadge status={query.data.status} /></div>
      {typeof query.data.battery_percentage === 'number' && <><div className="shuttle-battery"><span style={{display:'flex',gap:5,alignItems:'center'}}><Battery size={13} /> Battery level</span><strong>{query.data.battery_percentage}%</strong></div><div className="battery-track"><span style={{width:`${Math.max(0,Math.min(100,query.data.battery_percentage))}%`}} /></div></>}
      <div className="shuttle-note">Last read {formatTime(query.dataUpdatedAt)} · No physical telemetry</div></>}
  </Card>
}
export function VisualTransferCard() {
  const active = useTransferStore((s) => s.active)
  const progress = useVisualProgress(active)
  const navigate = useNavigate()
  return <Card className="visual-card"><div className="visual-card-header"><span>TRANSFER VISUALIZATION</span><Activity size={15} color="#65dfe2" /></div>{active ? <><strong>{transferPhase(active, progress)}</strong><p>{active.replay ? 'Visual replay' : `Backend: ${active.backendStatus ? titleCase(active.backendStatus) : 'confirmed'}`} · {active.palletNumber}</p><div className="visual-route"><b>{active.source}</b><ArrowRight size={14}/><b>{active.destination}</b></div><TextLink onClick={() => navigate('/live')}>View live status</TextLink></> : <><strong>No active visual transfer</strong><p>Confirmed operations are visualized here. This is not a live hardware feed.</p><TextLink onClick={() => navigate('/live')}>View live status</TextLink></>}</Card>
}
export function RecentActivity() {
  const query = useRecentOperations(); const navigate = useNavigate()
  return <Card className="activity-card"><SectionHeading title="Recent activity" description="Latest recorded operations" action={<TextLink onClick={() => navigate('/operations')}>View all</TextLink>} />
    {query.isLoading ? <LoadingState compact /> : query.isError ? <ErrorState compact error={query.error} onRetry={() => query.refetch()} /> : !query.data?.data.length ? <EmptyState compact title="No operations yet" description="Completed loads and unloads will appear here." icon={<Activity size={19} />} /> : <div className="activity-list">{query.data.data.slice(0, 3).map((op) => <div className="activity-item" key={op.id}><div className={`activity-icon ${op.operation_type === 'UNLOAD' ? 'unload' : ''}`}>{op.operation_type === 'LOAD' ? <ArrowDownLeft size={14} /> : <ArrowUpRight size={14} />}</div><div className="activity-copy"><strong>{op.operation_type === 'LOAD' ? 'Pallet loaded' : 'Pallet unloaded'}</strong><span>{op.pallet_number} · {op.source_location_code || '—'} → {op.destination_location_code || '—'}</span></div><span className="activity-time">{formatDate(op.created_at, { month:'short', day:'numeric' })}</span></div>)}</div>}
  </Card>
}
export function RecentOperationsCard() {
  const query = useRecentOperations(); const navigate = useNavigate()
  return <Card><div className="card-heading"><SectionHeading title="Recent operations" description="A record of the latest warehouse movements" action={<TextLink onClick={() => navigate('/operations')}>View all operations</TextLink>} /></div>
    {query.isLoading ? <LoadingState compact /> : query.isError ? <ErrorState compact error={query.error} onRetry={() => query.refetch()} /> : !query.data?.data.length ? <EmptyState compact title="No operations recorded" description="Load and unload activity will appear here." /> : <div className="table-wrap"><table className="data-table"><thead><tr><th>Pallet ID</th><th>Type</th><th>Route</th><th>Date & time</th><th>Status</th></tr></thead><tbody>{query.data.data.slice(0,4).map((op) => <tr key={op.id}><td className="primary-cell">{op.pallet_number}</td><td>{titleCase(op.operation_type)}</td><td>{op.source_location_code || '—'} <span style={{color:'#557688'}}>→</span> {op.destination_location_code || '—'}</td><td>{formatDateTime(op.created_at)}</td><td><StatusBadge status={op.status} /></td></tr>)}</tbody></table></div>}
  </Card>
}
export function OccupancyChart({ snapshots, large = false }: { snapshots: OccupancySnapshot[]; large?: boolean }) {
  if (!snapshots.length) return <EmptyState compact title="No occupancy history" description="Snapshots will appear when the backend has history." icon={<ChartNoAxesCombined size={20} />} />
  const sorted = [...snapshots].sort((a,b) => a.snapshot_date.localeCompare(b.snapshot_date)).slice(-7)
  const capacity = Math.max(...sorted.map((s) => s.total_capacity), 1)
  const left = 30, right = 325, top = 10, bottom = 104
  const points = sorted.map((s,i) => ({ x: sorted.length === 1 ? (left + right)/2 : left + i * (right-left)/(sorted.length-1), y: bottom - Math.max(0,Math.min(capacity,s.occupied_count)) / capacity * (bottom-top), snapshot:s }))
  const line = points.map((p,i) => `${i ? 'L':'M'} ${p.x} ${p.y}`).join(' ')
  const area = `${line} L ${points[points.length-1].x} ${bottom} L ${points[0].x} ${bottom} Z`
  return <div className="chart-wrap" style={large ? {padding:0} : undefined}><div className="history-value">{sorted[sorted.length-1].occupied_count}<span style={{fontSize:11,color:'#7892a2',fontWeight:500,letterSpacing:0}}> / {sorted[sorted.length-1].total_capacity} locations</span></div><div className="history-sub">Occupied locations · latest data point</div><svg className="chart-svg" viewBox="0 0 340 135" role="img" aria-label="Occupancy history for the latest seven days"><defs><linearGradient id={large?'chart-fill-large':'chart-fill'} x1="0" y1="0" x2="0" y2="1"><stop stopColor="#2DD7DC" stopOpacity=".22"/><stop offset="1" stopColor="#2DD7DC" stopOpacity="0"/></linearGradient></defs>{[0, .5, 1].map((v) => <g key={v}><line x1={left} x2={right} y1={bottom - v*(bottom-top)} y2={bottom - v*(bottom-top)} stroke="#263d4d" strokeDasharray="3 4"/><text x="2" y={bottom - v*(bottom-top)+3} fill="#6b8696" fontSize="8">{Math.round(v*capacity)}</text></g>)}<path d={area} fill={`url(#${large?'chart-fill-large':'chart-fill'})`}/><path d={line} fill="none" stroke="#44D8DE" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round"/>{points.map((p) => <g key={p.snapshot.snapshot_date}><circle cx={p.x} cy={p.y} r="2.7" fill="#73E6E7" stroke="#123140" strokeWidth="1"/><title>{p.snapshot.snapshot_date}: {p.snapshot.occupied_count} occupied</title><text x={p.x} y="124" textAnchor="middle" fill="#6b8696" fontSize="7.5">{formatDate(`${p.snapshot.snapshot_date}T00:00:00`, {month:'short',day:'numeric'})}</text></g>)}</svg><div className="chart-legend"><span /> Occupied locations</div></div>
}
export function OverviewPlaceholder() { return <div className="state-block"><Layers3 size={21}/><strong>Loading warehouse overview</strong><span>Retrieving the latest location data…</span></div> }
