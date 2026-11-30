import { data, queryString, request } from './api-client'
import type { AnalyticsOverview, ApiEnvelope, ApiPage, AuthTokens, CreateUserPayload, InventorySummary, LoadPayload, LoadResult, LocationDetail, OccupancySnapshot, Operation, Pallet, Shuttle, UnloadResult, UpdateUserPayload, User, WarehouseMapData } from '@/types/api'

type Params = Record<string, string | number | undefined | null>
export const api = {
  login: (username: string, password: string) => data<AuthTokens>('/auth/login/', { method: 'POST', body: { username, password }, auth: false }),
  me: () => data<User>('/auth/me/'),
  logout: (refresh: string) => request<ApiEnvelope<never>>('/auth/logout/', { method: 'POST', body: { refresh } }),
  warehouse: () => data<WarehouseMapData>('/warehouse/map/'),
  location: (code: string) => data<LocationDetail>(`/warehouse/locations/${encodeURIComponent(code)}/`),
  pallets: (params: Params = {}) => request<ApiPage<Pallet>>(`/pallets/${queryString(params)}`),
  pallet: (id: string) => data<Pallet>(`/pallets/${encodeURIComponent(id)}/`),
  palletByNumber: (number: string) => data<Pallet>(`/pallets/by-number/${encodeURIComponent(number)}/`),
  operations: (params: Params = {}) => request<ApiPage<Operation>>(`/operations/${queryString(params)}`),
  operation: (id: string) => data<Operation>(`/operations/${encodeURIComponent(id)}/`),
  load: (payload: LoadPayload) => data<LoadResult>('/operations/load/', { method: 'POST', body: payload }),
  unload: (location: string) => data<UnloadResult>('/operations/unload/', { method: 'POST', body: { location } }),
  shuttle: () => data<Shuttle>('/shuttle/status/'),
  overview: () => data<AnalyticsOverview>('/analytics/overview/'),
  occupancyHistory: () => data<OccupancySnapshot[]>('/analytics/occupancy-history/?days=7'),
  inventorySummary: () => data<InventorySummary>('/analytics/inventory-summary/'),
  users: () => data<User[]>('/users/'),
  createUser: (payload: CreateUserPayload) => data<User>('/users/', { method: 'POST', body: payload }),
  updateUser: (id: number, payload: UpdateUserPayload) => data<User>(`/users/${id}/`, { method: 'PATCH', body: payload }),
  setUserActive: (id: number, active: boolean) => data<User>(`/users/${id}/${active ? 'activate' : 'deactivate'}/`, { method: 'POST' }),
  resetPassword: (id: number, new_password: string) => request<ApiEnvelope<never>>(`/users/${id}/reset-password/`, { method: 'POST', body: { new_password } }),
}
