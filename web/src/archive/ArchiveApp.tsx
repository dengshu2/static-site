import {
  ArrowUpRight,
  Check,
  Copy,
  Grid2x2,
  LayoutGrid,
  Moon,
  RefreshCw,
  Search,
  Star,
  Sun,
} from 'lucide-react'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { Badge } from '@/components/ui/badge'
import { BrandMark, CoverImage, KindIcon } from '@/components/ui/brand'
import { Button } from '@/components/ui/button'
import { useToast } from '@/components/ui/toast'
import { fetchPublicAnalytics, fetchPublicSites } from '@/lib/api'
import {
  cn,
  copyToClipboard,
  fmtDate,
  fmtNumber,
  safeURL,
  useFavorites,
  useTheme,
} from '@/lib/format'
import type { AnalyticsSummary, Site } from '@/lib/types'
import { CommandSearch } from './CommandSearch'

type SortKey = 'updated' | 'views' | 'name'
type ViewMode = 'gallery' | 'compact'

export function ArchiveApp() {
  const [sites, setSites] = useState<Site[]>([])
  const [analytics, setAnalytics] = useState<AnalyticsSummary | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const [filter, setFilter] = useState<string>('all')
  const [sort, setSort] = useState<SortKey>('updated')
  const [viewMode, setViewMode] = useState<ViewMode>('gallery')
  const [viewLocked, setViewLocked] = useState(false)
  const [cmdOpen, setCmdOpen] = useState(false)
  const [copiedName, setCopiedName] = useState<string | null>(null)

  const { theme, toggleTheme } = useTheme()
  const { favorites, toggleFavorite, isFavorite } = useFavorites()
  const toast = useToast()

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const [list, stats] = await Promise.all([
        fetchPublicSites(),
        fetchPublicAnalytics().catch(() => null),
      ])
      setSites(list)
      setAnalytics(stats)
    } catch (err) {
      setError(err instanceof Error ? err.message : '加载失败，请稍后重试')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        setCmdOpen((prev) => !prev)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])

  const categories = useMemo(() => {
    const counts = new Map<string, number>()
    for (const s of sites) {
      const cat = (s.category || '').trim()
      if (cat) counts.set(cat, (counts.get(cat) ?? 0) + 1)
    }
    return Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'zh-CN'))
      .map(([name, count]) => ({ name, count }))
  }, [sites])

  const workCount = useMemo(
    () => sites.filter((s) => s.kind !== 'tool').length,
    [sites],
  )
  const toolCount = useMemo(
    () => sites.filter((s) => s.kind === 'tool').length,
    [sites],
  )

  const featuredSites = useMemo(
    () => sites.filter((s) => s.featured).slice(0, 3),
    [sites],
  )

  const handleSelectFilter = (next: string) => {
    setFilter(next)
    if (!viewLocked) {
      if (next === 'kind:tool') {
        setViewMode('compact')
      } else if (next === 'kind:work' || next === 'all') {
        setViewMode('gallery')
      }
    }
  }

  const handleManualViewChange = (next: ViewMode) => {
    setViewMode(next)
    setViewLocked(true)
  }

  const filteredSites = useMemo(() => {
    let list = sites
    if (filter === 'kind:work') {
      list = list.filter((s) => s.kind !== 'tool')
    } else if (filter === 'kind:tool') {
      list = list.filter((s) => s.kind === 'tool')
    } else if (filter === 'favorites') {
      list = list.filter((s) => favorites.includes(s.name))
    } else if (filter.startsWith('cat:')) {
      const target = filter.slice(4)
      list = list.filter((s) => (s.category || '').trim() === target)
    }

    return [...list].sort((a, b) => {
      if (sort === 'views') {
        return (b.views || 0) - (a.views || 0) || a.name.localeCompare(b.name)
      }
      if (sort === 'name') {
        return (a.title || a.name).localeCompare(b.title || b.name, 'zh-CN')
      }
      return (
        new Date(b.updatedAt || b.createdAt).getTime() -
        new Date(a.updatedAt || a.createdAt).getTime()
      )
    })
  }, [sites, filter, favorites, sort])

  const handleCopy = async (site: Site) => {
    const url = safeURL(site.url)
    if (!url) return
    const ok = await copyToClipboard(url)
    if (ok) {
      setCopiedName(site.name)
      toast.push(`已复制「${site.title || site.name}」链接`)
      window.setTimeout(() => {
        setCopiedName((cur) => (cur === site.name ? null : cur))
      }, 1800)
    }
  }

  const showBento =
    !loading &&
    !error &&
    filter === 'all' &&
    viewMode === 'gallery' &&
    featuredSites.length > 0

  return (
    <div className="min-h-screen flex flex-col bg-background text-foreground">
      {/* Sticky Minimal Header */}
      <header className="sticky top-0 z-30 border-b border-border bg-background/95">
        <div className="mx-auto flex h-14 max-w-[1280px] items-center justify-between gap-3 px-4 sm:px-6">
          <a
            href="./"
            className="flex min-w-0 items-center gap-2.5 text-foreground no-underline"
          >
            <BrandMark />
            <div className="min-w-0 leading-tight">
              <div className="truncate text-sm font-semibold tracking-tight">
                Drop &amp; Deploy
              </div>
              <div className="hidden sm:block truncate text-[11px] text-subtle">
                数字作品与工具档案馆
              </div>
            </div>
          </a>

          <div className="flex items-center gap-2">
            {/* Desktop Command Trigger */}
            <button
              type="button"
              onClick={() => setCmdOpen(true)}
              aria-label="打开搜索"
              className="hidden sm:flex h-9 w-56 md:w-64 items-center justify-between gap-2 rounded-lg border border-border bg-surface px-3 text-xs text-subtle transition-colors hover:border-foreground/25 hover:text-foreground cursor-pointer"
            >
              <span className="flex items-center gap-2 truncate">
                <Search className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">搜索作品或工具…</span>
              </span>
              <kbd className="rounded border border-border bg-muted px-1.5 py-0.5 font-mono text-[10px] text-subtle">
                ⌘K
              </kbd>
            </button>

            {/* Mobile Search Button (>= 44px) */}
            <Button
              variant="outline"
              size="icon"
              onClick={() => setCmdOpen(true)}
              aria-label="搜索"
              className="sm:hidden"
            >
              <Search className="h-4 w-4" />
            </Button>

            {/* View Mode Toggle */}
            <div
              role="group"
              aria-label="切换视图"
              className="inline-flex items-center rounded-lg border border-border bg-surface p-0.5"
            >
              <button
                type="button"
                aria-label="画廊大卡视图"
                aria-pressed={viewMode === 'gallery'}
                onClick={() => handleManualViewChange('gallery')}
                className={cn(
                  'inline-flex h-10 w-10 sm:h-8 sm:w-8 items-center justify-center rounded-md transition-colors cursor-pointer',
                  viewMode === 'gallery'
                    ? 'bg-muted text-foreground'
                    : 'text-subtle hover:text-foreground',
                )}
              >
                <LayoutGrid className="h-4 w-4" />
              </button>
              <button
                type="button"
                aria-label="紧凑工具格视图"
                aria-pressed={viewMode === 'compact'}
                onClick={() => handleManualViewChange('compact')}
                className={cn(
                  'inline-flex h-10 w-10 sm:h-8 sm:w-8 items-center justify-center rounded-md transition-colors cursor-pointer',
                  viewMode === 'compact'
                    ? 'bg-muted text-foreground'
                    : 'text-subtle hover:text-foreground',
                )}
              >
                <Grid2x2 className="h-4 w-4" />
              </button>
            </div>

            {/* Theme Toggle */}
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
        </div>
      </header>

      <main className="mx-auto w-full max-w-[1280px] flex-1 px-4 py-6 sm:px-6 sm:py-8">
        {/* Compact Intro & Live Stats */}
        <section className="mb-6 flex flex-col gap-1.5 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h1 className="text-2xl sm:text-[28px] font-semibold tracking-tight text-foreground">
              档案馆
            </h1>
            <p className="mt-1 text-sm text-secondary">
              静态交互作品与轻量化工具，点开即用，链接可直接分享。
            </p>
          </div>
          {analytics && (
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-subtle tabular-nums">
              <span>{fmtNumber(analytics.totalSites)} 个项目</span>
              <span aria-hidden="true">·</span>
              <span>累计 {fmtNumber(analytics.totalViews)} 次访问</span>
              {analytics.updatedThisWeek > 0 && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>本周更新 {fmtNumber(analytics.updatedThisWeek)} 个</span>
                </>
              )}
            </div>
          )}
        </section>

        {/* Bento Featured Section (max 3 items, desktop height <= half viewport, mobile horizontal snap strip) */}
        {showBento && (
          <section aria-label="精选项目" className="mb-7 sm:mb-8">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-subtle">
                精选
              </h2>
              <span className="text-xs text-subtle tabular-nums">
                {featuredSites.length} 项推荐
              </span>
            </div>

            {/* Mobile horizontal snap strip so filter pills & main grid stay visible above the fold */}
            <div className="no-scrollbar -mx-4 flex gap-3 overflow-x-auto px-4 snap-x snap-mandatory sm:hidden">
              {featuredSites.map((site) => (
                <article
                  key={site.name}
                  className="group w-[82vw] max-w-[310px] shrink-0 snap-start overflow-hidden rounded-xl border border-border bg-surface"
                >
                  <a
                    href={safeURL(site.url)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex flex-col no-underline text-inherit"
                  >
                    <CoverImage site={site} aspectClass="aspect-[16/9]" />
                    <div className="flex items-start justify-between gap-2 border-t border-border px-3.5 py-3">
                      <div className="min-w-0">
                        <h3 className="truncate text-sm font-semibold tracking-tight text-foreground">
                          {site.title || site.name}
                        </h3>
                        <p className="mt-0.5 line-clamp-1 text-xs text-secondary">
                          {site.description || '点击打开交互体验'}
                        </p>
                      </div>
                      <ArrowUpRight className="mt-0.5 h-4 w-4 shrink-0 text-subtle" />
                    </div>
                  </a>
                </article>
              ))}
            </div>

            {/* Tablet & Desktop Bento Grid */}
            <div
              className={cn(
                'hidden sm:grid gap-4',
                featuredSites.length === 1
                  ? 'grid-cols-1'
                  : featuredSites.length === 2
                    ? 'grid-cols-2'
                    : 'grid-cols-1 lg:grid-cols-12 lg:h-[360px]',
              )}
            >
              {/* Primary Featured Card */}
              {featuredSites[0] && (
                <article
                  className={cn(
                    'group relative flex flex-col overflow-hidden rounded-xl border border-border bg-surface transition-colors hover:border-foreground/25',
                    featuredSites.length === 3 && 'lg:col-span-7 lg:h-full',
                  )}
                >
                  <a
                    href={safeURL(featuredSites[0].url)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex h-full flex-col no-underline text-inherit"
                  >
                    <div
                      className={cn(
                        'relative w-full overflow-hidden bg-muted',
                        featuredSites.length === 3
                          ? 'aspect-[16/9] lg:aspect-auto lg:flex-1 lg:min-h-0'
                          : 'aspect-[16/9] max-h-[260px]',
                      )}
                    >
                      <CoverImage
                        site={featuredSites[0]}
                        aspectClass="h-full w-full"
                      />
                    </div>
                    <div className="flex items-start justify-between gap-3 border-t border-border px-4 py-3.5 shrink-0">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <h3 className="truncate text-base font-semibold tracking-tight text-foreground">
                            {featuredSites[0].title || featuredSites[0].name}
                          </h3>
                          {featuredSites[0].category && (
                            <Badge variant="default">
                              {featuredSites[0].category}
                            </Badge>
                          )}
                        </div>
                        <p className="mt-1 line-clamp-1 text-xs text-secondary">
                          {featuredSites[0].description || '点击打开交互体验'}
                        </p>
                      </div>
                      <span className="mt-0.5 inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-border bg-muted text-secondary transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5">
                        <ArrowUpRight className="h-3.5 w-3.5" />
                      </span>
                    </div>
                  </a>
                </article>
              )}

              {/* Secondary Featured Cards */}
              {featuredSites.length >= 2 && (
                <div
                  className={cn(
                    'grid gap-4',
                    featuredSites.length === 3
                      ? 'grid-cols-1 sm:grid-cols-2 lg:col-span-5 lg:grid-cols-1 lg:grid-rows-2 lg:h-full'
                      : 'grid-cols-1',
                  )}
                >
                  {featuredSites.slice(1, 3).map((site) => (
                    <article
                      key={site.name}
                      className="group relative overflow-hidden rounded-xl border border-border bg-surface transition-colors hover:border-foreground/25"
                    >
                      <a
                        href={safeURL(site.url)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex h-full flex-col sm:flex-row no-underline text-inherit"
                      >
                        <div className="aspect-[16/10] sm:aspect-auto sm:w-44 lg:w-48 shrink-0 overflow-hidden bg-muted">
                          <CoverImage site={site} aspectClass="h-full w-full" />
                        </div>
                        <div className="flex min-w-0 flex-1 flex-col justify-between p-3.5">
                          <div className="min-w-0">
                            <div className="flex items-center justify-between gap-2">
                              <h3 className="truncate text-sm font-semibold tracking-tight text-foreground">
                                {site.title || site.name}
                              </h3>
                              <ArrowUpRight className="h-3.5 w-3.5 shrink-0 text-subtle transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                            </div>
                            <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-secondary">
                              {site.description || '静态交互项目'}
                            </p>
                          </div>
                          <div className="mt-2 flex items-center gap-2 text-[11px] text-subtle tabular-nums">
                            {site.category && (
                              <Badge variant="outline">{site.category}</Badge>
                            )}
                            <span>{fmtNumber(site.views)} 次访问</span>
                          </div>
                        </div>
                      </a>
                    </article>
                  ))}
                </div>
              )}
            </div>
          </section>
        )}

        {/* Filter Pills (Single-line horizontal scroll on mobile) + Sort */}
        <section
          aria-label="筛选与排序"
          className="mb-5 flex flex-col gap-3 border-b border-border pb-4 md:flex-row md:items-center md:justify-between"
        >
          <div className="no-scrollbar -mx-4 flex items-center gap-1.5 overflow-x-auto px-4 md:mx-0 md:px-0">
            <FilterPill
              active={filter === 'all'}
              onClick={() => handleSelectFilter('all')}
              label={`全部 (${sites.length})`}
            />
            {workCount > 0 && (
              <FilterPill
                active={filter === 'kind:work'}
                onClick={() => handleSelectFilter('kind:work')}
                label={`作品 (${workCount})`}
              />
            )}
            {toolCount > 0 && (
              <FilterPill
                active={filter === 'kind:tool'}
                onClick={() => handleSelectFilter('kind:tool')}
                label={`工具 (${toolCount})`}
              />
            )}
            {categories.map((cat) => (
              <FilterPill
                key={cat.name}
                active={filter === `cat:${cat.name}`}
                onClick={() => handleSelectFilter(`cat:${cat.name}`)}
                label={cat.name}
              />
            ))}
            <FilterPill
              active={filter === 'favorites'}
              onClick={() => handleSelectFilter('favorites')}
              label={
                favorites.length > 0 ? `已收藏 (${favorites.length})` : '已收藏'
              }
            />
          </div>

          <div
            role="group"
            aria-label="排序方式"
            className="inline-flex shrink-0 self-start rounded-lg border border-border bg-surface p-0.5 md:self-auto"
          >
            {(
              [
                ['updated', '最近更新'],
                ['views', '访问最多'],
                ['name', '名称'],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                aria-pressed={sort === key}
                onClick={() => setSort(key)}
                className={cn(
                  'min-h-10 sm:min-h-7 rounded-md px-2.5 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap',
                  sort === key
                    ? 'bg-muted text-foreground'
                    : 'text-subtle hover:text-foreground',
                )}
              >
                {label}
              </button>
            ))}
          </div>
        </section>

        {/* Main Content Grid */}
        {loading ? (
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 6 }).map((_, i) => (
              <div
                key={i}
                className="overflow-hidden rounded-xl border border-border bg-surface"
              >
                <div className="aspect-[16/10] animate-pulse bg-muted" />
                <div className="space-y-2 p-4">
                  <div className="h-4 w-2/3 animate-pulse rounded bg-muted" />
                  <div className="h-3 w-full animate-pulse rounded bg-muted" />
                </div>
              </div>
            ))}
          </div>
        ) : error ? (
          <div className="flex flex-col items-center justify-center rounded-xl border border-border bg-surface px-6 py-16 text-center">
            <p className="text-sm font-medium text-foreground">加载失败</p>
            <p className="mt-1 text-xs text-subtle">{error}</p>
            <Button variant="outline" size="sm" onClick={() => void load()} className="mt-4">
              <RefreshCw className="h-3.5 w-3.5" />
              重试
            </Button>
          </div>
        ) : filteredSites.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-xl border border-border bg-surface px-6 py-16 text-center">
            <p className="text-sm font-medium text-foreground">
              {filter === 'favorites' ? '还没有收藏任何项目' : '当前分类下暂无项目'}
            </p>
            <p className="mt-1 text-xs text-subtle">
              {filter === 'favorites'
                ? '点击任意卡片上的星标即可收藏到本地浏览器'
                : '可以切换其他分类或按 ⌘K 全局搜索'}
            </p>
            {filter !== 'all' && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => handleSelectFilter('all')}
                className="mt-4"
              >
                查看全部项目
              </Button>
            )}
          </div>
        ) : viewMode === 'gallery' ? (
          /* Gallery Mode: 3 columns on desktop */
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {filteredSites.map((site) => {
              const url = safeURL(site.url)
              const fav = isFavorite(site.name)
              const copied = copiedName === site.name
              return (
                <article
                  key={site.name}
                  className="group flex flex-col overflow-hidden rounded-xl border border-border bg-surface transition-colors hover:border-foreground/25"
                >
                  <a
                    href={url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="block no-underline text-inherit"
                  >
                    <CoverImage site={site} aspectClass="aspect-[16/10]" />
                  </a>
                  <div className="flex flex-1 flex-col justify-between p-4">
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <a
                          href={url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="min-w-0 flex-1 no-underline text-foreground hover:underline underline-offset-4"
                        >
                          <h3 className="line-clamp-1 text-[15px] font-semibold tracking-tight">
                            {site.title || site.name}
                          </h3>
                        </a>
                        <Badge variant={site.kind === 'tool' ? 'default' : 'outline'}>
                          {site.category || (site.kind === 'tool' ? '工具' : '作品')}
                        </Badge>
                      </div>
                      <p className="mt-1.5 line-clamp-2 min-h-[2.5rem] text-xs leading-5 text-secondary">
                        {site.description || `${site.name} · 静态交互页面`}
                      </p>
                    </div>

                    <div className="mt-3 flex items-center justify-between gap-2 border-t border-border pt-2.5">
                      <span className="truncate text-[11px] text-subtle tabular-nums">
                        {fmtDate(site.updatedAt || site.createdAt)} ·{' '}
                        {fmtNumber(site.views)} 次访问
                      </span>
                      <div className="flex shrink-0 items-center gap-0.5">
                        <button
                          type="button"
                          onClick={() => toggleFavorite(site.name)}
                          aria-label={fav ? '取消收藏' : '收藏'}
                          title={fav ? '取消收藏' : '收藏'}
                          className={cn(
                            'inline-flex h-11 w-11 sm:h-8 sm:w-8 items-center justify-center rounded-md transition-colors cursor-pointer',
                            fav
                              ? 'text-foreground bg-muted'
                              : 'text-subtle hover:bg-muted hover:text-foreground',
                          )}
                        >
                          <Star
                            className={cn('h-3.5 w-3.5', fav && 'fill-current')}
                          />
                        </button>
                        {url && (
                          <button
                            type="button"
                            onClick={() => void handleCopy(site)}
                            aria-label={`复制 ${site.title || site.name} 链接`}
                            title="复制链接"
                            className="inline-flex h-11 w-11 sm:h-8 sm:w-8 items-center justify-center rounded-md text-subtle transition-colors hover:bg-muted hover:text-foreground cursor-pointer"
                          >
                            {copied ? (
                              <Check className="h-3.5 w-3.5 text-foreground" />
                            ) : (
                              <Copy className="h-3.5 w-3.5" />
                            )}
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                </article>
              )
            })}
          </div>
        ) : (
          /* Compact Tool Grid: 5 columns on xl, MikuTools-inspired 2-col hairline grid on mobile */
          <div className="overflow-hidden rounded-xl border border-border bg-surface sm:border-0 sm:bg-transparent sm:overflow-visible">
            <div className="grid grid-cols-2 gap-0 sm:grid-cols-3 sm:gap-3 lg:grid-cols-4 xl:grid-cols-5">
              {filteredSites.map((site) => {
                const url = safeURL(site.url)
                const fav = isFavorite(site.name)
                return (
                  <article
                    key={site.name}
                    className="group relative flex flex-col justify-between border-b border-border odd:border-r bg-surface p-3.5 transition-colors hover:bg-muted/40 sm:rounded-xl sm:border sm:odd:border-r sm:hover:border-foreground/25 sm:hover:bg-surface"
                  >
                    <a
                      href={url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex flex-1 flex-col no-underline text-inherit"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-border bg-muted text-secondary">
                          <KindIcon
                            kind={site.kind}
                            category={site.category}
                            className="h-4 w-4"
                          />
                        </span>
                        <ArrowUpRight className="h-3.5 w-3.5 text-subtle opacity-60 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:opacity-100" />
                      </div>
                      <h3 className="mt-3 line-clamp-1 text-sm font-semibold tracking-tight text-foreground">
                        {site.title || site.name}
                      </h3>
                      <p className="mt-1 line-clamp-2 min-h-[2.25rem] text-xs leading-[1.125rem] text-secondary">
                        {site.description || site.name}
                      </p>
                    </a>

                    <div className="mt-3 flex items-center justify-between gap-1 pt-2 border-t border-border/70">
                      <span className="truncate text-[11px] text-subtle">
                        {site.category || (site.kind === 'tool' ? '工具' : '作品')}
                      </span>
                      <button
                        type="button"
                        onClick={() => toggleFavorite(site.name)}
                        aria-label={fav ? '取消收藏' : '收藏'}
                        className={cn(
                          'inline-flex h-10 w-10 sm:h-7 sm:w-7 items-center justify-center rounded-md transition-colors cursor-pointer -mr-1.5',
                          fav
                            ? 'text-foreground'
                            : 'text-subtle hover:bg-muted hover:text-foreground',
                        )}
                      >
                        <Star
                          className={cn('h-3.5 w-3.5', fav && 'fill-current')}
                        />
                      </button>
                    </div>
                  </article>
                )
              })}
            </div>
          </div>
        )}
      </main>

      <footer className="border-t border-border">
        <div className="mx-auto flex max-w-[1280px] flex-wrap items-center justify-between gap-2 px-4 py-5 text-xs text-subtle sm:px-6">
          <span>Drop &amp; Deploy · 自托管静态档案馆</span>
          <span>按 ⌘K 随时搜索</span>
        </div>
      </footer>

      <CommandSearch
        open={cmdOpen}
        onOpenChange={setCmdOpen}
        sites={sites}
        isFavorite={isFavorite}
        theme={theme}
        onToggleTheme={toggleTheme}
        viewMode={viewMode}
        onToggleView={() =>
          handleManualViewChange(viewMode === 'gallery' ? 'compact' : 'gallery')
        }
        onSelectFilter={handleSelectFilter}
        onCopied={(title) => toast.push(`已复制「${title}」链接`)}
      />
    </div>
  )
}

function FilterPill({
  active,
  label,
  onClick,
}: {
  active: boolean
  label: string
  onClick: () => void
}) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={cn(
        'min-h-11 sm:min-h-8 shrink-0 rounded-full border px-3.5 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap',
        active
          ? 'border-primary bg-primary text-primary-foreground'
          : 'border-border bg-surface text-secondary hover:border-foreground/25 hover:text-foreground',
      )}
    >
      {label}
    </button>
  )
}
