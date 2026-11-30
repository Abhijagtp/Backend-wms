import { useQuery } from '@tanstack/react-query'
import { api } from './api'

const live = { refetchInterval: 5000, refetchIntervalInBackground: false, staleTime: 3000, retry: 1 } as const
export const useWarehouse = () => useQuery({ queryKey: ['warehouse'], queryFn: api.warehouse, ...live })
export const useLocation = (code: string | null) => useQuery({ queryKey: ['location', code], queryFn: () => api.location(code!), enabled: !!code, ...live })
export const useShuttle = () => useQuery({ queryKey: ['shuttle'], queryFn: api.shuttle, ...live })
export const useRecentOperations = () => useQuery({ queryKey: ['operations', 'recent'], queryFn: () => api.operations({ page_size: 5 }), staleTime: 5000, retry: 1 })
export const useOccupancyHistory = (enabled = true) => useQuery({ queryKey: ['analytics', 'history'], queryFn: api.occupancyHistory, enabled, staleTime: 60_000, retry: 1 })
export const useAnalyticsOverview = (enabled = true) => useQuery({ queryKey: ['analytics', 'overview'], queryFn: api.overview, enabled, staleTime: 10_000, retry: 1 })
export const useInventorySummary = (enabled = true) => useQuery({ queryKey: ['analytics', 'inventory'], queryFn: api.inventorySummary, enabled, staleTime: 10_000, retry: 1 })
