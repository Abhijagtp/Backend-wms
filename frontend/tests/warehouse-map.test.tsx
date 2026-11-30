import { describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import { WarehouseMap, locationCoordinates } from '@/components/warehouse/WarehouseMap'
import type { WarehouseMapData } from '@/types/api'

const locations = ['A','B','C','D','E'].flatMap((column) => [1,2,3,4,5].map((row) => {
  const code = `${column}${row}`
  return {code,type:code==='A1'?'TRANSFER' as const:'STORAGE' as const,status:code==='A1'?'TRANSFER_POINT' as const:code==='C3'?'OCCUPIED' as const:'FREE' as const,pallet:code==='C3'?{pallet_number:'PLT-1',product_name:'Parts',quantity:2}:null}
}))
const map: WarehouseMapData = {total_locations:25,storage_capacity:24,occupied:1,free:23,locations}
describe('warehouse SVG', () => {
  it('calculates grid coordinates and renders all positions with truthful accessible state', () => {
    const select=vi.fn();render(<WarehouseMap data={map} onSelect={select}/>)
    expect(screen.getAllByRole('button',{name:/, (Available|Occupied|Transfer point)/})).toHaveLength(25)
    expect(screen.getByRole('button',{name:'A1, Transfer point'})).toBeInTheDocument()
    expect(screen.getByRole('button',{name:'C3, Occupied, pallet PLT-1'})).toBeInTheDocument()
    expect(locationCoordinates('A1')).toMatchObject({x:93,y:73})
    expect(locationCoordinates('Z9')).toBeNull()
    fireEvent.keyDown(screen.getByRole('button',{name:'B1, Available'}),{key:'Enter'})
    expect(select).toHaveBeenCalledWith('B1')
  })
  it('shows a real empty state when the API has no configured locations', () => {
    render(<WarehouseMap data={{...map,total_locations:0,storage_capacity:0,occupied:0,free:0,locations:[]}} onSelect={vi.fn()}/>)
    expect(screen.getByText('No warehouse locations configured')).toBeInTheDocument()
  })
})
