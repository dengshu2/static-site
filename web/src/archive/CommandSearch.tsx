import {
  ArrowUpRight,
  Copy,
  LayoutGrid,
  Moon,
  Search,
  Star,
  Sun,
  Wrench,
} from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { KindIcon } from '@/components/ui/brand'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from '@/components/ui/dialog'
import { cn, copyToClipboard, safeURL, type Theme } from '@/lib/format'
import type { Site } from '@/lib/types'

interface CommandSearchProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  sites: Site[]
  isFavorite: (name: string) => boolean
  theme: Theme
  onToggleTheme: () => void
  viewMode: 'gallery' | 'compact'
  onToggleView: () => void
  onSelectFilter: (filter: string) => void
  onCopied: (title: string) => void
}

export function CommandSearch({
  open,
  onOpenChange,
  sites,
  isFavorite,
  theme,
  onToggleTheme,
  viewMode,
  onToggleView,
  onSelectFilter,
  onCopied,
}: CommandSearchProps) {
  const [query, setQuery] = useState('')
  const [activeIndex, setActiveIndex] = useState(0)
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (open) {
      setQuery('')
      setActiveIndex(0)
      requestAnimationFrame(() => inputRef.current?.focus())
    }
  }, [open])

  const matches = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return sites.slice(0, 8)
    return sites
      .filter((s) => {
        const hay = `${s.title} ${s.description} ${s.name} ${s.category || ''} ${s.kind}`.toLowerCase()
        return hay.includes(q)
      })
      .slice(0, 12)
  }, [query, sites])

  useEffect(() => {
    setActiveIndex(0)
  }, [query])

  const openSite = (site: Site) => {
    const url = safeURL(site.url)
    if (url) {
      window.open(url, '_blank', 'noopener,noreferrer')
    }
    onOpenChange(false)
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="p-0">
        <DialogTitle className="sr-only">全局搜索与快捷命令</DialogTitle>
        <DialogDescription className="sr-only">
          输入关键词搜索作品或工具，使用方向键选择并回车打开
        </DialogDescription>
        <div className="flex items-center gap-2.5 border-b border-border px-4 py-3">
          <Search className="h-4 w-4 shrink-0 text-subtle" />
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'ArrowDown') {
                e.preventDefault()
                setActiveIndex((i) => Math.min(i + 1, Math.max(0, matches.length - 1)))
              } else if (e.key === 'ArrowUp') {
                e.preventDefault()
                setActiveIndex((i) => Math.max(i - 1, 0))
              } else if (e.key === 'Enter' && matches[activeIndex]) {
                e.preventDefault()
                openSite(matches[activeIndex])
              }
            }}
            placeholder="搜索标题、简介、分类或站点名…"
            className="w-full bg-transparent text-sm text-foreground placeholder:text-subtle focus:outline-none"
          />
          <kbd className="hidden sm:inline-flex items-center rounded border border-border bg-muted px-1.5 py-0.5 text-[10px] font-mono text-subtle">
            ESC
          </kbd>
        </div>

        <div className="max-h-[52vh] overflow-y-auto p-2">
          {matches.length === 0 ? (
            <div className="py-10 text-center text-sm text-subtle">
              没有找到与 “{query}” 匹配的项目
            </div>
          ) : (
            <div className="space-y-0.5">
              <div className="px-2.5 py-1 text-[11px] font-medium text-subtle">
                {query.trim() ? `匹配结果 (${matches.length})` : '最近项目'}
              </div>
              {matches.map((site, idx) => {
                const active = idx === activeIndex
                const url = safeURL(site.url)
                return (
                  <div
                    key={site.name}
                    onMouseEnter={() => setActiveIndex(idx)}
                    className={cn(
                      'group flex items-center justify-between gap-2 rounded-lg px-2.5 py-2 transition-colors',
                      active ? 'bg-muted' : 'hover:bg-muted/60',
                    )}
                  >
                    <button
                      type="button"
                      onClick={() => openSite(site)}
                      className="flex min-w-0 flex-1 items-center gap-3 text-left cursor-pointer"
                    >
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-border bg-surface text-secondary">
                        <KindIcon kind={site.kind} category={site.category} />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="flex items-center gap-1.5">
                          <span className="truncate text-sm font-medium text-foreground">
                            {site.title || site.name}
                          </span>
                          {isFavorite(site.name) && (
                            <Star className="h-3 w-3 shrink-0 fill-current text-secondary" />
                          )}
                          {site.category && (
                            <span className="hidden sm:inline-block shrink-0 rounded bg-surface px-1.5 py-0.5 text-[10px] text-subtle border border-border">
                              {site.category}
                            </span>
                          )}
                        </span>
                        <span className="block truncate text-xs text-subtle">
                          {site.description || site.name}
                        </span>
                      </span>
                    </button>
                    <div className="flex shrink-0 items-center gap-1">
                      {url && (
                        <button
                          type="button"
                          title="复制链接"
                          aria-label={`复制 ${site.title} 链接`}
                          onClick={async (e) => {
                            e.stopPropagation()
                            if (await copyToClipboard(url)) {
                              onCopied(site.title || site.name)
                            }
                          }}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-md text-subtle hover:bg-surface hover:text-foreground cursor-pointer"
                        >
                          <Copy className="h-3.5 w-3.5" />
                        </button>
                      )}
                      <button
                        type="button"
                        title="新标签页打开"
                        aria-label={`打开 ${site.title}`}
                        onClick={() => openSite(site)}
                        className="inline-flex h-8 w-8 items-center justify-center rounded-md text-subtle hover:bg-surface hover:text-foreground cursor-pointer"
                      >
                        <ArrowUpRight className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                )
              })}
            </div>
          )}

          {!query.trim() && (
            <div className="mt-2 border-t border-border pt-2">
              <div className="px-2.5 py-1 text-[11px] font-medium text-subtle">
                快捷操作
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-1">
                <button
                  type="button"
                  onClick={() => {
                    onToggleTheme()
                    onOpenChange(false)
                  }}
                  className="flex items-center gap-2 rounded-lg px-2.5 py-2 text-xs text-secondary hover:bg-muted hover:text-foreground cursor-pointer"
                >
                  {theme === 'dark' ? (
                    <Sun className="h-3.5 w-3.5" />
                  ) : (
                    <Moon className="h-3.5 w-3.5" />
                  )}
                  切换{theme === 'dark' ? '浅色' : '深色'}模式
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onToggleView()
                    onOpenChange(false)
                  }}
                  className="flex items-center gap-2 rounded-lg px-2.5 py-2 text-xs text-secondary hover:bg-muted hover:text-foreground cursor-pointer"
                >
                  <LayoutGrid className="h-3.5 w-3.5" />
                  切换到{viewMode === 'gallery' ? '紧凑工具格' : '画廊大卡'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onSelectFilter('kind:tool')
                    onOpenChange(false)
                  }}
                  className="flex items-center gap-2 rounded-lg px-2.5 py-2 text-xs text-secondary hover:bg-muted hover:text-foreground cursor-pointer"
                >
                  <Wrench className="h-3.5 w-3.5" />
                  仅看实用工具
                </button>
              </div>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  )
}
