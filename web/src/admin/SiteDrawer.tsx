import {
  Camera,
  Check,
  Copy,
  ExternalLink,
  RotateCcw,
  Trash2,
  Upload,
} from 'lucide-react'
import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react'
import { Badge } from '@/components/ui/badge'
import { CoverImage } from '@/components/ui/brand'
import { Button } from '@/components/ui/button'
import { Input, Textarea } from '@/components/ui/input'
import { Sheet, SheetContent } from '@/components/ui/sheet'
import { Switch } from '@/components/ui/switch'
import { useToast } from '@/components/ui/toast'
import {
  deleteSite,
  fetchSiteDetail,
  patchSiteMetadata,
  restoreTrash,
  retakeSiteCover,
  uploadSiteForm,
} from '@/lib/api'
import {
  cn,
  copyToClipboard,
  fmtDate,
  fmtNumber,
  fmtSize,
  safeURL,
} from '@/lib/format'
import type { SiteDetail, SiteKind, TrashItem } from '@/lib/types'

interface SiteDrawerProps {
  siteName: string | null
  trashDays: number
  existingCategories: string[]
  onClose: () => void
  onChanged: () => void
}

export function SiteDrawer({
  siteName,
  trashDays,
  existingCategories,
  onClose,
  onChanged,
}: SiteDrawerProps) {
  const [detail, setDetail] = useState<SiteDetail | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [kind, setKind] = useState<SiteKind>('work')
  const [category, setCategory] = useState('')
  const [featured, setFeatured] = useState(false)
  const [hidden, setHidden] = useState(false)
  const [saving, setSaving] = useState(false)

  const [copied, setCopied] = useState(false)
  const [retaking, setRetaking] = useState(false)
  const [uploadingRatio, setUploadingRatio] = useState<number | null>(null)
  const [armedRestoreId, setArmedRestoreId] = useState<string | null>(null)
  const [armedDelete, setArmedDelete] = useState(false)

  const fileInputRef = useRef<HTMLInputElement>(null)
  const pollTimer = useRef<number | null>(null)
  const toast = useToast()

  const syncForm = (d: SiteDetail) => {
    setTitle(d.site.title || '')
    setDescription(d.site.description || '')
    setKind(d.site.kind === 'tool' ? 'tool' : 'work')
    setCategory(d.site.category || '')
    setFeatured(Boolean(d.site.featured))
    setHidden(Boolean(d.site.hidden))
  }

  const load = useCallback(
    async (name: string, quiet = false) => {
      if (pollTimer.current) {
        window.clearTimeout(pollTimer.current)
        pollTimer.current = null
      }
      if (!quiet) {
        setLoading(true)
        setError(null)
      }
      try {
        const d = await fetchSiteDetail(name)
        setDetail(d)
        if (!quiet) syncForm(d)
        if (d.site.coverPending) {
          pollTimer.current = window.setTimeout(() => void load(name, true), 3000)
        }
      } catch (err) {
        if (!quiet) {
          setError(err instanceof Error ? err.message : '加载项目详情失败')
        }
      } finally {
        if (!quiet) setLoading(false)
      }
    },
    [],
  )

  useEffect(() => {
    setArmedRestoreId(null)
    setArmedDelete(false)
    if (siteName) {
      void load(siteName)
    } else {
      setDetail(null)
    }
    return () => {
      if (pollTimer.current) window.clearTimeout(pollTimer.current)
    }
  }, [siteName, load])

  const s = detail?.site
  const isDirty = Boolean(
    s &&
      (title.trim() !== (s.title || '') ||
        description.trim() !== (s.description || '') ||
        kind !== (s.kind === 'tool' ? 'tool' : 'work') ||
        category.trim() !== (s.category || '') ||
        featured !== Boolean(s.featured) ||
        hidden !== Boolean(s.hidden)),
  )

  const handleSave = async (e: FormEvent) => {
    e.preventDefault()
    if (!s || !isDirty) return
    setSaving(true)
    try {
      await patchSiteMetadata(s.name, {
        title: title.trim(),
        description: description.trim(),
        kind,
        category: category.trim(),
        featured,
        hidden,
      })
      toast.push('项目资料已保存')
      onChanged()
      await load(s.name)
    } catch (err) {
      toast.push(err instanceof Error ? err.message : '保存失败', {
        type: 'error',
      })
    } finally {
      setSaving(false)
    }
  }

  const handleRetake = async () => {
    if (!s) return
    setRetaking(true)
    try {
      await retakeSiteCover(s.name)
      toast.push('已触发重新截图，几秒后自动刷新')
      await load(s.name, true)
    } catch (err) {
      toast.push(err instanceof Error ? err.message : '触发截图失败', {
        type: 'error',
      })
    } finally {
      setRetaking(false)
    }
  }

  const handleReplaceFile = async (picked: File | undefined) => {
    if (!s || !picked) return
    if (!/\.(html?|zip)$/i.test(picked.name)) {
      toast.push('只支持 .html、.htm 或 .zip 文件', { type: 'error' })
      return
    }
    const form = new FormData()
    form.append('name', s.name)
    form.append('overwrite', 'true')
    form.append('file', picked)
    setUploadingRatio(0)
    const job = uploadSiteForm(form, (r) => setUploadingRatio(r))
    try {
      await job.done
      toast.push(`已上传新版本，旧版本保留 ${trashDays} 天`)
      onChanged()
      await load(s.name)
    } catch (err) {
      toast.push(err instanceof Error ? err.message : '上传新版本失败', {
        type: 'error',
      })
    } finally {
      setUploadingRatio(null)
      if (fileInputRef.current) fileInputRef.current.value = ''
    }
  }

  const handleRestoreVersion = async (item: TrashItem) => {
    if (armedRestoreId !== item.id) {
      setArmedRestoreId(item.id)
      window.setTimeout(() => {
        setArmedRestoreId((cur) => (cur === item.id ? null : cur))
      }, 3500)
      return
    }
    setArmedRestoreId(null)
    try {
      await restoreTrash(item.id, true)
      toast.push('已恢复该历史版本（当前版本已备份到历史）')
      onChanged()
      if (s) await load(s.name)
    } catch (err) {
      toast.push(err instanceof Error ? err.message : '恢复失败', {
        type: 'error',
      })
    }
  }

  const handleDelete = async () => {
    if (!s) return
    if (!armedDelete) {
      setArmedDelete(true)
      window.setTimeout(() => setArmedDelete(false), 3500)
      return
    }
    setArmedDelete(false)
    try {
      const res = await deleteSite(s.name)
      onClose()
      onChanged()
      toast.push(`已移入回收站「${s.title || s.name}」`, {
        duration: 6000,
        action: {
          label: '撤销',
          onClick: async () => {
            try {
              await restoreTrash(res.trashId, false)
              toast.push('已撤销删除')
              onChanged()
            } catch (err) {
              toast.push(err instanceof Error ? err.message : '撤销失败', {
                type: 'error',
              })
            }
          },
        },
      })
    } catch (err) {
      toast.push(err instanceof Error ? err.message : '删除失败', {
        type: 'error',
      })
    }
  }

  const url = safeURL(s?.url)
  const daily = detail?.daily ?? []
  const maxDaily = Math.max(1, ...daily.map((d) => d.views))
  const monthViews = daily.reduce((sum, d) => sum + d.views, 0)

  return (
    <Sheet open={Boolean(siteName)} onOpenChange={(open) => !open && onClose()}>
      <SheetContent
        title={s ? s.title || s.name : '项目详情'}
        description={s ? `/s/${s.name}/` : undefined}
      >
        {loading ? (
          <div className="space-y-4">
            <div className="aspect-[16/10] animate-pulse rounded-xl bg-muted" />
            <div className="h-9 animate-pulse rounded-lg bg-muted" />
            <div className="h-24 animate-pulse rounded-lg bg-muted" />
          </div>
        ) : error || !s ? (
          <div className="rounded-xl border border-border bg-muted/40 p-6 text-center text-sm text-secondary">
            {error || '无法加载项目详情'}
          </div>
        ) : (
          <div className="space-y-6">
            {/* Cover & Quick Actions */}
            <div className="space-y-3">
              <div className="overflow-hidden rounded-xl border border-border">
                <CoverImage site={s} aspectClass="aspect-[16/10]" />
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {url && (
                  <a
                    href={url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-10 sm:min-h-8 items-center gap-1.5 rounded-lg border border-border bg-surface px-3 text-xs font-medium text-foreground no-underline hover:bg-muted"
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                    打开站点
                  </a>
                )}
                {url && (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={async () => {
                      if (await copyToClipboard(url)) {
                        setCopied(true)
                        toast.push('已复制链接')
                        window.setTimeout(() => setCopied(false), 1600)
                      }
                    }}
                  >
                    {copied ? (
                      <Check className="h-3.5 w-3.5" />
                    ) : (
                      <Copy className="h-3.5 w-3.5" />
                    )}
                    复制链接
                  </Button>
                )}
                <Button
                  variant="outline"
                  size="sm"
                  disabled={retaking || s.coverPending}
                  onClick={() => void handleRetake()}
                >
                  <Camera className="h-3.5 w-3.5" />
                  {s.coverPending ? '截图中…' : '重新截图'}
                </Button>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".html,.htm,.zip"
                  className="hidden"
                  onChange={(e) => void handleReplaceFile(e.target.files?.[0])}
                />
                <Button
                  variant="outline"
                  size="sm"
                  disabled={uploadingRatio !== null}
                  onClick={() => fileInputRef.current?.click()}
                >
                  <Upload className="h-3.5 w-3.5" />
                  {uploadingRatio !== null
                    ? `上传中 ${Math.round(uploadingRatio * 100)}%`
                    : '上传新版本'}
                </Button>
              </div>
            </div>

            {/* Metadata Form (including 4 v2 fields) */}
            <form
              onSubmit={handleSave}
              className="space-y-4 rounded-xl border border-border bg-muted/25 p-4"
            >
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-subtle">
                  项目资料与展示属性
                </h3>
                {isDirty && <Badge variant="solid">未保存</Badge>}
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-secondary">
                  标题
                </label>
                <Input
                  value={title}
                  maxLength={120}
                  onChange={(e) => setTitle(e.target.value)}
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-secondary">
                  简介
                </label>
                <Textarea
                  rows={2}
                  maxLength={400}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="一两句话说明这个项目"
                />
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-secondary">
                    项目类型
                  </label>
                  <div className="inline-flex w-full rounded-lg border border-border bg-surface p-0.5">
                    {(
                      [
                        ['work', '作品'],
                        ['tool', '工具'],
                      ] as const
                    ).map(([k, label]) => (
                      <button
                        key={k}
                        type="button"
                        onClick={() => setKind(k)}
                        className={cn(
                          'flex-1 min-h-10 sm:min-h-8 rounded-md text-xs font-medium transition-colors cursor-pointer',
                          kind === k
                            ? 'bg-primary text-primary-foreground'
                            : 'text-subtle hover:text-foreground',
                        )}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-secondary">
                    分类
                  </label>
                  <Input
                    value={category}
                    maxLength={32}
                    onChange={(e) => setCategory(e.target.value)}
                    placeholder="如：视觉展品、效率工具"
                    list="drawer-category-list"
                  />
                  <datalist id="drawer-category-list">
                    {existingCategories.map((c) => (
                      <option key={c} value={c} />
                    ))}
                  </datalist>
                </div>
              </div>

              <div className="space-y-2.5 border-t border-border pt-3">
                <label className="flex items-center justify-between gap-3 text-xs cursor-pointer">
                  <span>
                    <span className="block font-medium text-foreground">
                      精选置顶
                    </span>
                    <span className="text-[11px] text-subtle">
                      展示在公开档案馆首屏 Bento 精选区（最多 3 项）
                    </span>
                  </span>
                  <Switch checked={featured} onCheckedChange={setFeatured} />
                </label>

                <label className="flex items-center justify-between gap-3 text-xs cursor-pointer">
                  <span>
                    <span className="block font-medium text-foreground">
                      从公开目录隐藏
                    </span>
                    <span className="text-[11px] text-subtle">
                      仅从公开列表隐藏，直链仍可访问（不替代访问鉴权）
                    </span>
                  </span>
                  <Switch checked={hidden} onCheckedChange={setHidden} />
                </label>
              </div>

              <div className="flex justify-end pt-1">
                <Button
                  type="submit"
                  variant="primary"
                  size="sm"
                  disabled={!isDirty || saving}
                >
                  {saving ? '保存中…' : '保存更改'}
                </Button>
              </div>
            </form>

            {/* 30-day Views Sparkline */}
            {daily.length > 0 && (
              <section className="space-y-2.5 rounded-xl border border-border bg-surface p-4">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-subtle">
                    近 30 天访问
                  </h3>
                  <span className="text-xs text-secondary tabular-nums">
                    近 30 天 {fmtNumber(monthViews)} · 累计 {fmtNumber(s.views)}
                  </span>
                </div>
                <div
                  className="flex h-20 items-end gap-1 pt-2"
                  role="img"
                  aria-label={`近 30 天共 ${monthViews} 次访问`}
                >
                  {daily.map((d) => {
                    const pct = Math.max(6, Math.round((d.views / maxDaily) * 100))
                    return (
                      <div
                        key={d.date}
                        title={`${d.date}：${d.views} 次`}
                        className="flex-1 h-full flex items-end"
                      >
                        <div
                          style={{ height: `${pct}%` }}
                          className={cn(
                            'w-full rounded-t-[2px] transition-opacity',
                            d.views > 0
                              ? 'bg-foreground/75 hover:bg-foreground'
                              : 'bg-border',
                          )}
                        />
                      </div>
                    )
                  })}
                </div>
                <div className="flex items-center justify-between text-[11px] text-subtle tabular-nums">
                  <span>{fmtDate(daily[0]?.date)}</span>
                  <span>今天</span>
                </div>
              </section>
            )}

            {/* Facts */}
            <section className="rounded-xl border border-border bg-surface p-4">
              <h3 className="mb-3 text-xs font-semibold uppercase tracking-wider text-subtle">
                技术信息
              </h3>
              <dl className="grid grid-cols-2 gap-y-2.5 text-xs">
                <dt className="text-subtle">站点名</dt>
                <dd className="font-mono text-right text-foreground">{s.name}</dd>
                <dt className="text-subtle">文件与体积</dt>
                <dd className="text-right text-foreground tabular-nums">
                  {fmtNumber(s.files)} 个 · {fmtSize(s.size)}
                </dd>
                <dt className="text-subtle">首次发布</dt>
                <dd className="text-right text-foreground tabular-nums">
                  {fmtDate(s.createdAt, true)}
                </dd>
                <dt className="text-subtle">最近更新</dt>
                <dd className="text-right text-foreground tabular-nums">
                  {fmtDate(s.updatedAt, true)}
                </dd>
                <dt className="text-subtle">最近访问</dt>
                <dd className="text-right text-foreground tabular-nums">
                  {s.lastViewedAt ? fmtDate(s.lastViewedAt, true) : '暂无'}
                </dd>
              </dl>
            </section>

            {/* Versions */}
            <section className="space-y-2.5">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-subtle">
                  历史版本
                </h3>
                <span className="text-[11px] text-subtle">
                  保留 {trashDays} 天
                </span>
              </div>
              {detail.versions.length === 0 ? (
                <p className="rounded-lg border border-border bg-muted/25 px-3.5 py-4 text-xs text-subtle">
                  暂无历史版本。覆盖发布新版本后，旧版本会自动保留在此处。
                </p>
              ) : (
                <ul className="divide-y divide-border rounded-xl border border-border bg-surface">
                  {detail.versions.map((v) => (
                    <li
                      key={v.id}
                      className="flex items-center justify-between gap-3 px-3.5 py-3"
                    >
                      <div className="min-w-0">
                        <div className="truncate text-xs font-medium text-foreground">
                          {v.reason === 'overwritten' ? '被替换的版本' : '删除前的版本'}{' '}
                          · {fmtDate(v.deletedAt, true)}
                        </div>
                        <div className="mt-0.5 truncate text-[11px] text-subtle tabular-nums">
                          {v.site.title || v.site.name} · {fmtNumber(v.site.files)}{' '}
                          文件 · {fmtSize(v.site.size)}
                        </div>
                      </div>
                      <Button
                        variant={armedRestoreId === v.id ? 'danger' : 'outline'}
                        size="sm"
                        onClick={() => void handleRestoreVersion(v)}
                      >
                        <RotateCcw className="h-3.5 w-3.5" />
                        {armedRestoreId === v.id ? '确认替换' : '恢复'}
                      </Button>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            {/* Danger Zone */}
            <div className="flex items-center justify-between rounded-xl border border-danger/25 bg-danger-soft/50 px-4 py-3">
              <div className="text-xs">
                <div className="font-medium text-danger">移入回收站</div>
                <div className="text-[11px] text-subtle">
                  删除后仍可在 {trashDays} 天内一键恢复
                </div>
              </div>
              <Button variant="danger" size="sm" onClick={() => void handleDelete()}>
                <Trash2 className="h-3.5 w-3.5" />
                {armedDelete ? '再点一次确认' : '删除项目'}
              </Button>
            </div>
          </div>
        )}
      </SheetContent>
    </Sheet>
  )
}
