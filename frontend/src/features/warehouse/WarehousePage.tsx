import { useCallback, useEffect, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { ArrowDownToLine, ArrowUpFromLine, Box, MapPin, RefreshCw, Search } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Badge, Card, DetailRow, EmptyState, ErrorState, LoadingState, PageHeading, SectionHeading, StatusBadge } from '@/components/ui/common'
import { WarehouseMap } from '@/components/warehouse/WarehouseMap'
import { OperationDialog } from '@/components/operations/OperationDialog'
import { useLocation as useLocationQuery, useWarehouse } from '@/services/queries'
import { canOperate, useAuthStore } from '@/store/auth-store'
import { useTransferStore } from '@/store/transfer-ui-store'
import { formatTime } from '@/utils/format'
import type { OperationType } from '@/types/api'

function LocationPanel({ code }: { code: string | null }) {
  const query = useLocationQuery(code)
  const role = useAuthStore((s) => s.session!.user.role)
  const active = useTransferStore((s) => s.active)
  const [mode, setMode] = useState<OperationType | null>(null)
  useEffect(() => { setMode(null) }, [code])
  return <Card className="location-panel"><div className="location-panel-top"><h2>Location details</h2><MapPin size={15} color="#6d899c" /></div>
    {!code ? <EmptyState title="Select a location" description="Choose any position on the map to inspect its details." icon={<MapPin size={23} />} /> : query.isLoading ? <LoadingState label="Retrieving location…" /> : query.isError || !query.data ? <ErrorState error={query.error} onRetry={() => query.refetch()} title="Location unavailable" /> : <><div className="location-code">{query.data.code}</div><div className="location-type"><span className="connection-dot" style={{background:query.data.type === 'TRANSFER' ? '#f2b45c' : query.data.is_occupied ? '#60aee3' : '#45d6a5'}} />{query.data.type === 'TRANSFER' ? 'Transfer point' : 'Storage location'}</div>
      <div className="location-details"><DetailRow label="Location status">{query.data.type === 'TRANSFER' ? <Badge tone="amber">Transfer point</Badge> : <StatusBadge status={query.data.is_occupied ? 'OCCUPIED' : 'FREE'} />}</DetailRow><DetailRow label="Configuration">{query.data.is_active ? 'Active' : 'Inactive'}</DetailRow><DetailRow label="Grid position">Column {query.data.column_label}, row {query.data.row_number}</DetailRow></div>
      {query.data.type === 'TRANSFER' ? <div className="location-callout amber">A1 is the transfer point. Pallets pass through here and are never permanently stored at this location.</div> : query.data.pallet ? <><div className="drawer-section-title">PALLET IN LOCATION</div><div className="drawer-hero"><div className="drawer-hero-icon"><Box size={19} /></div><div><strong>{query.data.pallet.pallet_number}</strong><small>{query.data.pallet.product_name}</small></div></div><div className="location-details"><DetailRow label="Barcode">{query.data.pallet.barcode}</DetailRow><DetailRow label="Quantity">{query.data.pallet.quantity}</DetailRow></div></> : <div className="location-callout">This storage location is currently available. One pallet can be stored here.</div>}
      {query.data.type !== 'TRANSFER' && canOperate(role) && <div className="location-actions">{query.data.is_occupied ? <Button variant="secondary" onClick={() => setMode('UNLOAD')} disabled={!!active}><ArrowUpFromLine size={15} /> Unload pallet</Button> : <Button variant="primary" onClick={() => setMode('LOAD')} disabled={!query.data.is_active || !!active}><ArrowDownToLine size={15} /> Load pallet</Button>}{active && <span className="field-hint">Wait for the current visualization to finish.</span>}</div>}
      {mode && <OperationDialog location={query.data} mode={mode} open={!!mode} onOpenChange={(open) => { if (!open) setMode(null) }} />}
    </>}
  </Card>
}
export function WarehousePage() {
  const warehouse = useWarehouse(); const route = useLocation()
  const selected = useTransferStore((s) => s.selectedLocation)
  const selectLocation = useTransferStore((s) => s.selectLocation)
  const [filter, setFilter] = useState('ALL'); const [search, setSearch] = useState('')
  useEffect(() => { const code = new URLSearchParams(route.search).get('location'); if (code) selectLocation(code.toUpperCase()) }, [route.search, selectLocation])
  const onSelect = useCallback((code: string) => selectLocation(code), [selectLocation])
  return <><PageHeading eyebrow="WAREHOUSE WORKSPACE" title="Warehouse" description="Explore storage locations and manage pallet movements." action={<Button variant="outline" onClick={() => warehouse.refetch()} disabled={warehouse.isFetching}><RefreshCw size={14} /> Refresh map</Button>} />
    {!warehouse.data ? warehouse.isLoading ? <Card><LoadingState label="Loading warehouse map…" /></Card> : <Card><ErrorState error={warehouse.error} title="Unable to retrieve warehouse data" onRetry={() => warehouse.refetch()} /></Card> : <>
      {warehouse.isError && <div className="inline-warning">Connection issue. Showing data last refreshed at {formatTime(warehouse.dataUpdatedAt)}.</div>}
      <div className="workspace-grid"><Card className="workspace-map"><div className="card-heading"><SectionHeading eyebrow="INTERACTIVE FLOOR PLAN" title="Storage locations" description="25 positions · A1 is the transfer point" action={<Badge tone="cyan">{warehouse.data.occupied} / {warehouse.data.storage_capacity} occupied</Badge>} /></div><div className="workspace-toolbar"><div className="toolbar-left"><div className="search-box"><Search size={14} /><input className="input" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search location (e.g. C3)" aria-label="Search locations" /></div><select className="select" value={filter} onChange={(e) => setFilter(e.target.value)} aria-label="Filter locations"><option value="ALL">All locations</option><option value="FREE">Available</option><option value="OCCUPIED">Occupied</option></select></div><span className="map-footnote">{filter !== 'ALL' || search.trim() ? 'Non-matching locations are dimmed' : 'Select a cell to inspect'}</span></div><WarehouseMap data={warehouse.data} selected={selected} onSelect={onSelect} filter={filter} search={search.trim()} /><div className="capacity-strip"><span>Storage occupancy</span><div className="inline-progress"><span style={{width:`${warehouse.data.storage_capacity ? warehouse.data.occupied / warehouse.data.storage_capacity * 100 : 0}%`}} /></div><strong>{warehouse.data.storage_capacity ? Math.round(warehouse.data.occupied / warehouse.data.storage_capacity * 1000)/10 : 0}%</strong><span>{warehouse.data.free} available</span></div></Card><LocationPanel code={selected} /></div>
    </>}
  </>
}
