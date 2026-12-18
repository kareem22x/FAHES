import type { MetadataRoute } from 'next'
import { siteUrl } from '@/lib/utils'

/** Public pages are open to search engines; account areas and demos are not. */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: '*',
      allow: '/',
      disallow: [
        '/admin', '/dashboard', '/inspector/', '/account', '/requests', '/support',
        '/client', '/auth', '/api/', '/verify-', '/offline',
      ],
    },
    sitemap: `${siteUrl()}/sitemap.xml`,
  }
}
