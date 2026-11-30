import { cn } from '@/utils/format'
export function BrandMark({ size = 34 }: { size?: number }) {
  return <svg width={size} height={size} viewBox="0 0 40 40" fill="none" aria-hidden="true"><rect width="40" height="40" rx="10" fill="#16C8D8"/><path d="M20 7.5 31 13.7v12.6L20 32.5 9 26.3V13.7L20 7.5Z" stroke="#071824" strokeWidth="2.4" strokeLinejoin="round"/><path d="m9.7 14 10.3 6 10.3-6M20 20v11.5M14.6 10.8 25.4 17" stroke="#071824" strokeWidth="2.3" strokeLinejoin="round"/></svg>
}
export function Brand({ compact = false, className }: { compact?: boolean; className?: string }) {
  return <div className={cn('brand', className)}><BrandMark /><div className={cn('brand-copy', compact && 'brand-hidden')}><strong>Warehouse<span>OS</span></strong><small>WAREHOUSE CONTROL SYSTEM</small></div></div>
}
