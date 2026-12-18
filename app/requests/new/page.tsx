import type { Metadata } from 'next'
import SiteHeader from '@/components/site-header'
import NewRequestWizard from '@/components/modules/booking/new-request-wizard'
import { supportedCityProfiles } from '@/lib/locations/saudi-cities'
import { inspectionServices } from '@/types/booking'
import '@/app/requests-new.css'

export const metadata: Metadata = { title: 'طلب فحص جديد' }

export default async function NewRequestPage({
  searchParams,
}: {
  searchParams: Promise<{ service?: string | string[]; city?: string | string[] }>
}) {
  // Both values are looked up, never echoed: an unknown slug simply means the
  // wizard opens with its defaults.
  const { service, city } = await searchParams
  const initialService = inspectionServices.find((item) => item.slug === service)?.name
  const initialCity = supportedCityProfiles.find((item) => item.slug === city)?.name

  return (
    <div className="app-shell is-stacked">
      <SiteHeader compact ctaLabel="طلباتي" ctaHref="/dashboard" />
      <main className="app-main">
        <div className="app-content">
          <NewRequestWizard initialService={initialService} initialCity={initialCity} />
        </div>
      </main>
    </div>
  )
}
