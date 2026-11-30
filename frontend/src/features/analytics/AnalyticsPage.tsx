import { Box, Boxes, CircleGauge, Layers3, PackageCheck, PackageMinus } from 'lucide-react'
import { Card, EmptyState, ErrorState, LoadingState, PageHeading, SectionHeading } from '@/components/ui/common'
import { OccupancyChart } from '@/components/shared/OperationalCards'
import { useAnalyticsOverview, useInventorySummary, useOccupancyHistory } from '@/services/queries'

export function AnalyticsPage() {
  const overview = useAnalyticsOverview(); const history = useOccupancyHistory(); const inventory = useInventorySummary()
  const stats = overview.data ? [
    {label:'Storage capacity',value:overview.data.total_capacity,caption:'A1 transfer point excluded',icon:Layers3,color:'cyan'},
    {label:'Occupied locations',value:overview.data.occupied,caption:'Current storage locations',icon:PackageCheck,color:'blue'},
    {label:'Available locations',value:overview.data.free,caption:'Current free locations',icon:Box,color:'green'},
    {label:'Occupancy rate',value:`${overview.data.occupancy_percentage}%`,caption:'Of storage capacity',icon:CircleGauge,color:'purple'},
    {label:'Active inventory',value:overview.data.total_active_pallets,caption:`${overview.data.total_quantity} total units`,icon:Boxes,color:'amber'},
  ] : []
  return <><PageHeading eyebrow="WAREHOUSE INTELLIGENCE" title="Analytics" description="A measured view of capacity and inventory, based on backend aggregates." />
    {overview.isLoading ? <Card><LoadingState label="Loading analytics…" /></Card> : overview.isError ? <Card><ErrorState error={overview.error} onRetry={() => overview.refetch()} /></Card> : <div className="kpi-grid">{stats.map((item) => {const Icon=item.icon;return <Card className="kpi-card" key={item.label}><div className="kpi-top"><span>{item.label}</span><span className={`kpi-icon ${item.color}`}><Icon size={15}/></span></div><div className="kpi-value">{item.value}</div><div className="kpi-caption">{item.caption}</div></Card>})}</div>}
    <div className="analytics-grid"><Card className="analytics-chart"><SectionHeading eyebrow="CAPACITY OVER TIME" title="Occupancy history" description="Last seven days · stored snapshots and current state" />{history.isLoading ? <LoadingState/> : history.isError ? <ErrorState error={history.error} onRetry={() => history.refetch()}/> : <div style={{marginTop:20}}><OccupancyChart snapshots={history.data || []} large /></div>}</Card>
      <Card className="analytics-products"><SectionHeading eyebrow="INVENTORY BREAKDOWN" title="Products in storage" description="Aggregated from active pallet records" />{inventory.isLoading ? <LoadingState/> : inventory.isError ? <ErrorState error={inventory.error} onRetry={() => inventory.refetch()}/> : !inventory.data?.products.length ? <EmptyState title="No active inventory" description="Products will appear when pallets are stored." icon={<PackageMinus size={21}/>} /> : <><div style={{display:'flex',gap:25,margin:'20px 0 8px'}}><div><div className="history-value">{inventory.data.total_pallets_in_storage}</div><div className="history-sub">Pallets in storage</div></div><div><div className="history-value">{inventory.data.total_quantity_in_storage}</div><div className="history-sub">Total units</div></div><div><div className="history-value">{inventory.data.total_pallets_unloaded}</div><div className="history-sub">Unloaded pallets</div></div></div>{inventory.data.products.map((product) => <div className="product-row" key={product.product_name}><span>{product.product_name}</span><small>{product.count} {product.count === 1 ? 'pallet' : 'pallets'} · {product.total_quantity} units</small></div>)}</>}</Card></div>
    <Card className="analytics-note"><strong style={{color:'#bcd3dc'}}>About operation trends</strong><br/>The current API does not expose daily load/unload aggregates. Individual recorded movements are available in Operations; no trend figures are estimated here.</Card>
  </>
}
