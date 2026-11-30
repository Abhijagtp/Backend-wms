export type Role = 'admin' | 'technician' | 'auditor'
export interface User {
  id: number
  username: string
  email: string
  first_name: string
  last_name: string
  role: Role
  is_active: boolean
  date_joined: string
  is_staff?: boolean
  created_at?: string
  updated_at?: string
}
export interface AuthTokens { access: string; refresh: string; user: User }
export interface ApiEnvelope<T> { success: boolean; message?: string; data?: T; errors?: Record<string, unknown> }
export interface ApiPage<T> { success: boolean; count: number; next: string | null; previous: string | null; data: T[] }
export interface PalletBrief { pallet_number: string; product_name: string; quantity: number }
export interface MapLocation {
  code: string
  type: 'TRANSFER' | 'STORAGE'
  status: 'TRANSFER_POINT' | 'OCCUPIED' | 'FREE'
  pallet: PalletBrief | null
}
export interface WarehouseMapData {
  total_locations: number
  storage_capacity: number
  occupied: number
  free: number
  locations: MapLocation[]
}
export interface LocationDetail {
  id: number
  code: string
  row_number: number
  column_label: string
  type: 'TRANSFER' | 'STORAGE'
  is_active: boolean
  is_occupied: boolean
  pallet: Pallet | null
  created_at: string
  updated_at: string
}
export interface Pallet {
  id: string
  pallet_number: string
  barcode: string
  product_name: string
  quantity: number
  location_code: string | null
  status: 'IN_STORAGE' | 'UNLOADED'
  created_by_username: string | null
  loaded_at: string | null
  unloaded_at: string | null
  created_at: string
  updated_at: string
}
export type OperationType = 'LOAD' | 'UNLOAD'
export interface Operation {
  id: string
  operation_type: OperationType
  pallet_number: string
  source_location_code: string | null
  destination_location_code: string | null
  performed_by_username: string | null
  status: 'COMPLETED' | 'FAILED'
  notes: string
  created_at: string
}
export interface LoadPayload { pallet_number: string; barcode: string; product_name: string; quantity: number; destination_location: string }
export interface LoadResult { pallet_number: string; location: string; status: 'IN_STORAGE'; quantity: number }
export interface UnloadResult { pallet_number: string; previous_location: string; status: 'UNLOADED'; location: null }
export interface Shuttle { identifier: string; status: 'IDLE' | 'BUSY' | 'MAINTENANCE' | 'OFFLINE'; battery_percentage: number }
export interface AnalyticsOverview { total_capacity: number; occupied: number; free: number; occupancy_percentage: number; total_active_pallets: number; total_quantity: number; shuttle_status: string }
export interface OccupancySnapshot { snapshot_date: string; occupied_count: number; free_count: number; total_capacity: number }
export interface InventorySummary { total_pallets_in_storage: number; total_pallets_unloaded: number; total_quantity_in_storage: number; products: { product_name: string; count: number; total_quantity: number }[] }
export interface CreateUserPayload { username: string; email: string; first_name: string; last_name: string; role: Role; password: string }
export type UpdateUserPayload = Pick<CreateUserPayload, 'email' | 'first_name' | 'last_name' | 'role'>
