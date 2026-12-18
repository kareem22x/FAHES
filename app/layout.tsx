import { ClerkProvider } from '@clerk/nextjs'
import { arSA, enUS } from '@clerk/localizations'

import { ThemeProvider } from 'next-themes'
import { Toaster } from 'sonner'
import { Analytics } from '@vercel/analytics/next'
import type { Metadata, Viewport } from 'next'
import { IBM_Plex_Sans_Arabic } from 'next/font/google'
import MotionProvider from '@/components/motion-provider'
import ScrollReveal from '@/components/scroll-reveal'
import PageTransition from '@/components/page-transition'
import { PwaRegister } from '@/components/pwa-register'
import I18nRuntime from '@/components/i18n-runtime'
import { I18nProvider } from '@/lib/i18n/client'
import { dirOf, type Locale } from '@/lib/i18n/config'
import { getLocale } from '@/lib/i18n/server'
import { siteUrl } from '@/lib/utils'
import './globals.css'
import './refresh.css'
import './design-system.css'
import './site-v2.css'
import './admin-theme.css'
import './public-theme.css'
import './report-theme.css'
import './app-theme.css'
import 'swiper/css'
import 'yet-another-react-lightbox/styles.css'

// Clerk's dev instance is named «my-project»; keep every screen in the product's voice.
const clerkArabic = {
  ...arSA,
  signIn: { ...arSA.signIn, start: { ...arSA.signIn?.start, subtitle: 'لمتابعة حسابك في فاحص' } },
  signUp: { ...arSA.signUp, start: { ...arSA.signUp?.start, subtitle: 'أنشئ حسابك في فاحص' } },
}

const clerkEnglish = {
  ...enUS,
  signIn: { ...enUS.signIn, start: { ...enUS.signIn?.start, subtitle: 'Continue to your Fahes account' } },
  signUp: { ...enUS.signUp, start: { ...enUS.signUp?.start, subtitle: 'Create your Fahes account' } },
}

/** Downloaded once at build time and served from our own domain. */
const plex = IBM_Plex_Sans_Arabic({
  subsets: ['arabic', 'latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-plex',
  display: 'swap',
})

const copy = {
  ar: {
    title: 'فاحص | فحص سيارات الشرقية وأنت في مدينة ثانية',
    description: 'اطلب فحص سيارة في مدن ومحافظات المنطقة الشرقية، واستلم تقرير الفحص أينما كنت.',
    ogTitle: 'فاحص | سيارتك بالشرقية؟ نفحصها عنك.',
    ogDescription: 'فاحص يزور موقع السيارة في المنطقة الشرقية ويرسل لك تقريرًا واضحًا وأنت في مدينة ثانية.',
    imageAlt: 'شعار فاحص',
    locale: 'ar_SA',
  },
  en: {
    title: 'Fahes | Car inspections across the Eastern Province, wherever you are',
    description: 'Request a car inspection anywhere in the Eastern Province and receive the inspection report wherever you are.',
    ogTitle: 'Fahes | Your car in the Eastern Province? We inspect it for you.',
    ogDescription: 'Fahes visits the car in the Eastern Province and sends you a clear inspection report while you are in another city.',
    imageAlt: 'Fahes logo',
    locale: 'en_US',
  },
} satisfies Record<Locale, Record<string, string>>

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getLocale()
  const text = copy[locale]
  return {
    // Absolute base for canonical links and social images.
    metadataBase: new URL(siteUrl()),
    title: { default: text.title, template: locale === 'en' ? '%s | Fahes' : '%s | فاحص' },
    description: text.description,
    openGraph: {
      title: text.ogTitle,
      description: text.ogDescription,
      locale: text.locale,
      type: 'website',
      siteName: 'Fahes',
      images: [{ url: '/icons/icon-512.png', width: 512, height: 512, alt: text.imageAlt }],
    },
    twitter: { card: 'summary' },

    /* ── PWA ──────────────────────────────────────────────────────────────
       `manifest` is the one tag PWABuilder hard-requires; everything else it
       reads comes out of `public/manifest.json`.

       The favicon and the Apple touch icon are NOT listed under `icons` here:
       `app/icon.png` and `app/apple-icon.png` already make Next emit those
       `<link>` tags from the file convention. Declaring them again would emit
       duplicate tags pointing at the same artwork.

       `statusBarStyle: 'default'` rather than `'black-translucent'`: translucent
       lets page content slide under the iOS status bar, and this app is
       light-themed with a white topbar, so a black-on-light bar is both the
       readable choice and the one that needs no extra inset padding. */
    applicationName: 'Fahes',
    manifest: '/manifest.json',
    appleWebApp: { capable: true, statusBarStyle: 'default', title: 'Fahes' },
    /* Next 16 emits the standardised `mobile-web-app-capable` for the `capable`
       flag above. iOS only started honouring that name in 17.4; anything older
       still looks for the `apple-` prefixed spelling, and without it a
       home-screen bookmark opens in Safari with browser chrome instead of
       full-screen. Emitting both is the standard belt-and-braces: they are
       distinct meta names, so there is no duplicate-tag problem. */
    other: { 'apple-mobile-web-app-capable': 'yes' },
    /* The phone numbers on this site are displayed as text, not as dial links —
       iOS auto-linking them turned account and order numbers into tel: links. */
    formatDetection: { telephone: false, date: false, address: false, email: false },
  }
}

export const viewport: Viewport = {
  colorScheme: 'light',
  /* The ink of the «حبر ونحاس» identity: Android status bar and browser chrome. */
  themeColor: '#0c1c21',
  // Lock the layout viewport to the device width so the CSS breakpoint ladder
  // (sm/md/lg/xl/2xl) matches the physical screen. `viewportFit: cover` exposes
  // env(safe-area-inset-*) so the notch and home indicator are handled by CSS
  // rather than by guessing at padding. Zoom is left unrestricted (max 5x) —
  // disabling pinch-zoom is an accessibility failure.
  width: 'device-width',
  initialScale: 1,
  maximumScale: 5,
  viewportFit: 'cover',
}

export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const locale = await getLocale()
  const dir = dirOf(locale)

  return (
    <html lang={locale} dir={dir} className={plex.variable} suppressHydrationWarning>
      <body className="antialiased">
        <ClerkProvider localization={locale === 'en' ? clerkEnglish : clerkArabic}>
          <ThemeProvider attribute="data-theme" defaultTheme="light" enableSystem={false} disableTransitionOnChange>
            <I18nProvider locale={locale}>
              <MotionProvider>
                {/*
                  Root layout wrapper.
                  - `min-h-dvh` instead of `min-h-screen`: `100vh` on iOS/Android
                    includes the collapsing browser chrome, which pushes the last
                    element below the fold. `dvh` tracks the visible viewport.
                  - `w-full max-w-full overflow-x-clip` is the last line of defence
                    for horizontal overflow (the primary guard lives on html/body).
                  - `isolate` creates a stacking context so the sticky headers in
                    the shells cannot end up under an unrelated z-index elsewhere.
                */}
                <div className="rc-root isolate flex min-h-dvh w-full max-w-full flex-col overflow-x-clip">
                  <ScrollReveal />
                  <PwaRegister />
                  <I18nRuntime />
                  <PageTransition>{children}</PageTransition>
                  <Toaster position="bottom-center" dir={dir} theme="light" richColors closeButton />
                </div>
              </MotionProvider>
            </I18nProvider>
          </ThemeProvider>
          {process.env.NODE_ENV === 'production' && <Analytics />}
        </ClerkProvider>
      </body>
    </html>
  )
}
