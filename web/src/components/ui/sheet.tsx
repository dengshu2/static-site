import * as DialogPrimitive from '@radix-ui/react-dialog'
import { X } from 'lucide-react'
import * as React from 'react'
import { cn } from '@/lib/format'

export const Sheet = DialogPrimitive.Root
export const SheetClose = DialogPrimitive.Close

export const SheetContent = React.forwardRef<
  React.ElementRef<typeof DialogPrimitive.Content>,
  React.ComponentPropsWithoutRef<typeof DialogPrimitive.Content> & {
    title?: string
    description?: string
  }
>(({ className, children, title, description, ...props }, ref) => (
  <DialogPrimitive.Portal>
    <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-black/40" />
    <DialogPrimitive.Content
      ref={ref}
      className={cn(
        'fixed inset-y-0 right-0 z-50 flex w-full max-w-xl flex-col border-l border-border bg-surface text-foreground shadow-2xl focus:outline-none',
        className,
      )}
      {...props}
    >
      <div className="flex items-center justify-between gap-3 border-b border-border px-5 py-3.5 shrink-0">
        <div className="min-w-0">
          {title ? (
            <DialogPrimitive.Title className="truncate text-base font-semibold tracking-tight">
              {title}
            </DialogPrimitive.Title>
          ) : (
            <DialogPrimitive.Title className="sr-only">详情面板</DialogPrimitive.Title>
          )}
          {description ? (
            <DialogPrimitive.Description className="truncate text-xs text-subtle mt-0.5">
              {description}
            </DialogPrimitive.Description>
          ) : (
            <DialogPrimitive.Description className="sr-only">
              编辑项目详情与元数据
            </DialogPrimitive.Description>
          )}
        </div>
        <DialogPrimitive.Close
          className="inline-flex h-11 w-11 sm:h-8 sm:w-8 shrink-0 items-center justify-center rounded-lg text-secondary hover:bg-muted hover:text-foreground cursor-pointer"
          aria-label="关闭面板"
        >
          <X className="h-4 w-4" />
        </DialogPrimitive.Close>
      </div>
      <div className="flex-1 overflow-y-auto px-5 py-5">{children}</div>
    </DialogPrimitive.Content>
  </DialogPrimitive.Portal>
))
SheetContent.displayName = 'SheetContent'
