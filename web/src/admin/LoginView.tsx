import { Moon, Sun } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { BrandMark } from '@/components/ui/brand'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { loginSession } from '@/lib/api'
import { useTheme } from '@/lib/format'

export function LoginView({ onSignedIn }: { onSignedIn: () => void }) {
  const [token, setToken] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const { theme, toggleTheme } = useTheme()

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    const trimmed = token.trim()
    if (!trimmed) {
      setError('请输入部署 Token')
      return
    }
    setSubmitting(true)
    setError(null)
    try {
      await loginSession(trimmed)
      setToken('')
      onSignedIn()
    } catch (err) {
      setError(err instanceof Error ? err.message : '登录失败，请检查 Token')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="relative flex min-h-screen flex-col items-center justify-center bg-background px-4 py-10 text-foreground">
      <div className="absolute right-4 top-4">
        <Button
          variant="outline"
          size="icon"
          onClick={toggleTheme}
          aria-label={theme === 'dark' ? '切换到浅色模式' : '切换到深色模式'}
        >
          {theme === 'dark' ? (
            <Sun className="h-4 w-4" />
          ) : (
            <Moon className="h-4 w-4" />
          )}
        </Button>
      </div>

      <div className="w-full max-w-sm rounded-xl border border-border bg-surface p-6 shadow-xs">
        <div className="flex flex-col items-center text-center">
          <BrandMark size="lg" />
          <h1 className="mt-4 text-xl font-semibold tracking-tight">
            Drop &amp; Deploy
          </h1>
          <p className="mt-1 text-xs text-secondary">
            登录私人发布工作台以管理静态项目
          </p>
        </div>

        <form onSubmit={handleSubmit} className="mt-6 space-y-4" noValidate>
          <div className="space-y-1.5">
            <label
              htmlFor="login-token"
              className="block text-xs font-medium text-secondary"
            >
              部署 Token
            </label>
            <Input
              id="login-token"
              type="password"
              autoComplete="current-password"
              placeholder="请输入管理员部署口令"
              value={token}
              onChange={(e) => setToken(e.target.value)}
              disabled={submitting}
              autoFocus
            />
          </div>

          {error && (
            <div
              role="alert"
              className="rounded-lg border border-danger/30 bg-danger-soft px-3 py-2 text-xs text-danger"
            >
              {error}
            </div>
          )}

          <Button
            type="submit"
            variant="primary"
            className="w-full"
            disabled={submitting}
          >
            {submitting ? '验证中…' : '登录'}
          </Button>

          <p className="text-center text-[11px] text-subtle">
            使用 HttpOnly 会话 Cookie，30 天内本设备免重复输入。
          </p>
        </form>
      </div>
    </div>
  )
}
