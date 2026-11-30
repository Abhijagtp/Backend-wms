import * as DialogPrimitive from '@radix-ui/react-dialog'
import { X } from 'lucide-react'
import type { ReactNode } from 'react'
import { cn } from '@/utils/format'

interface Props { open: boolean; onOpenChange: (open: boolean) => void; title: string; description?: string; children: ReactNode; drawer?: boolean; className?: string }
export function Dialog({ open, onOpenChange, title, description, children, drawer, className }: Props) {
  return <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
    <DialogPrimitive.Portal>
      <DialogPrimitive.Overlay className="dialog-overlay" />
      <DialogPrimitive.Content className={cn('dialog-content', drawer && 'drawer-content', className)}>
        <div className="dialog-heading">
          <div><DialogPrimitive.Title className="dialog-title">{title}</DialogPrimitive.Title>
          {description && <DialogPrimitive.Description className="dialog-description">{description}</DialogPrimitive.Description>}</div>
          <DialogPrimitive.Close className="icon-button dialog-close" aria-label="Close"><X size={17} /></DialogPrimitive.Close>
        </div>
        {children}
      </DialogPrimitive.Content>
    </DialogPrimitive.Portal>
  </DialogPrimitive.Root>
}
