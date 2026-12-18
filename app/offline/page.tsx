'use client'

import BrandMark from '@/components/brand-mark'

/**
 * The offline fallback the service worker precaches.
 *
 * Deliberately a client component with no data access and no `next/link`: it is
 * served from the cache when the network is gone, so it must render with
 * nothing but the already-cached JS/CSS. "Try again" does a real
 * `location.reload()` rather than a client-side navigation — a soft navigation
 * would fail against the same dead network, whereas a reload lets the browser
 * re-enter the worker's navigate path and go back to the network first.
 *
 * Inline styles rather than utility classes: this page is the last thing
 * standing when asset loading has gone wrong, so it carries its own styling
 * instead of depending on a stylesheet having been cached. The colours are the
 * literal «حبر ونحاس» palette for the same reason — no variables to resolve.
 */
export default function OfflinePage() {
  return (
    <main
      style={{
        display: 'flex',
        minHeight: '100dvh',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 18,
        padding: '32px 20px calc(32px + env(safe-area-inset-bottom, 0px))',
        background: '#f8f7f2',
        color: '#0c1c21',
        fontFamily: "'Fahes Sans', 'IBM Plex Sans Arabic', Tahoma, sans-serif",
        textAlign: 'center',
      }}
    >
      <BrandMark className="app-logo-mark" />

      <span
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: 7,
          border: '1px solid #e2e1d7',
          borderRadius: 999,
          background: '#fff',
          padding: '7px 14px',
          color: '#5c6c71',
          fontSize: 13,
          fontWeight: 600,
        }}
      >
        <span
          style={{ width: 7, height: 7, borderRadius: '50%', background: '#a8763a' }}
        />
        لا يوجد اتصال
      </span>

      <h1 style={{ margin: 0, fontSize: 'clamp(22px, 5vw, 28px)', fontWeight: 800, letterSpacing: '-.02em' }}>
        تعذّر الوصول إلى الإنترنت
      </h1>

      <p
        style={{
          maxWidth: 420,
          margin: 0,
          color: '#5c6c71',
          fontSize: 13.5,
          lineHeight: 1.9,
        }}
      >
        تحقّق من اتصالك ثم أعد المحاولة. طلباتك وتقاريرك محفوظة، وستظهر فور عودة الشبكة.
      </p>

      <button
        type="button"
        onClick={() => window.location.reload()}
        style={{
          display: 'inline-flex',
          minHeight: 46,
          alignItems: 'center',
          justifyContent: 'center',
          gap: 8,
          border: 0,
          borderRadius: 10,
          background: '#0c1c21',
          padding: '12px 26px',
          color: '#f8f7f2',
          fontSize: 14,
          fontWeight: 700,
          cursor: 'pointer',
          touchAction: 'manipulation',
        }}
      >
        إعادة المحاولة
      </button>
    </main>
  )
}
