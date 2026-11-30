import { Suspense, useEffect, useState } from 'react'
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import * as Tooltip from '@radix-ui/react-tooltip'
import * as DropdownMenu from '@radix-ui/react-dropdown-menu'
import { Activity, BarChart3, Bell, Box, ChevronDown, ChevronsLeft, CircleHelp, LayoutDashboard, LogOut, Menu, Package, Settings, ShieldCheck, Users, Warehouse, ArrowLeftRight } from 'lucide-react'
import { useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { LoadingState } from '@/components/ui/common'
import { Brand } from '@/components/shared/Brand'
import { ConnectionStatus } from '@/components/shared/ConnectionStatus'
import { useAuthStore, canManageUsers, canViewAnalytics } from '@/store/auth-store'
import { useTransferStore } from '@/store/transfer-ui-store'
import { api } from '@/services/api'
import { cn, initials, titleCase } from '@/utils/format'

const navGroups = [
  { label: 'WORKSPACE', items: [
    { label: 'Overview', path: '/', icon: LayoutDashboard },
    { label: 'Warehouse', path: '/warehouse', icon: Warehouse },
    { label: 'Inventory', path: '/inventory', icon: Package },
    { label: 'Operations', path: '/operations', icon: ArrowLeftRight },
  ] },
  { label: 'MONITORING', items: [
    { label: 'Live Status', path: '/live', icon: Activity },
    { label: 'Analytics', path: '/analytics', icon: BarChart3, permission: 'analytics' },
  ] },
  { label: 'MANAGEMENT', items: [
    { label: 'User Management', path: '/users', icon: Users, permission: 'users' },
    { label: 'Settings', path: '/settings', icon: Settings },
  ] },
]
function pathTitle(path: string) {
  return navGroups.flatMap((group) => group.items).find((item) => item.path === path)?.label || 'Overview'
}
export function AppShell() {
  const [collapsed, setCollapsed] = useState(false)
  const [mobileOpen, setMobileOpen] = useState(false)
  const [autoCollapsed, setAutoCollapsed] = useState(false)
  const session = useAuthStore((s) => s.session)
  const clearSession = useAuthStore((s) => s.clearSession)
  const clearTransfer = useTransferStore((s) => s.clearTransfer)
  const queryClient = useQueryClient()
  const location = useLocation()
  const navigate = useNavigate()
  useEffect(() => { setMobileOpen(false) }, [location.pathname])
  useEffect(() => {
    const media = window.matchMedia('(min-width: 761px) and (max-width: 1050px)')
    const update = () => setAutoCollapsed(media.matches)
    update(); media.addEventListener('change', update)
    return () => media.removeEventListener('change', update)
  }, [])
  const user = session!.user
  const name = [user.first_name, user.last_name].filter(Boolean).join(' ') || user.username
  async function logout() {
    let confirmed = false
    try { if (session?.refresh) { await api.logout(session.refresh); confirmed = true } } catch { /* Always discard the local session. */ }
    clearTransfer(); clearSession(); queryClient.clear()
    if (confirmed) toast.success('Signed out successfully.')
    else toast.warning('Signed out locally; server logout could not be confirmed.')
    navigate('/login', { replace: true })
  }
  return <Tooltip.Provider delayDuration={250}>
    <div className="app-shell">
      {mobileOpen && <button className="mobile-overlay" aria-label="Close navigation" onClick={() => setMobileOpen(false)} />}
      <aside className={cn('sidebar', collapsed && 'collapsed', mobileOpen && 'mobile-open')}>
        <Link to="/" className="sidebar-brand" aria-label="WarehouseOS overview"><Brand compact={collapsed} /></Link>
        <nav className="sidebar-nav" aria-label="Main navigation">
          {navGroups.map((group) => <div className="nav-group" key={group.label}>
            <div className="nav-label">{group.label}</div>
            {group.items.filter((item) => item.permission === 'analytics' ? canViewAnalytics(user.role) : item.permission === 'users' ? canManageUsers(user.role) : true).map((item) => {
              const Icon = item.icon
              const isActive = item.path === '/' ? location.pathname === '/' : location.pathname.startsWith(item.path)
              return <Tooltip.Root key={item.path}><Tooltip.Trigger asChild><NavLink end={item.path === '/'} to={item.path} aria-label={item.label} className={cn('nav-link', isActive && 'active')}><Icon size={16} strokeWidth={1.8} /><span>{item.label}</span></NavLink></Tooltip.Trigger>
                {(collapsed || autoCollapsed) && !mobileOpen && <Tooltip.Portal><Tooltip.Content side="right" sideOffset={10} className="tooltip-content">{item.label}<Tooltip.Arrow className="tooltip-arrow" /></Tooltip.Content></Tooltip.Portal>}
              </Tooltip.Root>
            })}
          </div>)}
        </nav>
        <div className="sidebar-bottom"><div className="sidebar-network"><div className="network-title">SYSTEM CONNECTION</div><div className="network-line"><ConnectionStatus showTime={false} /></div><div className="network-note">Warehouse data refreshes every 5s</div></div><button className="sidebar-toggle" onClick={() => setCollapsed(!collapsed)} aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}><ChevronsLeft size={15} /><span>Collapse sidebar</span></button></div>
      </aside>
      <div className={cn('shell-main', collapsed && 'is-collapsed')}>
        <header className="topbar"><div className="breadcrumbs"><button className="icon-button mobile-menu-button" onClick={() => setMobileOpen(true)} aria-label="Open navigation"><Menu size={18} /></button><span className="breadcrumb-root">Workspace</span><span className="breadcrumb-root">/</span><strong>{pathTitle(location.pathname)}</strong></div>
          <div className="top-actions"><ConnectionStatus /><span className="top-separator" />
            <DropdownMenu.Root><DropdownMenu.Trigger asChild><button className="icon-button" aria-label="Notifications"><Bell size={17} /></button></DropdownMenu.Trigger><DropdownMenu.Portal><DropdownMenu.Content align="end" sideOffset={8} className="dropdown-content"><DropdownMenu.Label className="dropdown-label">Notifications</DropdownMenu.Label><div className="dropdown-label" style={{ border: 0, lineHeight: 1.5 }}>A notification feed is not available from this API.</div></DropdownMenu.Content></DropdownMenu.Portal></DropdownMenu.Root>
            <span className="top-separator" />
            <DropdownMenu.Root><DropdownMenu.Trigger asChild><button className="profile-trigger" aria-label="Open profile menu"><span className="avatar">{initials(name)}</span><span className="profile-copy"><strong>{name}</strong><small>{titleCase(user.role)}</small></span><ChevronDown size={13} /></button></DropdownMenu.Trigger><DropdownMenu.Portal><DropdownMenu.Content align="end" sideOffset={10} className="dropdown-content"><DropdownMenu.Label className="dropdown-label">Signed in as <strong>{user.username}</strong></DropdownMenu.Label><DropdownMenu.Item className="dropdown-item" onSelect={() => navigate('/settings')}><ShieldCheck size={14} /> Account settings</DropdownMenu.Item><DropdownMenu.Item className="dropdown-item destructive" onSelect={logout}><LogOut size={14} /> Sign out</DropdownMenu.Item></DropdownMenu.Content></DropdownMenu.Portal></DropdownMenu.Root>
          </div>
        </header>
        <main className="main-content"><Suspense fallback={<LoadingState label="Loading workspace…" />}><Outlet /></Suspense></main>
      </div>
    </div>
  </Tooltip.Provider>
}
export function NotFound() { return <div className="state-block"><CircleHelp size={24} /><strong>Page not found</strong><span>This workspace does not exist.</span><Link className="text-link" to="/">Return to overview</Link></div> }
export function Forbidden() { return <div className="state-block"><Box size={24} /><strong>Access restricted</strong><span>Your role does not have access to this page. Django permissions remain authoritative.</span><Link className="text-link" to="/">Return to overview</Link></div> }
