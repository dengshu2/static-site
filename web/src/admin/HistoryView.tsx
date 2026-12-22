import { RotateCcw, Search, Trash2 } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { useToast } from '@/components/ui/toast'
import { purgeTrash, restoreTrash } from '@/lib/api'
import { cn, fmtDate, fmtNumber, fmtSize } from '@/lib/format'
import type { TrashItem } from '@/lib/types'

interface HistoryViewProps {
  items: TrashItem[]
  existingNames: Set<string>
  trashDays: number
  onChanged: () => void
}

export function HistoryView({
  items,
  existingNames,
  trashDays,
  onChanged,
}: HistoryViewProps) {
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState<'all' | 'overwritten' | 'deleted'>('all')
  const [armedPurgeId, setArmedPurgeId] = useState<string | null>(null)
  const [armedReplaceId, setArmedReplaceId] = useState<string | null>(null)
  const toast = useToast()

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    return items.filter((item) => {
      if (filter !== 'all' && item.reason !== filter) return false
      if (!q) return true
      return `${item.site.title} ${item.site.name} ${item.site.category || ''}`
        .toLowerCase()
        .includes(q)
    })
  }, [items, filter, query])

  const handleRestore = async (item: TrashItem) => {
    const conflict = existingNames.has(item.site.name)
    if (conflict && armedReplaceId !== item.id) {
      setArmedReplaceId(item.id)
      window.setTimeout(() => {
        setArmedReplaceId((cur) => (cur === item.id ? null : cur))
      }, 3500)
      return
    }
    setArmedReplaceId(null)
    try {
      await restoreTrash(item.id, conflict)
      toast.push(
        conflict
          ? `已恢复「${item.site.title || item.site.name}」，原线上版本已归档`
          : `已恢复「${item.site.title || item.site.name}」`,
      )
      onChanged()
    } catch (err) {
      toast.push(err instanceof Error ? err.message : '恢复失败', {
        type: 'error',
      })
    }
  }

  const handlePurge = async (item: TrashItem) => {
    if (armedPurgeId !== item.id) {
      setArmedPurgeId(item.id)
      window.setTimeout(() => {
        setArmedPurgeId((cur) => (cur === item.id ? null : cur))
      }, 3500)
      return
    }
    setArmedPurgeId(null)
    try {
      await purgeTrash(item.id)
      toast.push('已永久删除该记录')
      onChanged()
    } catch (err) {
      toast.push(err instanceof Error ? err.message : '永久删除失败', {
        type: 'error',
      })
    }
  }

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-lg font-semibold tracking-tight">历史版本与回收站</h2>
        <p className="mt-0.5 text-xs text-secondary">
          被覆盖的旧版本与删除的项目默认保留 {trashDays} 天，随时可恢复。
        </p>
      </div>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1 max-w-sm">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-subtle" />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="搜索历史项目…"
            className="pl-8"
          />
        </div>
        <div className="inline-flex self-start rounded-lg border border-border bg-surface p-0.5">
          {(
            [
              ['all', '全部'],
              ['overwritten', '被替换版本'],
              ['deleted', '已删除'],
            ] as const
          ).map(([k, label]) => (
            <button
              key={k}
              type="button"
              onClick={() => setFilter(k)}
              className={cn(
                'min-h-10 sm:min-h-7 rounded-md px-2.5 text-xs font-medium transition-colors cursor-pointer',
                filter === k
                  ? 'bg-muted text-foreground'
                  : 'text-subtle hover:text-foreground',
              )}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-xl border border-border bg-surface px-6 py-14 text-center text-sm text-subtle">
          {items.length === 0 ? '回收站和历史记录目前为空' : '没有匹配的历史记录'}
        </div>
      ) : (
        <ul className="divide-y divide-border overflow-hidden rounded-xl border border-border bg-surface">
          {filtered.map((item) => {
            const conflict = existingNames.has(item.site.name)
            return (
              <li
                key={item.id}
                className="flex flex-col gap-3 px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="truncate text-sm font-medium text-foreground">
                      {item.site.title || item.site.name}
                    </span>
                    <Badge
                      variant={
                        item.reason === 'deleted' ? 'danger' : 'default'
                      }
                    >
                      {item.reason === 'deleted' ? '已删除' : '被替换'}
                    </Badge>
                    <Badge variant="outline">
                      {item.site.kind === 'tool' ? '工具' : '作品'}
                    </Badge>
                  </div>
                  <div className="text-xs text-subtle tabular-nums">
                    <span className="font-mono">{item.site.name}</span> ·{' '}
                    {fmtDate(item.deletedAt, true)} ·{' '}
                    {fmtNumber(item.site.files)} 文件 · {fmtSize(item.site.size)}
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <Button
                    variant={armedReplaceId === item.id ? 'danger' : 'outline'}
                    size="sm"
                    onClick={() => void handleRestore(item)}
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    {armedReplaceId === item.id
                      ? '确认替换线上'
                      : conflict
                        ? '覆盖恢复'
                        : '恢复'}
                  </Button>
                  <Button
                    variant={armedPurgeId === item.id ? 'danger' : 'ghost'}
                    size="sm"
                    onClick={() => void handlePurge(item)}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    {armedPurgeId === item.id ? '确认永久删除' : '彻底删除'}
                  </Button>
                </div>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
