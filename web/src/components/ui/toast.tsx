import * as React from 'react'
import { cn } from '@/lib/format'

export interface ToastAction {
  label: string
  onClick: () => void | Promise<void>
}

export interface ToastItem {
  id: number
  message: string
  type?: 'info' | 'error'
  action?: ToastAction
}

interface ToastContextValue {
  push: (
    message: string,
    options?: { type?: 'info' | 'error'; action?: ToastAction; duration?: number },
  ) => void
}

const ToastContext = React.createContext<ToastContextValue>({
  push: () => {},
})

let nextId = 1

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = React.useState<ToastItem[]>([])

  const remove = React.useCallback((id: number) => {
    setItems((prev) => prev.filter((item) => item.id !== id))
  }, [])

  const push = React.useCallback(
    (
      message: string,
      options?: { type?: 'info' | 'error'; action?: ToastAction; duration?: number },
    ) => {
      const id = nextId++
      const duration = options?.duration ?? (options?.action ? 6000 : 3000)
      setItems((prev) => [
        ...prev.slice(-3),
        { id, message, type: options?.type ?? 'info', action: options?.action },
      ])
      window.setTimeout(() => remove(id), duration)
    },
    [remove],
  )

  return (
    <ToastContext.Provider value={{ push }}>
      {children}
      <div
        className="pointer-events-none fixed inset-x-0 bottom-5 z-50 flex flex-col items-center gap-2 px-4"
        aria-live="polite"
      >
        {items.map((item) => (
          <div
            key={item.id}
            role={item.type === 'error' ? 'alert' : 'status'}
            className={cn(
              'pointer-events-auto flex items-center gap-3 rounded-lg border px-3.5 py-2.5 text-sm shadow-lg',
              item.type === 'error'
                ? 'border-danger/30 bg-danger-soft text-danger'
                : 'border-border bg-surface text-foreground',
            )}
          >
            <span>{item.message}</span>
            {item.action && (
              <button
                type="button"
                onClick={() => {
                  remove(item.id)
                  void item.action?.onClick()
                }}
                className="font-semibold underline underline-offset-4 hover:opacity-80 cursor-pointer"
              >
                {item.action.label}
              </button>
            )}
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  )
}

export function useToast() {
  return React.useContext(ToastContext)
}
