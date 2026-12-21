import { cva, type VariantProps } from 'class-variance-authority'
import * as React from 'react'
import { cn } from '@/lib/format'

const buttonVariants = cva(
  'inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-lg text-sm font-medium transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 disabled:pointer-events-none disabled:opacity-45 cursor-pointer select-none',
  {
    variants: {
      variant: {
        primary:
          'bg-primary text-primary-foreground hover:opacity-90 active:scale-[0.99]',
        secondary:
          'bg-muted text-foreground border border-border hover:bg-border/60 active:scale-[0.99]',
        outline:
          'border border-border bg-surface text-foreground hover:bg-muted active:scale-[0.99]',
        ghost: 'text-secondary hover:bg-muted hover:text-foreground',
        danger:
          'bg-danger-soft text-danger border border-danger/25 hover:bg-danger/15',
      },
      size: {
        default: 'min-h-11 sm:min-h-9 px-3.5 py-2',
        sm: 'min-h-10 sm:min-h-8 px-2.5 text-xs',
        lg: 'min-h-11 px-5 text-sm',
        icon: 'h-11 w-11 sm:h-9 sm:w-9 p-0',
      },
    },
    defaultVariants: {
      variant: 'outline',
      size: 'default',
    },
  },
)

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, type = 'button', ...props }, ref) => (
    <button
      ref={ref}
      type={type}
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  ),
)
Button.displayName = 'Button'
