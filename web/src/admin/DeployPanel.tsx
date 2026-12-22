import { FileArchive, Upload, X } from 'lucide-react'
import { useMemo, useRef, useState, type DragEvent, type FormEvent } from 'react'
import { Button } from '@/components/ui/button'
import { Input, Textarea } from '@/components/ui/input'
import { Switch } from '@/components/ui/switch'
import { useToast } from '@/components/ui/toast'
import { uploadSiteForm } from '@/lib/api'
import { cn, fmtSize, slugify } from '@/lib/format'
import type { Site, SiteKind } from '@/lib/types'

interface DeployPanelProps {
  existingNames: Set<string>
  existingCategories: string[]
  maxUploadMB: number
  onDeployed: (site: Site) => void
}

export function DeployPanel({
  existingNames,
  existingCategories,
  maxUploadMB,
  onDeployed,
}: DeployPanelProps) {
  const fileRef = useRef<HTMLInputElement>(null)
  const jobRef = useRef<{ abort: () => void } | null>(null)
  const toast = useToast()

  const [dragging, setDragging] = useState(false)
  const [file, setFile] = useState<File | null>(null)
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [name, setName] = useState('')
  const [kind, setKind] = useState<SiteKind>('work')
  const [category, setCategory] = useState('')
  const [featured, setFeatured] = useState(false)
  const [hidden, setHidden] = useState(false)
  const [overwrite, setOverwrite] = useState(false)
  const [progress, setProgress] = useState<number | null>(null)

  const resolvedSlug = useMemo(() => slugify(name), [name])
  const willOverwrite = Boolean(resolvedSlug && existingNames.has(resolvedSlug))

  const reset = () => {
    jobRef.current?.abort()
    jobRef.current = null
    setFile(null)
    setTitle('')
    setDescription('')
    setName('')
    setKind('work')
    setCategory('')
    setFeatured(false)
    setHidden(false)
    setOverwrite(false)
    setProgress(null)
    if (fileRef.current) fileRef.current.value = ''
  }

  const acceptFile = (picked: File | undefined) => {
    if (!picked) return
    if (!/\.(html?|zip)$/i.test(picked.name)) {
      toast.push('仅支持 .html、.htm 或包含 index.html 的 .zip 文件', {
        type: 'error',
      })
      return
    }
    if (picked.size > maxUploadMB * 1024 * 1024) {
      toast.push(`文件超过 ${maxUploadMB} MB 上限`, { type: 'error' })
      return
    }
    setFile(picked)
    const base = picked.name.replace(/\.(html?|zip)$/i, '')
    if (!title) setTitle(base)
    if (!name) setName(slugify(base))
    setOverwrite(false)
  }

  const onDrop = (e: DragEvent) => {
    e.preventDefault()
    setDragging(false)
    acceptFile(e.dataTransfer.files[0])
  }

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    if (!file) return
    if (willOverwrite && !overwrite) {
      toast.push('同名站点已存在，请先勾选「替换已有版本」或修改站点名', {
        type: 'error',
      })
      return
    }

    const form = new FormData()
    form.append('file', file)
    if (name.trim()) form.append('name', name.trim())
    if (title.trim()) form.append('title', title.trim())
    if (description.trim()) form.append('description', description.trim())
    form.append('kind', kind)
    if (category.trim()) form.append('category', category.trim())
    form.append('featured', featured ? 'true' : 'false')
    form.append('hidden', hidden ? 'true' : 'false')
    form.append('overwrite', overwrite ? 'true' : 'false')

    setProgress(0)
    const job = uploadSiteForm(form, (ratio) => setProgress(ratio))
    jobRef.current = job
    try {
      const created = await job.done
      toast.push(`已发布「${created.title || created.name}」`)
      reset()
      onDeployed(created)
    } catch (err) {
      if ((err as { status?: number }).status !== -1) {
        toast.push(err instanceof Error ? err.message : '发布失败', {
          type: 'error',
        })
      }
      setProgress(null)
    } finally {
      jobRef.current = null
    }
  }

  return (
    <section
      aria-labelledby="deploy-heading"
      className="rounded-xl border border-border bg-surface p-4 sm:p-5"
    >
      <div className="mb-3.5 flex items-center justify-between gap-2">
        <div>
          <h2 id="deploy-heading" className="text-sm font-semibold tracking-tight">
            发布新项目
          </h2>
          <p className="text-xs text-subtle mt-0.5">
            拖入单文件 HTML 或包含 index.html 的 ZIP（上限 {maxUploadMB} MB）
          </p>
        </div>
        {file && (
          <Button variant="ghost" size="sm" onClick={reset}>
            <X className="h-3.5 w-3.5" />
            清除
          </Button>
        )}
      </div>

      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        <input
          ref={fileRef}
          type="file"
          accept=".html,.htm,.zip"
          className="hidden"
          onChange={(e) => acceptFile(e.target.files?.[0])}
        />

        <button
          type="button"
          onClick={() => fileRef.current?.click()}
          onDragOver={(e) => {
            e.preventDefault()
            setDragging(true)
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={onDrop}
          className={cn(
            'flex w-full flex-col items-center justify-center gap-2 rounded-lg border border-dashed px-4 py-7 text-center transition-colors cursor-pointer',
            dragging
              ? 'border-primary bg-muted'
              : 'border-border bg-muted/40 hover:border-foreground/30 hover:bg-muted/70',
          )}
        >
          <span className="flex h-10 w-10 items-center justify-center rounded-full border border-border bg-surface text-secondary">
            {file ? (
              <FileArchive className="h-4 w-4" />
            ) : (
              <Upload className="h-4 w-4" />
            )}
          </span>
          {file ? (
            <div>
              <div className="text-sm font-medium text-foreground">
                {file.name}
              </div>
              <div className="mt-0.5 text-xs text-subtle tabular-nums">
                {fmtSize(file.size)} · 点击可重新选择文件
              </div>
            </div>
          ) : (
            <div>
              <div className="text-sm font-medium text-foreground">
                拖入文件到此处，或点击选择
              </div>
              <div className="mt-0.5 text-xs text-subtle">
                支持 .html / .htm / .zip
              </div>
            </div>
          )}
        </button>

        {file && (
          <div className="space-y-4 border-t border-border pt-4">
            <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2">
              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-secondary">
                  标题
                </label>
                <Input
                  value={title}
                  maxLength={120}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="显示在公开目录中的标题"
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-secondary">
                  站点名（URL Slug）
                </label>
                <Input
                  value={name}
                  maxLength={63}
                  autoComplete="off"
                  spellCheck={false}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="留空按文件名自动生成"
                />
                {resolvedSlug && (
                  <p className="text-[11px] font-mono text-subtle">
                    /s/{resolvedSlug}/
                  </p>
                )}
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-secondary">
                  项目类型
                </label>
                <div className="inline-flex rounded-lg border border-border bg-muted/50 p-0.5">
                  {(
                    [
                      ['work', '作品 (work)'],
                      ['tool', '工具 (tool)'],
                    ] as const
                  ).map(([k, label]) => (
                    <button
                      key={k}
                      type="button"
                      onClick={() => setKind(k)}
                      className={cn(
                        'min-h-10 sm:min-h-8 rounded-md px-3 text-xs font-medium transition-colors cursor-pointer',
                        kind === k
                          ? 'bg-surface text-foreground shadow-xs'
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
                  分类（可选）
                </label>
                <Input
                  value={category}
                  maxLength={32}
                  onChange={(e) => setCategory(e.target.value)}
                  placeholder="例如：视觉展品、效率工具、图像工具"
                  list="deploy-category-list"
                />
                <datalist id="deploy-category-list">
                  {existingCategories.map((c) => (
                    <option key={c} value={c} />
                  ))}
                </datalist>
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-secondary">
                简介（可选）
              </label>
              <Textarea
                rows={2}
                maxLength={400}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="一两句话说明这个项目"
              />
            </div>

            <div className="flex flex-wrap items-center gap-6 rounded-lg border border-border bg-muted/30 px-3.5 py-2.5">
              <label className="flex items-center gap-2.5 text-xs text-foreground cursor-pointer">
                <Switch checked={featured} onCheckedChange={setFeatured} />
                <span>精选置顶（首页 Bento 区）</span>
              </label>
              <label className="flex items-center gap-2.5 text-xs text-foreground cursor-pointer">
                <Switch checked={hidden} onCheckedChange={setHidden} />
                <span>从公开目录隐藏（直链仍可访问）</span>
              </label>
            </div>

            {willOverwrite && (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-500/30 bg-amber-500/10 px-3.5 py-2.5 text-xs">
                <span>
                  站点 <strong className="font-mono">{resolvedSlug}</strong>{' '}
                  已存在，覆盖后旧版本会保留在历史记录中。
                </span>
                <label className="flex items-center gap-2 font-medium cursor-pointer">
                  <input
                    type="checkbox"
                    checked={overwrite}
                    onChange={(e) => setOverwrite(e.target.checked)}
                    className="h-4 w-4"
                  />
                  替换已有版本
                </label>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <span className="text-xs text-subtle tabular-nums">
                {progress !== null
                  ? progress < 1
                    ? `正在上传 ${Math.round(progress * 100)}%…`
                    : '正在解压并发布…'
                  : '发布后将自动排队生成封面图'}
              </span>
              <div className="flex items-center gap-2">
                {progress !== null ? (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => jobRef.current?.abort()}
                  >
                    取消上传
                  </Button>
                ) : (
                  <Button variant="ghost" size="sm" onClick={reset}>
                    取消
                  </Button>
                )}
                <Button
                  type="submit"
                  variant="primary"
                  disabled={progress !== null || (willOverwrite && !overwrite)}
                >
                  {progress !== null ? '发布中…' : '立即发布'}
                </Button>
              </div>
            </div>
          </div>
        )}
      </form>
    </section>
  )
}
