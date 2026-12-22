export type SiteKind = 'work' | 'tool'

export interface Site {
  name: string
  title: string
  description: string
  kind: SiteKind
  category?: string
  featured?: boolean
  hidden?: boolean
  url: string
  cover?: string
  coverPending?: boolean
  files?: number
  size?: number
  views: number
  createdAt: string
  updatedAt: string
  lastViewedAt?: string
}

export interface AnalyticsDay {
  date: string
  views: number
}

export interface AnalyticsSummary {
  totalSites: number
  totalFiles: number
  totalBytes: number
  totalViews: number
  viewsToday: number
  updatedThisWeek: number
  recentViews: AnalyticsDay[]
  generatedAt: string
}

export interface TrashItem {
  id: string
  site: Site
  deletedAt: string
  reason: 'overwritten' | 'deleted' | string
}

export interface SiteDetail {
  site: Site
  daily: AnalyticsDay[]
  versions: TrashItem[]
}

export interface AppConfig {
  publicURL: string
  adminURL: string
  contentURL: string
  maxUploadMB: number
  trashDays: number
}

export interface SiteMetadataPatch {
  title?: string
  description?: string
  kind?: SiteKind
  category?: string
  featured?: boolean
  hidden?: boolean
}
