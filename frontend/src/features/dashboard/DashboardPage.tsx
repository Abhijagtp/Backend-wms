import { useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import { ArrowUpRight, CalendarDays, RefreshCw } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, ErrorState, PageHeading, SectionHeading, Skeleton, TextLink } from '@/components/ui/common'
import { KpiGrid, OccupancyChart, RecentActivity, RecentOperationsCard, ShuttleCard, VisualTransferCard } from '@/components/shared/OperationalCards'
import { WarehouseMap } from '@/components/warehouse/WarehouseMap'
import { useOccupancyHistory, useWarehouse } from '@/services/queries'
import { canViewAnalytics, useAuthStore } from '@/store/auth-store'
import { useTransferStore } from '@/store/transfer-ui-store'
import { formatDate, formatTime, greeting } from '@/utils/format'

export function DashboardPage() {
  const navigate = useNavigate()
  const user = useAuthStore((s) => s.session!.user)
  const selectLocation = useTransferStore((s) => s.selectLocation)
  const selected = useTransferStore((s) => s.selectedLocation)
  const warehouse = useWarehouse()
  const history = useOccupancyHistory(canViewAnalytics(user.role))
  const onSelect = useCallback((code: string) => { selectLocation(code); navigate('/warehouse') }, [selectLocation, navigate])
  return <><PageHeading eyebrow="WAREHOUSE OVERVIEW" title={`${greeting()}, ${user.first_name || user.username}`} description="Here's what's happening inside your warehouse." action={<><div className="date-chip"><CalendarDays size={14} />{formatDate(Date.now(), { weekday:'short', month:'short', day:'numeric', year:'numeric' })}</div><Button variant="outline" onClick={() => warehouse.refetch()} disabled={warehouse.isFetching}><RefreshCw size={14} /> Refresh</Button></>} />
    {!warehouse.data ? warehouse.isLoading ? <><div className="kpi-grid">{[0,1,2,3,4].map((i) => <Skeleton key={i} className="kpi-card" />)}</div><Skeleton className="dashboard-skeleton" /></> : <Card><ErrorState error={warehouse.error} title="Unable to retrieve warehouse data" onRetry={() => warehouse.refetch()} /></Card> : <>
      {warehouse.isError && <div className="inline-warning">Connection issue. Showing data last refreshed at {formatTime(warehouse.dataUpdatedAt)}.</div>}
      <KpiGrid map={warehouse.data} />
      <div className="dashboard-grid"><Card className="map-card"><div className="card-heading"><SectionHeading eyebrow="STORAGE AT A GLANCE" title="Warehouse map" description="Select a location to inspect its details" action={<div className="map-title-actions"><span className="map-caption-row"><span>5 × 5 grid</span><span>{warehouse.data.occupied} occupied</span></span><Button variant="outline" size="sm" onClick={() => navigate('/warehouse')}>Open map <ArrowUpRight size={13} /></Button></div>} /></div><WarehouseMap data={warehouse.data} selected={selected} onSelect={onSelect} /><div className="capacity-strip"><span>Storage occupancy</span><div className="inline-progress"><span style={{ width:`${warehouse.data.storage_capacity ? warehouse.data.occupied / warehouse.data.storage_capacity * 100 : 0}%` }} /></div><strong>{warehouse.data.storage_capacity ? Math.round(warehouse.data.occupied / warehouse.data.storage_capacity * 1000) / 10 : 0}%</strong><span>{warehouse.data.free} available</span></div></Card>
        <div className="dashboard-side"><ShuttleCard /><VisualTransferCard /><RecentActivity /></div>
      </div>
      <div className="dashboard-bottom"><RecentOperationsCard /><Card><div className="card-heading"><SectionHeading title={canViewAnalytics(user.role) ? 'Occupancy history' : 'Storage breakdown'} description={canViewAnalytics(user.role) ? 'Last 7 days · recorded snapshots' : 'Current warehouse state'} action={canViewAnalytics(user.role) ? <TextLink onClick={() => navigate('/analytics')}>Details</TextLink> : undefined} /></div>{canViewAnalytics(user.role) ? history.isLoading ? <div className="state-block state-compact">Loading history…</div> : history.isError ? <ErrorState compact error={history.error} onRetry={() => history.refetch()} /> : <OccupancyChart snapshots={history.data || []} /> : <div className="storage-breakdown"><div><span>Occupied</span><strong>{warehouse.data.occupied}</strong></div><div className="battery-track"><span style={{ width:`${warehouse.data.storage_capacity ? warehouse.data.occupied/warehouse.data.storage_capacity*100 : 0}%` }} /></div><div><span>Available</span><strong>{warehouse.data.free}</strong></div><p>A1 is a transfer point and is excluded from storage capacity.</p></div>}</Card></div>
    </>}
  </>
}
