import {
  ExternalLink,
  EyeOff,
  FolderKanban,
  History,
  LayoutGrid,
  List,
  LogOut,
  Moon,
  Search,
  Sparkles,
  Sun,
  Upload,
} from 'lucide-react'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { Badge } from '@/components/ui/badge'
import { BrandMark, CoverImage } from '@/components/ui/brand'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { useToast } from '@/components/ui/toast'
import {
  fetchAdminAnalytics,
  fetchAdminSites,
  fetchConfig,
  fetchSession,
  fetchTrash,
  logoutSession,
  setSignedOutHandler,
} from '@/lib/api'
import {
  cn,
  fmtDate,
  fmtNumber,
  fmtSize,
  safeURL,
  useTheme,
} from '@/lib/format'
import type { AnalyticsSummary, AppConfig, Site, TrashItem } from '@/lib/types'
import { DeployPanel } from './DeployPanel'
import { HistoryView } from './HistoryView'
import { LoginView } from './LoginView'
import { SiteDrawer } from './SiteDrawer'

type TabKey = 'overview' | 'projects' | 'history'
type SortKey = 'updated' | 'views' | 'name' | 'size'

export function AdminApp() {
  const [authState, setAuthState] = useState<'checking' | 'signed-out' | 'signed-in'>(
    'checking',
  )
  const [tab, setTab] = useState<TabKey>('overview')
  const [sites, setSites] = useState<Site[]>([])
  const [analytics, setAnalytics] = useState<AnalyticsSummary | null>(null)
  const [trash, setTrash] = useState<TrashItem[]>([])
  const [config, setConfig] = useState<AppConfig>({
    publicURL: '/',
    adminURL: '/admin/',
    contentURL: '/',
    maxUploadMB: 50,
    trashDays: 7,
  })

  const [query, setQuery] = useState('')
  const [sort, setSort] = useState<SortKey>('updated')
  const [listMode, setListMode] = useState<'table' | 'cards'>('table')
  const [selectedSite, setSelectedSite] = useState<string | null>(null)

  const { theme, toggleTheme } = useTheme()
  const toast = useToast()

  useEffect(() => {
    setSignedOutHandler(() => setAuthState('signed-out'))
  }, [])

  const loadAll = useCallback(async () => {
    try {
      const [siteList, stats, trashList, cfg] = await Promise.all([
        fetchAdminSites(),
        fetchAdminAnalytics().catch(() => null),
        fetchTrash().catch(() => []),
        fetchConfig().catch(() => null),
      ])
      setSites(siteList)
      setAnalytics(stats)
      setTrash(trashList)
      if (cfg) setConfig(cfg)
    } catch (err) {
      if ((err as { status?: number }).status !== 401) {
        toast.push(err instanceof Error ? err.message : '刷新数据失败', {
          type: 'error',
        })
      }
    }
  }, [toast])

  useEffect(() => {
    void (async () => {
      try {
        const res = await fetchSession()
        if (res.signedIn) {
          setAuthState('signed-in')
          await loadAll()
        } else {
          setAuthState('signed-out')
        }
      } catch {
        setAuthState('signed-out')
      }
    })()
  }, [loadAll])

  const existingNames = useMemo(
    () => new Set(sites.map((s) => s.name)),
    [sites],
  )
  const existingCategories = useMemo(() => {
    const set = new Set<string>()
    for (const s of sites) {
      if (s.category?.trim()) set.add(s.category.trim())
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'zh-CN'))
  }, [sites])

  const filteredSites = useMemo(() => {
    const q = query.trim().toLowerCase()
    const list = sites.filter((s) => {
      if (!q) return true
      return `${s.title} ${s.description} ${s.name} ${s.category || ''} ${s.kind}`
        .toLowerCase()
        .includes(q)
    })
    return [...list].sort((a, b) => {
      if (sort === 'views') return (b.views || 0) - (a.views || 0)
      if (sort === 'size') return (b.size || 0) - (a.size || 0)
      if (sort === 'name') {
        return (a.title || a.name).localeCompare(b.title || b.name, 'zh-CN')
      }
      return (
        new Date(b.updatedAt || b.createdAt).getTime() -
        new Date(a.updatedAt || a.createdAt).getTime()
      )
    })
  }, [sites, query, sort])

  const handleLogout = async () => {
    try {
      await logoutSession()
    } finally {
      setSelectedSite(null)
      setAuthState('signed-out')
      toast.push('已退出登录')
    }
  }

  if (authState === 'checking') {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background text-xs text-subtle">
        正在验证会话…
      </div>
    )
  }

  if (authState === 'signed-out') {
    return (
      <LoginView
        onSignedIn={() => {
          setAuthState('signed-in')
          void loadAll()
        }}
      />
    )
  }

  const publicLink =
    window.location.hostname === 'localhost' ||
    window.location.hostname === '127.0.0.1'
      ? '/'
      : safeURL(config.publicURL) || '/'

  const recent = analytics?.recentViews ?? []
  const maxRecent = Math.max(1, ...recent.map((d) => d.views))

  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col lg:flex-row">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:sticky lg:top-0 lg:flex lg:h-screen lg:w-60 lg:shrink-0 lg:flex-col lg:border-r lg:border-border lg:bg-surface">
        <div className="flex h-14 items-center gap-2.5 border-b border-border px-4">
          <BrandMark />
          <div className="min-w-0 leading-tight">
            <div className="truncate text-sm font-semibold tracking-tight">
              Drop &amp; Deploy
            </div>
            <div className="text-[11px] text-subtle">管理工作台</div>
          </div>
        </div>

        <nav className="flex-1 space-y-1 p-3" aria-label="后台导航">
          <SidebarItem
            active={tab === 'overview'}
            onClick={() => setTab('overview')}
            icon={<Upload className="h-4 w-4" />}
            label="概览与发布"
          />
          <SidebarItem
            active={tab === 'projects'}
            onClick={() => setTab('projects')}
            icon={<FolderKanban className="h-4 w-4" />}
            label="全部项目"
            count={sites.length}
          />
          <SidebarItem
            active={tab === 'history'}
            onClick={() => setTab('history')}
            icon={<History className="h-4 w-4" />}
            label="历史与回收站"
            count={trash.length > 0 ? trash.length : undefined}
          />
        </nav>

        <div className="space-y-1 border-t border-border p-3">
          <a
            href={publicLink}
            target="_blank"
            rel="noopener noreferrer"
            className="flex h-9 items-center justify-between rounded-lg px-2.5 text-xs font-medium text-secondary no-underline hover:bg-muted hover:text-foreground"
          >
            <span>打开公开档案馆</span>
            <ExternalLink className="h-3.5 w-3.5" />
          </a>
          <div className="flex items-center justify-between gap-1 pt-1">
            <Button
              variant="ghost"
              size="sm"
              onClick={toggleTheme}
              className="flex-1 justify-start"
            >
              {theme === 'dark' ? (
                <Sun className="h-3.5 w-3.5" />
              ) : (
                <Moon className="h-3.5 w-3.5" />
              )}
              {theme === 'dark' ? '浅色模式' : '深色模式'}
            </Button>
            <Button
              variant="ghost"
              size="icon"
              onClick={() => void handleLogout()}
              aria-label="退出登录"
              title="退出登录"
            >
              <LogOut className="h-3.5 w-3.5" />
            </Button>
          </div>
        </div>
      </aside>

      {/* Mobile Top Header + Tab Bar */}
      <header className="sticky top-0 z-30 border-b border-border bg-surface lg:hidden">
        <div className="flex h-14 items-center justify-between gap-2 px-4">
          <div className="flex items-center gap-2">
            <BrandMark size="sm" />
            <span className="text-sm font-semibold tracking-tight">
              Drop &amp; Deploy
            </span>
          </div>
          <div className="flex items-center gap-1">
            <a
              href={publicLink}
              target="_blank"
              rel="noopener noreferrer"
              aria-label="公开目录"
              className="inline-flex h-11 w-11 items-center justify-center rounded-lg text-secondary hover:bg-muted hover:text-foreground"
            >
              <ExternalLink className="h-4 w-4" />
            </a>
            <Button
              variant="ghost"
              size="icon"
              onClick={toggleTheme}
              aria-label="切换主题"
            >
              {theme === 'dark' ? (
                <Sun className="h-4 w-4" />
              ) : (
                <Moon className="h-4 w-4" />
              )}
            </Button>
            <Button
              variant="ghost"
              size="icon"
              onClick={() => void handleLogout()}
              aria-label="退出登录"
            >
              <LogOut className="h-4 w-4" />
            </Button>
          </div>
        </div>
        <div className="grid grid-cols-3 border-t border-border px-2 py-1">
          {(
            [
              ['overview', '概览发布'],
              ['projects', `项目 (${sites.length})`],
              ['history', `历史 (${trash.length})`],
            ] as const
          ).map(([k, label]) => (
            <button
              key={k}
              type="button"
              onClick={() => setTab(k)}
              className={cn(
                'min-h-11 rounded-md text-xs font-medium transition-colors cursor-pointer',
                tab === k
                  ? 'bg-muted text-foreground'
                  : 'text-subtle hover:text-foreground',
              )}
            >
              {label}
            </button>
          ))}
        </div>
      </header>

      {/* Main Content Area */}
      <main className="flex-1 min-w-0">
        <div className="mx-auto max-w-[1160px] px-4 py-6 sm:px-6 lg:py-8 space-y-6">
          {tab === 'overview' && (
            <>
              {/* KPI Tiles */}
              <section className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <KpiCard
                  label="在线项目"
                  value={fmtNumber(analytics?.totalSites ?? sites.length)}
                  sub={`本周更新 ${fmtNumber(analytics?.updatedThisWeek ?? 0)}`}
                />
                <KpiCard
                  label="累计访问"
                  value={fmtNumber(analytics?.totalViews ?? 0)}
                  sub={`今日 ${fmtNumber(analytics?.viewsToday ?? 0)}`}
                />
                <KpiCard
                  label="存储占用"
                  value={fmtSize(analytics?.totalBytes ?? 0)}
                  sub={`${fmtNumber(analytics?.totalFiles ?? 0)} 个文件`}
                />
                <KpiCard
                  label="回收站与历史"
                  value={fmtNumber(trash.length)}
                  sub={`保留 ${config.trashDays} 天`}
                />
              </section>

              {/* 14-day Trend */}
              {recent.length > 0 && (
                <section className="rounded-xl border border-border bg-surface p-4 sm:p-5">
                  <div className="mb-3 flex items-center justify-between gap-2">
                    <h2 className="text-sm font-semibold tracking-tight">
                      近 14 天总访问趋势
                    </h2>
                    <span className="text-xs text-subtle tabular-nums">
                      今日 {fmtNumber(analytics?.viewsToday ?? 0)} 次
                    </span>
                  </div>
                  <div className="flex h-20 items-end gap-1.5">
                    {recent.map((d) => {
                      const pct = Math.max(8, Math.round((d.views / maxRecent) * 100))
                      return (
                        <div
                          key={d.date}
                          title={`${d.date}：${d.views} 次`}
                          className="flex-1 h-full flex items-end"
                        >
                          <div
                            style={{ height: `${pct}%` }}
                            className={cn(
                              'w-full rounded-t-xs transition-colors',
                              d.views > 0
                                ? 'bg-foreground/75 hover:bg-foreground'
                                : 'bg-border',
                            )}
                          />
                        </div>
                      )
                    })}
                  </div>
                  <div className="mt-2 flex items-center justify-between text-[11px] text-subtle tabular-nums">
                    <span>{fmtDate(recent[0]?.date)}</span>
                    <span>今天</span>
                  </div>
                </section>
              )}

              {/* Deploy Form */}
              <DeployPanel
                existingNames={existingNames}
                existingCategories={existingCategories}
                maxUploadMB={config.maxUploadMB}
                onDeployed={() => void loadAll()}
              />

              {/* Quick Recent Projects Preview */}
              <section className="space-y-3">
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-semibold tracking-tight">
                    最近更新项目
                  </h2>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setTab('projects')}
                  >
                    查看全部 ({sites.length})
                  </Button>
                </div>
                <ProjectsTable
                  sites={filteredSites.slice(0, 8)}
                  onSelect={(name) => setSelectedSite(name)}
                />
              </section>
            </>
          )}

          {tab === 'projects' && (
            <section className="space-y-4">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <h1 className="text-lg font-semibold tracking-tight">
                    全部项目
                  </h1>
                  <p className="text-xs text-subtle mt-0.5 tabular-nums">
                    共 {sites.length} 个项目，点击任意项在右侧抽屉编辑资料与版本
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <div className="inline-flex rounded-lg border border-border bg-surface p-0.5">
                    <button
                      type="button"
                      aria-label="表格视图"
                      aria-pressed={listMode === 'table'}
                      onClick={() => setListMode('table')}
                      className={cn(
                        'inline-flex h-10 w-10 sm:h-8 sm:w-8 items-center justify-center rounded-md cursor-pointer',
                        listMode === 'table'
                          ? 'bg-muted text-foreground'
                          : 'text-subtle hover:text-foreground',
                      )}
                    >
                      <List className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      aria-label="卡片视图"
                      aria-pressed={listMode === 'cards'}
                      onClick={() => setListMode('cards')}
                      className={cn(
                        'inline-flex h-10 w-10 sm:h-8 sm:w-8 items-center justify-center rounded-md cursor-pointer',
                        listMode === 'cards'
                          ? 'bg-muted text-foreground'
                          : 'text-subtle hover:text-foreground',
                      )}
                    >
                      <LayoutGrid className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              </div>

              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="relative flex-1 max-w-md">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-subtle" />
                  <Input
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="搜索标题、简介、分类或站点名…"
                    className="pl-8"
                  />
                </div>
                <div className="inline-flex self-start rounded-lg border border-border bg-surface p-0.5">
                  {(
                    [
                      ['updated', '最近更新'],
                      ['views', '访问'],
                      ['name', '名称'],
                      ['size', '体积'],
                    ] as const
                  ).map(([k, label]) => (
                    <button
                      key={k}
                      type="button"
                      onClick={() => setSort(k)}
                      className={cn(
                        'min-h-10 sm:min-h-7 rounded-md px-2.5 text-xs font-medium cursor-pointer',
                        sort === k
                          ? 'bg-muted text-foreground'
                          : 'text-subtle hover:text-foreground',
                      )}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              {filteredSites.length === 0 ? (
                <div className="rounded-xl border border-border bg-surface px-6 py-14 text-center text-sm text-subtle">
                  没有匹配的项目
                </div>
              ) : listMode === 'table' ? (
                <ProjectsTable
                  sites={filteredSites}
                  onSelect={(name) => setSelectedSite(name)}
                />
              ) : (
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {filteredSites.map((s) => (
                    <button
                      key={s.name}
                      type="button"
                      onClick={() => setSelectedSite(s.name)}
                      className="group flex flex-col overflow-hidden rounded-xl border border-border bg-surface text-left transition-colors hover:border-foreground/25 cursor-pointer"
                    >
                      <CoverImage site={s} aspectClass="aspect-[16/10]" />
                      <div className="p-3.5 space-y-2 w-full">
                        <div className="flex items-center justify-between gap-2">
                          <span className="truncate text-sm font-semibold text-foreground">
                            {s.title || s.name}
                          </span>
                          <Badge variant="outline">
                            {s.kind === 'tool' ? '工具' : '作品'}
                          </Badge>
                        </div>
                        <div className="flex flex-wrap items-center gap-1.5">
                          {s.category && <Badge>{s.category}</Badge>}
                          {s.featured && <Badge variant="solid">精选</Badge>}
                          {s.hidden && <Badge variant="danger">隐藏</Badge>}
                        </div>
                        <div className="text-[11px] text-subtle tabular-nums">
                          {fmtDate(s.updatedAt || s.createdAt)} ·{' '}
                          {fmtNumber(s.views)} 次访问 · {fmtSize(s.size)}
                        </div>
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </section>
          )}

          {tab === 'history' && (
            <HistoryView
              items={trash}
              existingNames={existingNames}
              trashDays={config.trashDays}
              onChanged={() => void loadAll()}
            />
          )}
        </div>
      </main>

      <SiteDrawer
        siteName={selectedSite}
        trashDays={config.trashDays}
        existingCategories={existingCategories}
        onClose={() => setSelectedSite(null)}
        onChanged={() => void loadAll()}
      />
    </div>
  )
}

function SidebarItem({
  active,
  onClick,
  icon,
  label,
  count,
}: {
  active: boolean
  onClick: () => void
  icon: React.ReactNode
  label: string
  count?: number
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        'flex h-9 w-full items-center justify-between rounded-lg px-2.5 text-xs font-medium transition-colors cursor-pointer',
        active
          ? 'bg-muted text-foreground'
          : 'text-secondary hover:bg-muted/60 hover:text-foreground',
      )}
    >
      <span className="flex items-center gap-2.5">
        {icon}
        <span>{label}</span>
      </span>
      {count !== undefined && (
        <span className="rounded bg-surface px-1.5 py-0.5 text-[10px] text-subtle border border-border tabular-nums">
          {count}
        </span>
      )}
    </button>
  )
}

function KpiCard({
  label,
  value,
  sub,
}: {
  label: string
  value: string
  sub: string
}) {
  return (
    <div className="rounded-xl border border-border bg-surface px-4 py-3.5">
      <div className="text-[11px] font-medium text-subtle">{label}</div>
      <div className="mt-1 text-2xl font-semibold tracking-tight tabular-nums">
        {value}
      </div>
      <div className="mt-0.5 text-[11px] text-subtle tabular-nums">{sub}</div>
    </div>
  )
}

function ProjectsTable({
  sites,
  onSelect,
}: {
  sites: Site[]
  onSelect: (name: string) => void
}) {
  if (sites.length === 0) {
    return (
      <div className="rounded-xl border border-border bg-surface px-6 py-12 text-center text-sm text-subtle">
        暂无项目，请在上方发布第一个静态项目
      </div>
    )
  }

  return (
    <div className="overflow-hidden rounded-xl border border-border bg-surface">
      <div className="hidden md:grid md:grid-cols-12 gap-3 border-b border-border bg-muted/40 px-4 py-2.5 text-[11px] font-medium text-subtle">
        <div className="col-span-5">项目</div>
        <div className="col-span-2">类型 / 分类</div>
        <div className="col-span-2">状态</div>
        <div className="col-span-1 text-right">访问</div>
        <div className="col-span-2 text-right">更新时间</div>
      </div>
      <ul className="divide-y divide-border">
        {sites.map((s) => (
          <li key={s.name}>
            <button
              type="button"
              onClick={() => onSelect(s.name)}
              className="grid w-full grid-cols-1 gap-2 px-4 py-3 text-left transition-colors hover:bg-muted/40 md:grid-cols-12 md:items-center md:gap-3 cursor-pointer"
            >
              <div className="min-w-0 md:col-span-5">
                <div className="truncate text-sm font-medium text-foreground">
                  {s.title || s.name}
                </div>
                <div className="truncate text-xs text-subtle">
                  <span className="font-mono">{s.name}</span>
                  {s.description ? ` · ${s.description}` : ''}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-1.5 md:col-span-2">
                <Badge variant="outline">
                  {s.kind === 'tool' ? '工具' : '作品'}
                </Badge>
                {s.category && <Badge>{s.category}</Badge>}
              </div>

              <div className="flex flex-wrap items-center gap-1.5 md:col-span-2">
                {s.featured && (
                  <Badge variant="solid">
                    <Sparkles className="h-2.5 w-2.5" />
                    精选
                  </Badge>
                )}
                {s.hidden ? (
                  <Badge variant="danger">
                    <EyeOff className="h-2.5 w-2.5" />
                    隐藏
                  </Badge>
                ) : (
                  <Badge variant="muted">公开</Badge>
                )}
              </div>

              <div className="flex items-center justify-between text-xs text-secondary tabular-nums md:col-span-3 md:grid md:grid-cols-3 md:gap-3">
                <span className="md:text-right">{fmtNumber(s.views)} 次</span>
                <span className="text-subtle md:col-span-2 md:text-right">
                  {fmtDate(s.updatedAt || s.createdAt)}
                </span>
              </div>
            </button>
          </li>
        ))}
      </ul>
    </div>
  )
}
