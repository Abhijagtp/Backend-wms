import { memo, useCallback, useMemo, useState } from 'react'
import { Maximize2 } from 'lucide-react'
import { motion, useAnimationFrame, useMotionValue, useReducedMotion } from 'motion/react'
import type { MapLocation, WarehouseMapData } from '@/types/api'
import { transferPhase, transferProgress, type VisualTransfer, useTransferStore } from '@/store/transfer-ui-store'
import { useVisualProgress } from '@/utils/format'
import { EmptyState } from '@/components/ui/common'
import { Dialog } from '@/components/ui/dialog'

const START_X = 93, START_Y = 73, CELL_W = 106, CELL_H = 49, PITCH_X = 126, PITCH_Y = 64
const COLS = ['A', 'B', 'C', 'D', 'E']
export function locationCoordinates(code: string) {
  const col = COLS.indexOf(code[0]?.toUpperCase())
  const row = Number(code.slice(1)) - 1
  if (col < 0 || row < 0 || row > 4 || !Number.isInteger(row)) return null
  const x = START_X + col * PITCH_X, y = START_Y + row * PITCH_Y
  return { x, y, cx: x + CELL_W / 2, cy: y + CELL_H / 2 }
}

export function PalletGraphic({ x, y, scale = 1 }: { x: number; y: number; scale?: number }) {
  return <g transform={`translate(${x} ${y}) scale(${scale})`} aria-hidden="true">
    <rect x="-15" y="-12" width="30" height="24" rx="2.5" fill="#204D69" stroke="#66A7C8" strokeWidth="1.1" />
    <rect x="-11" y="-8.5" width="22" height="17" rx="1" fill="#35789A" stroke="#7CB7CD" strokeWidth=".7" />
    <path d="M-4-8.5v17M4-8.5v17M-11-2.8h22M-11 3h22" stroke="#A0D6DF" strokeOpacity=".75" strokeWidth=".8" />
    <path d="M-14 11h28M-11 14h22" stroke="#79A6B8" strokeWidth="1.3" strokeLinecap="round" />
  </g>
}
export function TransferPoint({ x, y }: { x: number; y: number }) {
  return <g transform={`translate(${x} ${y})`} aria-hidden="true"><rect x="-15" y="-12" width="30" height="24" rx="3" fill="#604822" stroke="#C59040" strokeWidth="1" /><path d="M-9-3h18M-9 3h18M-5-7l-4 4 4 4M5-1l4 4-4 4" stroke="#F0BD69" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" /></g>
}
interface CellProps { location: MapLocation; selected: boolean; dimmed: boolean; onSelect: (code: string) => void }
export const WarehouseCell = memo(function WarehouseCell({ location, selected, dimmed, onSelect }: CellProps) {
  const point = locationCoordinates(location.code)
  if (!point) return null
  const occupied = location.status === 'OCCUPIED'
  const transfer = location.type === 'TRANSFER'
  const status = transfer ? 'Transfer point' : occupied ? 'Occupied' : 'Available'
  const fill = transfer ? '#392D20' : occupied ? '#15384E' : '#172A38'
  const stroke = selected ? '#58E5E9' : transfer ? '#9A723D' : occupied ? '#367496' : '#304B5B'
  return <g className={`warehouse-cell${dimmed ? ' is-dim' : ''}`} role="button" tabIndex={0} aria-label={`${location.code}, ${status}${location.pallet ? `, pallet ${location.pallet.pallet_number}` : ''}`} aria-pressed={selected} onClick={() => onSelect(location.code)} onKeyDown={(event) => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); onSelect(location.code) } }}>
    <title>{location.code} · {status}{location.pallet ? ` · ${location.pallet.pallet_number}` : ''}</title>
    <rect className="cell-base" x={point.x} y={point.y} width={CELL_W} height={CELL_H} rx="4" fill={fill} stroke={stroke} strokeWidth={selected ? 2 : 1} />
    <rect className="cell-focus" x={point.x + 3} y={point.y + 3} width={CELL_W - 6} height={CELL_H - 6} rx="2" fill="none" stroke={selected ? '#4BDCE2' : 'transparent'} strokeOpacity=".6" />
    <path d={`M${point.x + 1} ${point.y + 6}v-2a3 3 0 0 1 3-3h5`} stroke={selected ? '#9BF3F2' : transfer ? '#D5A75D' : occupied ? '#75BED9' : '#58798C'} strokeWidth="1.1" />
    <text x={point.x + 10} y={point.y + 17} fill={selected ? '#A3F2F1' : transfer ? '#EDC780' : occupied ? '#BDDFE9' : '#A0B8C5'} fontSize="10" fontWeight="700">{location.code}</text>
    <text x={point.x + 10} y={point.y + 33} fill={transfer ? '#B99461' : occupied ? '#7EB1C4' : '#617F90'} fontSize="6.8" fontWeight="600" letterSpacing=".55">{transfer ? 'TRANSFER' : occupied ? 'OCCUPIED' : 'AVAILABLE'}</text>
    {transfer ? <TransferPoint x={point.x + 81} y={point.y + 24} /> : occupied ? <PalletGraphic x={point.x + 81} y={point.y + 24} scale={0.8} /> : <g transform={`translate(${point.x + 81} ${point.y + 24})`}><rect x="-12" y="-10" width="24" height="20" rx="2" fill="none" stroke="#426172" strokeWidth="1" strokeDasharray="2 2" /><path d="M-3 0h6M0-3v6" stroke="#5B7D8C" strokeWidth="1" /></g>}
  </g>
})

export const WarehouseGrid = memo(function WarehouseGrid({ locations, selected, onSelect, filter, search, storageCapacity }: { locations: MapLocation[]; selected: string | null; onSelect: (code: string) => void; filter: string; search: string; storageCapacity: number }) {
  const sorted = useMemo(() => [...locations].sort((a,b) => a.code.localeCompare(b.code)), [locations])
  return <g>
    <rect x="61" y="54" width="674" height="346" rx="5" fill="#0B1723" stroke="#213A49" />
    {[0,1,2,3,4].map((i) => <g key={i}><text x={START_X + i * PITCH_X + CELL_W / 2} y="67" fill="#68899A" fontSize="8.5" textAnchor="middle" fontWeight="700" letterSpacing="1">{COLS[i]}</text><text x="77" y={START_Y + i * PITCH_Y + CELL_H / 2 + 3} fill="#567587" fontSize="8" textAnchor="middle" fontWeight="600">{String(i + 1).padStart(2, '0')}</text><path d={`M88 ${START_Y + i * PITCH_Y + CELL_H + 8}H704`} stroke="#203B49" strokeWidth="1" strokeDasharray="3 5" /></g>)}
    {sorted.map((loc) => <WarehouseCell key={loc.code} location={loc} selected={loc.code === selected} dimmed={!!((filter === 'FREE' && loc.status !== 'FREE') || (filter === 'OCCUPIED' && loc.status !== 'OCCUPIED') || (search && !loc.code.toLowerCase().includes(search.toLowerCase())))} onSelect={onSelect} />)}
    <text x="94" y="393" fill="#506F7F" fontSize="7.5" letterSpacing="1">TRANSFER / A1</text><text x="700" y="393" fill="#506F7F" fontSize="7.5" textAnchor="end" letterSpacing="1">STORAGE LOCATIONS / {storageCapacity}</text>
  </g>
})

export function ShuttleGraphic({ attached }: { attached: boolean }) {
  return <g aria-hidden="true" filter="url(#shuttle-glow)"><ellipse cx="0" cy="3" rx="21" ry="16" fill="#020B13" opacity=".6"/><rect x="-19" y="-14" width="38" height="28" rx="5" fill="#142D3A" stroke="#72DFE4" strokeWidth="1.5"/><rect x="-15" y="-10" width="30" height="20" rx="2" fill="#294C59" stroke="#A2EBEA" strokeWidth=".7"/><path d="M-14-15h8M6-15h8M-14 15h8M6 15h8" stroke="#91AEB5" strokeWidth="3" strokeLinecap="round"/><path d="M-13-10v20" stroke="#36E1E7" strokeWidth="2"/><circle cx="13" cy="0" r="2" fill="#6DEBF0" />{attached && <PalletGraphic x={0} y={0} scale={0.63} />}</g>
}
export function LocationMarker({ code, tone }: { code: string; tone: 'source' | 'destination' }) {
  const point = locationCoordinates(code)
  const reduced = useReducedMotion()
  if (!point) return null
  return <motion.rect x={point.x - 3} y={point.y - 3} width={CELL_W + 6} height={CELL_H + 6} rx="6" fill="none" stroke={tone === 'source' ? '#F7BD62' : '#52EDF0'} strokeWidth="1.5" strokeDasharray="4 3" initial={{ opacity: reduced ? 1 : .4 }} animate={reduced ? { opacity: 1 } : { opacity: [0.4, 1, 0.4] }} transition={reduced ? { duration: 0 } : { duration: 1.4, repeat: Infinity }} pointerEvents="none" />
}
function pointAlong(start: { cx: number; cy: number }, end: { cx: number; cy: number }, progress: number) {
  const dx = end.cx - start.cx, dy = end.cy - start.cy
  const horizontal = Math.abs(dx), vertical = Math.abs(dy), total = horizontal + vertical
  if (!total) return { x: start.cx, y: start.cy }
  const distance = Math.max(0, Math.min(1, progress)) * total
  if (distance <= horizontal) return { x: start.cx + Math.sign(dx) * distance, y: start.cy }
  return { x: end.cx, y: start.cy + Math.sign(dy) * (distance - horizontal) }
}
export function ShuttleRoute({ start, end, pathProgress }: { start: { cx: number; cy: number }; end: { cx: number; cy: number }; pathProgress: ReturnType<typeof useMotionValue<number>> }) {
  const d = `M ${start.cx} ${start.cy} H ${end.cx} V ${end.cy}`
  return <g pointerEvents="none"><path d={d} stroke="#23D8E5" strokeOpacity=".10" strokeWidth="8" fill="none" strokeLinejoin="round"/><motion.path d={d} fill="none" stroke="#52E6EC" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" style={{ pathLength: pathProgress }} /></g>
}
export function TransferAnimation({ transfer }: { transfer: VisualTransfer }) {
  const reduced = useReducedMotion()
  const progress = useVisualProgress(transfer)
  const start = locationCoordinates('A1')!
  const target = locationCoordinates(transfer.type === 'LOAD' ? transfer.destination : transfer.source)
  const x = useMotionValue(start.cx), y = useMotionValue(start.cy), pathProgress = useMotionValue(0)
  useAnimationFrame(() => {
    if (!target) return
    const p = transferProgress(transfer)
    let travel = 0
    if (transfer.type === 'LOAD') travel = Math.max(0, Math.min(1, (p - .25) / .52))
    else if (p < .32) travel = Math.max(0, Math.min(1, (p - .08) / .24))
    else travel = 1 - Math.max(0, Math.min(1, (p - .32) / .48))
    if (reduced) travel = transfer.type === 'LOAD' ? 1 : 0
    const point = pointAlong(start, target, travel)
    x.set(point.x); y.set(point.y); pathProgress.set(reduced ? 1 : Math.max(.01, transfer.type === 'UNLOAD' ? Math.min(1, p / .32) : travel))
  })
  if (!target) return null
  const attached = transfer.type === 'LOAD' ? progress >= .17 && progress < .82 : progress >= .32 && progress < .84
  // Ghost pallets belong only to the illustration; the cells continue to show the confirmed API state.
  const ghost = transfer.type === 'LOAD' && progress < .17 ? start : transfer.type === 'UNLOAD' && progress < .32 ? target : transfer.type === 'UNLOAD' && progress >= .84 && progress < .96 ? start : null
  return <g pointerEvents="none"><defs><filter id="shuttle-glow" x="-100%" y="-100%" width="300%" height="300%"><feGaussianBlur in="SourceAlpha" stdDeviation="3" result="blur"/><feFlood floodColor="#42DCE4" floodOpacity=".42"/><feComposite in2="blur" operator="in"/><feMerge><feMergeNode/><feMergeNode in="SourceGraphic"/></feMerge></filter></defs><LocationMarker code={transfer.source} tone="source"/><LocationMarker code={transfer.destination} tone="destination"/><ShuttleRoute start={start} end={target} pathProgress={pathProgress}/>{ghost && <g opacity=".8"><PalletGraphic x={ghost.x + 81} y={ghost.y + 24} scale={0.8} /></g>}<motion.g style={{ x, y }}><ShuttleGraphic attached={attached} /></motion.g></g>
}

export function WarehouseMap({ data, selected = null, onSelect, filter = 'ALL', search = '' }: { data: WarehouseMapData; selected?: string | null; onSelect: (code: string) => void; filter?: string; search?: string }) {
  const active = useTransferStore((s) => s.active)
  const progress = useVisualProgress(active)
  const [expanded, setExpanded] = useState(false)
  const select = useCallback((code: string) => { onSelect(code); setExpanded(false) }, [onSelect])
  if (!data.locations.length) return <EmptyState title="No warehouse locations configured" description="The API returned no locations. Seed or configure the warehouse to view its map." />
  const mapContent = <><div className="warehouse-canvas"><div className="map-meta"><span className="map-meta-dot" /> FLOOR PLAN <span style={{ color:'#3c5b6b' }}>/</span> SCHEMATIC VIEW</div><div className="map-meta-right">5 COLUMNS × 5 ROWS</div>
    <svg className="warehouse-svg" viewBox="0 0 800 415" role="group" aria-label={`Interactive warehouse map with ${data.total_locations} positions; A1 is the transfer point`}>
      <WarehouseGrid locations={data.locations} selected={selected} onSelect={select} filter={filter} search={search} storageCapacity={data.storage_capacity} />
      {active && <TransferAnimation transfer={active} />}
    </svg>
    {active && <div className="map-transfer-label" role="status"><span className="connection-dot" style={{ background:'#50e3e4' }} />{active.replay ? 'VISUAL REPLAY' : 'VISUAL TRANSFER'} · {transferPhase(active, progress)}</div>}
  </div><div className="map-legend"><div className="legend-items"><span className="legend-item"><i className="legend-swatch" />Available</span><span className="legend-item"><i className="legend-swatch occupied" />Occupied</span><span className="legend-item"><i className="legend-swatch selected" />Selected</span><span className="legend-item"><i className="legend-swatch transfer" />Transfer point</span><span className="legend-item"><i className="legend-swatch active" />Visual transfer</span></div><span className="map-mobile-hint">Scroll map horizontally to explore →</span>{!expanded && <button className="map-mobile-expand" onClick={() => setExpanded(true)}><Maximize2 size={12} /> Expand map</button>}<span className="map-footnote">Schematic only · not physical telemetry</span></div></>
  return <>{!expanded && mapContent}<Dialog open={expanded} onOpenChange={setExpanded} title="Warehouse map" description="Select a location or scroll horizontally to explore the schematic." className="map-dialog">{expanded && mapContent}</Dialog></>
}
