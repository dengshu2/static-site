import type {
  AnalyticsSummary,
  AppConfig,
  Site,
  SiteDetail,
  SiteMetadataPatch,
  TrashItem,
} from './types'

export class ApiError extends Error {
  status: number
  constructor(message: string, status: number) {
    super(message)
    this.status = status
  }
}

let onSignedOut: () => void = () => {}

export function setSignedOutHandler(fn: () => void) {
  onSignedOut = fn
}

export async function apiRequest<T>(
  path: string,
  options: { method?: string; body?: unknown } = {},
): Promise<T> {
  const { method = 'GET', body } = options
  let res: Response
  try {
    res = await fetch(path, {
      method,
      cache: 'no-store',
      credentials: 'same-origin',
      headers: body === undefined ? {} : { 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
    })
  } catch {
    throw new ApiError('网络连接失败，请检查网络后重试', 0)
  }

  if (res.status === 401 && path !== '/api/session') {
    onSignedOut()
    throw new ApiError('登录已过期，请重新登录', 401)
  }

  if (!res.ok) {
    let message = `请求失败（${res.status}）`
    try {
      const data = (await res.json()) as { error?: string }
      if (data.error) message = data.error
    } catch {
      // ignore non-JSON body
    }
    throw new ApiError(message, res.status)
  }

  if (res.status === 204) {
    return null as T
  }
  return (await res.json()) as T
}

export function fetchPublicSites(): Promise<Site[]> {
  return apiRequest<Site[]>('/api/sites?scope=public')
}

export function fetchPublicAnalytics(): Promise<AnalyticsSummary> {
  return apiRequest<AnalyticsSummary>('/api/analytics?scope=public')
}

export function fetchAdminSites(): Promise<Site[]> {
  return apiRequest<Site[]>('/api/sites')
}

export function fetchAdminAnalytics(): Promise<AnalyticsSummary> {
  return apiRequest<AnalyticsSummary>('/api/analytics')
}

export function fetchConfig(): Promise<AppConfig> {
  return apiRequest<AppConfig>('/api/config')
}

export function fetchSession(): Promise<{ signedIn: boolean }> {
  return apiRequest<{ signedIn: boolean }>('/api/session')
}

export function loginSession(token: string): Promise<{ ok?: boolean }> {
  return apiRequest('/api/session', { method: 'POST', body: { token } })
}

export function logoutSession(): Promise<null> {
  return apiRequest('/api/session', { method: 'DELETE' })
}

export function fetchSiteDetail(name: string): Promise<SiteDetail> {
  return apiRequest<SiteDetail>(`/api/sites/${encodeURIComponent(name)}`)
}

export function patchSiteMetadata(
  name: string,
  patch: SiteMetadataPatch,
): Promise<Site> {
  return apiRequest<Site>(`/api/sites/${encodeURIComponent(name)}`, {
    method: 'PATCH',
    body: patch,
  })
}

export function retakeSiteCover(name: string): Promise<unknown> {
  return apiRequest(`/api/sites/${encodeURIComponent(name)}/cover`, {
    method: 'POST',
  })
}

export function deleteSite(name: string): Promise<{ trashId: string }> {
  return apiRequest<{ trashId: string }>(
    `/api/sites/${encodeURIComponent(name)}`,
    { method: 'DELETE' },
  )
}

export function fetchTrash(): Promise<TrashItem[]> {
  return apiRequest<TrashItem[]>('/api/trash')
}

export function restoreTrash(
  id: string,
  replace = false,
): Promise<Site> {
  const suffix = replace ? '?replace=1' : ''
  return apiRequest<Site>(
    `/api/trash/${encodeURIComponent(id)}/restore${suffix}`,
    { method: 'POST' },
  )
}

export function purgeTrash(id: string): Promise<null> {
  return apiRequest<null>(`/api/trash/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  })
}

export function uploadSiteForm(
  form: FormData,
  onProgress: (ratio: number) => void,
): { done: Promise<Site>; abort: () => void } {
  const xhr = new XMLHttpRequest()
  const done = new Promise<Site>((resolve, reject) => {
    xhr.open('POST', '/api/upload')
    xhr.upload.addEventListener('progress', (e) => {
      if (e.lengthComputable && e.total > 0) {
        onProgress(e.loaded / e.total)
      }
    })
    xhr.addEventListener('load', () => {
      let body: Record<string, unknown> = {}
      try {
        body = JSON.parse(xhr.responseText) as Record<string, unknown>
      } catch {
        // ignore
      }
      if (xhr.status === 201) {
        resolve(body as unknown as Site)
        return
      }
      if (xhr.status === 401) {
        onSignedOut()
      }
      reject(
        new ApiError(
          (typeof body.error === 'string' && body.error) ||
            `上传失败（${xhr.status}）`,
          xhr.status,
        ),
      )
    })
    xhr.addEventListener('error', () =>
      reject(new ApiError('网络错误，上传没有完成', 0)),
    )
    xhr.addEventListener('abort', () => reject(new ApiError('已取消上传', -1)))
    xhr.send(form)
  })
  return { done, abort: () => xhr.abort() }
}
