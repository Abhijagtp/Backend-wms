import { lazy, useEffect } from 'react'
import { BrowserRouter, Navigate, Outlet, Route, Routes } from 'react-router-dom'
import { QueryClient, QueryClientProvider, useQuery } from '@tanstack/react-query'
import { Toaster } from 'sonner'
import { AppShell, Forbidden, NotFound } from '@/components/layout/AppShell'
import { LoginPage } from '@/features/auth/LoginPage'
const DashboardPage = lazy(() => import('@/features/dashboard/DashboardPage').then((m) => ({ default: m.DashboardPage })))
const WarehousePage = lazy(() => import('@/features/warehouse/WarehousePage').then((m) => ({ default: m.WarehousePage })))
const InventoryPage = lazy(() => import('@/features/inventory/InventoryPage').then((m) => ({ default: m.InventoryPage })))
const OperationsPage = lazy(() => import('@/features/operations/OperationsPage').then((m) => ({ default: m.OperationsPage })))
const LivePage = lazy(() => import('@/features/live/LivePage').then((m) => ({ default: m.LivePage })))
const AnalyticsPage = lazy(() => import('@/features/analytics/AnalyticsPage').then((m) => ({ default: m.AnalyticsPage })))
const UsersPage = lazy(() => import('@/features/users/UsersPage').then((m) => ({ default: m.UsersPage })))
const SettingsPage = lazy(() => import('@/features/settings/SettingsPage').then((m) => ({ default: m.SettingsPage })))
import { useAuthStore, canManageUsers, canViewAnalytics } from '@/store/auth-store'
import { useTransferStore } from '@/store/transfer-ui-store'
import { api } from '@/services/api'

const queryClient = new QueryClient({ defaultOptions: { queries: { refetchOnWindowFocus: true, retry: 1 } } })
function Authenticated() {
  const session = useAuthStore((s) => s.session)
  const setUser = useAuthStore((s) => s.setUser)
  const me = useQuery({ queryKey: ['me', session?.user.id], queryFn: api.me, enabled: !!session, staleTime: 60_000, retry: 1 })
  useEffect(() => { if (me.data) setUser(me.data) }, [me.data, setUser])
  return session ? <Outlet /> : <Navigate to="/login" replace />
}
function RoleGuard({ permission }: { permission: 'analytics' | 'users' }) {
  const role = useAuthStore((s) => s.session?.user.role)
  return (permission === 'analytics' ? canViewAnalytics(role) : canManageUsers(role)) ? <Outlet /> : <Forbidden />
}
export function App() {
  useEffect(() => {
    let accountId = useAuthStore.getState().session?.user.id
    return useAuthStore.subscribe((state) => {
      const nextId = state.session?.user.id
      if (nextId !== accountId) {
        accountId = nextId
        queryClient.clear()
        useTransferStore.getState().clearTransfer()
        useTransferStore.getState().selectLocation(null)
      }
    })
  }, [])
  return <QueryClientProvider client={queryClient}><BrowserRouter><Routes>
    <Route path="/login" element={<LoginPage />} />
    <Route element={<Authenticated />}><Route element={<AppShell />}>
      <Route index element={<DashboardPage />} /><Route path="warehouse" element={<WarehousePage />} /><Route path="inventory" element={<InventoryPage />} /><Route path="operations" element={<OperationsPage />} /><Route path="live" element={<LivePage />} />
      <Route element={<RoleGuard permission="analytics" />}><Route path="analytics" element={<AnalyticsPage />} /></Route>
      <Route element={<RoleGuard permission="users" />}><Route path="users" element={<UsersPage />} /></Route>
      <Route path="settings" element={<SettingsPage />} /><Route path="*" element={<NotFound />} />
    </Route></Route>
  </Routes></BrowserRouter><Toaster theme="dark" position="bottom-right" richColors closeButton /></QueryClientProvider>
}
