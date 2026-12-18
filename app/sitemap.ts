import type { MetadataRoute } from 'next'
import { siteUrl } from '@/lib/utils'

const pages = [
  { path: '/', priority: 1 },
  { path: '/become-inspector', priority: 0.7 },
  { path: '/help', priority: 0.6 },
  { path: '/terms', priority: 0.3 },
  { path: '/privacy', priority: 0.3 },
]

export default function sitemap(): MetadataRoute.Sitemap {
  const base = siteUrl()
  return pages.map(({ path, priority }) => ({ url: new URL(path, base).href, priority }))
}
