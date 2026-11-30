import type { ReactNode } from 'react'
import { AlertCircle, ArrowRight, Inbox, LoaderCircle, RefreshCw } from 'lucide-react'
import { Button } from './button'
import { cn, titleCase } from '@/utils/format'
import { ApiError } from '@/services/api-client'

export function Badge({ children, tone = 'neutral', className }: { children: ReactNode; tone?: 'neutral' | 'green' | 'cyan' | 'amber' | 'red' | 'blue' | 'purple'; className?: string }) {
  return <span className={cn('badge', `badge-${tone}`, className)}>{children}</span>
}
export function StatusBadge({ status }: { status?: string | null }) {
  const tone = status === 'COMPLETED' || status === 'IN_STORAGE' || status === 'IDLE' || status === 'FREE' ? 'green' : status === 'OCCUPIED' ? 'blue' : status === 'FAILED' || status === 'OFFLINE' ? 'red' : status === 'BUSY' ? 'cyan' : status === 'MAINTENANCE' ? 'amber' : 'neutral'
  return <Badge tone={tone}><span className="badge-dot" />{status === 'FREE' ? 'Available' : titleCase(status)}</Badge>
}
export function Card({ children, className }: { children: ReactNode; className?: string }) { return <section className={cn('card', className)}>{children}</section> }
export function SectionHeading({ eyebrow, title, description, action }: { eyebrow?: string; title: string; description?: string; action?: ReactNode }) {
  return <div className="section-heading"><div>{eyebrow && <div className="eyebrow">{eyebrow}</div>}<h2>{title}</h2>{description && <p>{description}</p>}</div>{action}</div>
}
export function PageHeading({ eyebrow, title, description, action }: { eyebrow?: string; title: string; description?: string; action?: ReactNode }) {
  return <div className="page-heading"><div>{eyebrow && <div className="eyebrow page-eyebrow"><span />{eyebrow}</div>}<h1>{title}</h1>{description && <p>{description}</p>}</div>{action && <div className="page-actions">{action}</div>}</div>
}
export function Spinner({ size = 16 }: { size?: number }) { return <LoaderCircle size={size} className="spin" aria-label="Loading" /> }
export function LoadingState({ label = 'Loading data…', compact = false }: { label?: string; compact?: boolean }) { return <div className={cn('state-block', compact && 'state-compact')} role="status"><Spinner size={19} /><span>{label}</span></div> }
export function Skeleton({ className }: { className?: string }) { return <div className={cn('skeleton', className)} aria-hidden="true" /> }
export function ErrorState({ error, onRetry, title = 'Unable to retrieve data', compact = false }: { error?: unknown; onRetry?: () => void; title?: string; compact?: boolean }) {
  const permission = error instanceof ApiError && error.status === 403
  return <div className={cn('state-block error-state', compact && 'state-compact')} role="alert"><AlertCircle size={20} /><strong>{permission ? 'Permission denied' : title}</strong><span>{error instanceof Error ? error.message : 'Please check your connection and try again.'}</span>{onRetry && <Button variant="outline" size="sm" onClick={onRetry}><RefreshCw size={13} /> Retry</Button>}</div>
}
export function EmptyState({ title, description, action, compact = false, icon }: { title: string; description?: string; action?: ReactNode; compact?: boolean; icon?: ReactNode }) {
  return <div className={cn('state-block empty-state', compact && 'state-compact')}>{icon || <Inbox size={21} />}<strong>{title}</strong>{description && <span>{description}</span>}{action}</div>
}
export function TextLink({ children, onClick }: { children: ReactNode; onClick: () => void }) { return <button className="text-link" onClick={onClick}>{children}<ArrowRight size={14} /></button> }
export function Field({ label, htmlFor, error, hint, children }: { label: string; htmlFor?: string; error?: string; hint?: string; children: ReactNode }) {
  return <div className="field"><label htmlFor={htmlFor}>{label}</label>{children}{error && <span className="field-error" role="alert">{error}</span>}{hint && !error && <span className="field-hint">{hint}</span>}</div>
}
export function DetailRow({ label, children }: { label: string; children: ReactNode }) { return <div className="detail-row"><span>{label}</span><strong>{children}</strong></div> }
