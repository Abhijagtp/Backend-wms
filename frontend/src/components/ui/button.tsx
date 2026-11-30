import * as React from 'react'
import { Slot } from '@radix-ui/react-slot'
import { cva, type VariantProps } from 'class-variance-authority'
import { cn } from '@/utils/format'

// shadcn-style primitive: Radix Slot + class-variance-authority, with product-specific tokens.
export const buttonVariants = cva('btn', {
  variants: {
    variant: { primary:'btn-primary', secondary:'btn-secondary', ghost:'btn-ghost', danger:'btn-danger', outline:'btn-outline' },
    size: { default:'btn-default', sm:'btn-sm', icon:'btn-icon' },
  },
  defaultVariants: { variant:'secondary', size:'default' },
})
type Props = React.ButtonHTMLAttributes<HTMLButtonElement> & VariantProps<typeof buttonVariants> & { asChild?: boolean }
export const Button = React.forwardRef<HTMLButtonElement, Props>(({ className, variant, size, asChild, type, ...props }, ref) => {
  const Comp = asChild ? Slot : 'button'
  return <Comp ref={ref} className={cn(buttonVariants({ variant, size }), className)} type={asChild ? undefined : (type || 'button')} {...props} />
})
Button.displayName = 'Button'
