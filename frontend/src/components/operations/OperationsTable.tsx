import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { ArrowRight, ArrowUpRight, Clock3, Play, Search } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Badge, Card, DetailRow, EmptyState, ErrorState, LoadingState, SectionHeading, StatusBadge } from '@/components/ui/common'
import { Dialog } from '@/components/ui/dialog'
import { Pagination } from '@/components/shared/Pagination'
import { api } from '@/services/api'
import { useTransferStore } from '@/store/transfer-ui-store'
import { formatDateTime, shortId, titleCase, useDebounced } from '@/utils/format'

function OperationDrawer({ id, onClose }: { id: string | null; onClose: () => void }) {
  const navigate = useNavigate(); const startTransfer = useTransferStore((s) => s.startTransfer); const active = useTransferStore((s) => s.active)
  const query = useQuery({ queryKey:['operation', id], queryFn:() => api.operation(id!), enabled:!!id, retry:1 })
  const op = query.data
  const pallet = useQuery({ queryKey:['pallet-number', op?.pallet_number], queryFn:() => api.palletByNumber(op!.pallet_number), enabled:!!op?.pallet_number, retry:1 })
  function replay() {
    if (!op?.source_location_code || !op.destination_location_code || active) return
    startTransfer({ type:op.operation_type, palletNumber:op.pallet_number, source:op.source_location_code, destination:op.destination_location_code, operationId:op.id, performedBy:op.performed_by_username, timestamp:op.created_at, backendStatus:op.status, replay:true })
    onClose(); navigate('/live')
  }
  return <Dialog drawer open={!!id} onOpenChange={(open) => { if (!open) onClose() }} title="Operation details" description="An immutable record of a warehouse movement.">
    {query.isLoading ? <LoadingState /> : query.isError || !op ? <ErrorState error={query.error} onRetry={() => query.refetch()} /> : <><div className="drawer-hero"><div className="drawer-hero-icon"><Clock3 size={20}/></div><div><strong>{titleCase(op.operation_type)} operation</strong><small>Reference {op.id}</small></div></div><div className="drawer-section-title">OPERATION RECORD</div><DetailRow label="Backend status"><StatusBadge status={op.status} /></DetailRow><DetailRow label="Pallet ID">{op.pallet_number}</DetailRow><DetailRow label="Source">{op.source_location_code || '—'}</DetailRow><DetailRow label="Destination">{op.destination_location_code || '—'}</DetailRow><DetailRow label="Performed by">{op.performed_by_username || '—'}</DetailRow><DetailRow label="Recorded at">{formatDateTime(op.created_at)}</DetailRow><DetailRow label="Notes">{op.notes || '—'}</DetailRow>
      {pallet.data && <><div className="drawer-section-title">CURRENT PALLET RECORD</div><DetailRow label="Product">{pallet.data.product_name}</DetailRow><DetailRow label="Barcode">{pallet.data.barcode}</DetailRow><DetailRow label="Current status"><StatusBadge status={pallet.data.status}/></DetailRow><DetailRow label="Current location">{pallet.data.location_code || 'Not in storage'}</DetailRow></>}
      {op.status === 'COMPLETED' && op.source_location_code && op.destination_location_code && <><Button variant="outline" style={{width:'100%',marginTop:22}} onClick={replay} disabled={!!active}><Play size={14}/> Replay visual route</Button><p className="dialog-footnote">Replay is a client-side illustration of this past record; it does not start a new operation or reflect physical telemetry.{active ? ' Wait for the current visualization to finish.' : ''}</p></>}
    </>}
  </Dialog>
}
export function OperationsTable({ embedded = false }: { embedded?: boolean }) {
  const [search,setSearch] = useState(''); const [type,setType] = useState(''); const [status,setStatus] = useState(''); const [from,setFrom] = useState(''); const [to,setTo] = useState(''); const [page,setPage] = useState(1); const [selected,setSelected] = useState<string | null>(null)
  const debounced = useDebounced(search)
  const params = { search:debounced, operation_type:type, page, page_size:20 }
  const query = useQuery({ queryKey:['operations', params], queryFn:() => api.operations(params), retry:1 })
  const records = useMemo(() => (query.data?.data || []).filter((op) => (!status || op.status === status) && (!from || op.created_at.slice(0,10) >= from) && (!to || op.created_at.slice(0,10) <= to)), [query.data, status, from, to])
  const localFilters = !!(status || from || to)
  const clear = () => { setSearch('');setType('');setStatus('');setFrom('');setTo('');setPage(1) }
  return <><Card>{embedded && <div className="card-heading"><SectionHeading title="Recent operation history" description="Backend records, newest first" action={<Badge tone="neutral">{query.data?.count ?? '—'} records</Badge>} /></div>}
    <div className="filter-bar"><div className="toolbar-left"><div className="search-box"><Search size={14}/><input className="input" value={search} onChange={(e) => {setSearch(e.target.value);setPage(1)}} placeholder="Search pallet or notes" aria-label="Search operations" /></div><select className="select" value={type} onChange={(e) => {setType(e.target.value);setPage(1)}} aria-label="Filter by operation type"><option value="">All types</option><option value="LOAD">Load</option><option value="UNLOAD">Unload</option></select><select className="select" value={status} onChange={(e) => setStatus(e.target.value)} aria-label="Filter current page by status"><option value="">All statuses</option><option value="COMPLETED">Completed</option><option value="FAILED">Failed</option></select><input type="date" className="input date-filter" value={from} onChange={(e) => setFrom(e.target.value)} aria-label="From date, current page, UTC" title="From date (UTC)" /><input type="date" className="input date-filter" value={to} onChange={(e) => setTo(e.target.value)} aria-label="To date, current page, UTC" title="To date (UTC)" /></div>{(search || type || localFilters) && <Button variant="ghost" size="sm" onClick={clear}>Clear filters</Button>}</div>
    <div className="filter-note">Search and type filter use the server. Status and UTC date filters apply to the current page only; the API does not support them.</div>
    {query.isLoading ? <LoadingState label="Loading operations…" /> : query.isError ? <ErrorState error={query.error} onRetry={() => query.refetch()} /> : !records.length ? <EmptyState title={localFilters && query.data?.data.length ? 'No matching operations on this page' : 'No operations found'} description={localFilters ? 'Status and date filters apply only to this page. Try another page or clear the filters.' : 'Recorded loads and unloads will appear here.'} action={(search || type || localFilters) ? <Button variant="outline" size="sm" onClick={clear}>Clear filters</Button> : undefined} /> : <div className="table-wrap"><table className="data-table"><thead><tr><th>Operation ID</th><th>Pallet ID</th><th>Type</th><th>Route</th><th>Performed by</th><th>Date & time</th><th>Status</th><th /></tr></thead><tbody>{records.map((op) => <tr key={op.id}><td><button className="table-action mono" title={op.id} onClick={() => setSelected(op.id)}>#{shortId(op.id)}</button></td><td className="primary-cell">{op.pallet_number}</td><td><Badge tone={op.operation_type === 'LOAD' ? 'blue' : 'amber'}>{titleCase(op.operation_type)}</Badge></td><td>{op.source_location_code || '—'} <ArrowRight size={12} style={{display:'inline',verticalAlign:'-2px',margin:'0 3px',color:'#638697'}} /> {op.destination_location_code || '—'}</td><td>{op.performed_by_username || '—'}</td><td>{formatDateTime(op.created_at)}</td><td><StatusBadge status={op.status}/></td><td><button className="icon-button" aria-label={`View operation ${op.id}`} onClick={() => setSelected(op.id)}><ArrowUpRight size={15}/></button></td></tr>)}</tbody></table></div>}
    {query.data && <Pagination page={page} pageSize={20} count={query.data.count} hasPrevious={!!query.data.previous} hasNext={!!query.data.next} onPage={setPage} />}
  </Card><OperationDrawer id={selected} onClose={() => setSelected(null)} /></>
}
