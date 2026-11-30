import { LockKeyhole, Monitor, Server } from 'lucide-react'
import { Badge, Card, DetailRow, PageHeading, SectionHeading } from '@/components/ui/common'
import { ConnectionStatus } from '@/components/shared/ConnectionStatus'
import { API_BASE_URL } from '@/services/api-client'
import { useAuthStore } from '@/store/auth-store'
import { formatDate, titleCase } from '@/utils/format'
export function SettingsPage() {
  const user=useAuthStore((s)=>s.session!.user)
  return <><PageHeading eyebrow="WORKSPACE PREFERENCES" title="Settings" description="Account and connection information for this workspace."/><div className="settings-grid"><Card className="settings-card"><SectionHeading title="Your account" description="Current authenticated user" action={<LockKeyhole size={16} color="#7f9aa9"/>}/><DetailRow label="Username">{user.username}</DetailRow><DetailRow label="Name">{[user.first_name,user.last_name].filter(Boolean).join(' ')||'—'}</DetailRow><DetailRow label="Email">{user.email||'—'}</DetailRow><DetailRow label="Role"><Badge tone="cyan">{titleCase(user.role)}</Badge></DetailRow><DetailRow label="Joined">{formatDate(user.date_joined)}</DetailRow><p className="dialog-footnote">Contact an administrator to change your account information.</p></Card><Card className="settings-card"><SectionHeading title="Workspace" description="Connection and display" action={<Monitor size={16} color="#7f9aa9"/>}/><DetailRow label="Appearance">Dark</DetailRow><DetailRow label="API base URL">{API_BASE_URL}</DetailRow><DetailRow label="API connectivity"><ConnectionStatus showTime={false}/></DetailRow><DetailRow label="Warehouse refresh">Every 5 seconds while visible</DetailRow><p className="dialog-footnote"><Server size={12} style={{display:'inline',verticalAlign:'-2px',marginRight:5}}/> The backend is the source of truth. Visual shuttle movement is not physical telemetry.</p></Card></div></>
}
