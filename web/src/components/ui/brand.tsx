import {
  Box,
  Clock,
  Compass,
  Database,
  FolderKanban,
  Image,
  Keyboard,
  Layers,
  Sparkles,
  Terminal,
  Wrench,
} from 'lucide-react'
import { useState } from 'react'
import { cn } from '@/lib/format'
import type { Site, SiteKind } from '@/lib/types'

export function BrandMark({ size = 'md' }: { size?: 'sm' | 'md' | 'lg' }) {
  const cls =
    size === 'lg'
      ? 'h-10 w-10 rounded-xl text-base'
      : size === 'sm'
        ? 'h-6 w-6 rounded-md text-xs'
        : 'h-7 w-7 rounded-lg text-xs'
  return (
    <span
      aria-hidden="true"
      className={cn(
        'inline-flex shrink-0 items-center justify-center bg-primary text-primary-foreground font-bold tracking-tight select-none',
        cls,
      )}
    >
      D
    </span>
  )
}

export function KindIcon({
  kind,
  category,
  className = 'h-4 w-4',
}: {
  kind: SiteKind
  category?: string
  className?: string
}) {
  const c = (category || '').toLowerCase()
  if (c.includes('硬件') || c.includes('键盘')) {
    return <Keyboard className={className} />
  }
  if (c.includes('图像') || c.includes('像素') || c.includes('图片')) {
    return <Image className={className} />
  }
  if (c.includes('极客') || c.includes('开发') || c.includes('隐写')) {
    return <Terminal className={className} />
  }
  if (c.includes('效率') || c.includes('时间') || c.includes('时区')) {
    return <Clock className={className} />
  }
  if (c.includes('数据') || c.includes('查询') || c.includes('目录')) {
    return <Database className={className} />
  }
  if (kind === 'tool') return <Wrench className={className} />
  if (c.includes('3d') || c.includes('ar') || c.includes('模型')) {
    return <Box className={className} />
  }
  if (c.includes('地图') || c.includes('舆图') || c.includes('地理')) {
    return <Compass className={className} />
  }
  if (c.includes('实验') || c.includes('视觉') || c.includes('展品')) {
    return <Sparkles className={className} />
  }
  if (c.includes('项目')) {
    return <FolderKanban className={className} />
  }
  return <Layers className={className} />
}

export function CoverImage({
  site,
  aspectClass = 'aspect-[16/10]',
  className,
}: {
  site: Site
  aspectClass?: string
  className?: string
}) {
  const [failed, setFailed] = useState(false)
  const initial = (site.title || site.name || 'D').trim().slice(0, 1).toUpperCase()
  const showImg = Boolean(site.cover) && !failed

  return (
    <div
      className={cn(
        'relative w-full overflow-hidden bg-muted',
        aspectClass,
        className,
      )}
    >
      {showImg ? (
        <img
          src={site.cover}
          alt={site.title || site.name}
          loading="lazy"
          decoding="async"
          onError={() => setFailed(true)}
          className="h-full w-full object-cover transition-transform duration-300 ease-out group-hover:scale-[1.03]"
        />
      ) : (
        <div className="flex h-full w-full flex-col items-center justify-center gap-2 text-subtle select-none">
          <span className="text-3xl font-semibold tracking-tight opacity-45">
            {initial}
          </span>
          <span className="text-[11px] font-mono opacity-50">{site.name}</span>
        </div>
      )}
      {site.coverPending && (
        <div className="absolute inset-0 flex items-center justify-center bg-black/35 text-xs font-medium text-white">
          正在生成封面…
        </div>
      )}
    </div>
  )
}
