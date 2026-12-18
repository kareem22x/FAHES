import { requirePhoneVerified, requireSession } from '@/lib/auth'
import { getCustomerRequests } from '@/lib/customer-data'
import { isInspectorSession } from '@/lib/field/access'
import { listAssignedInspectionsForInspector, listCompletedInspectionsForInspector, type StoredInspection } from '@/lib/inspection-store'
import { statusOf } from '@/lib/inspection-status'
import { listTicketsForRequester } from '@/lib/support/store'
import TicketsPanel from '@/components/support/tickets-panel'

export const dynamic = 'force-dynamic'

export const metadata = {
  title: 'تذاكر الدعم الفني · فاحص',
  robots: { index: false, follow: false },
}

/**
 * The page no longer wraps itself in a container: `app/support/layout.tsx`
 * provides the product shell (sidebar, topbar, `.app-content`), exactly as the
 * customer dashboard's layout does. A second `max-w-3xl` wrapper here would
 * double the page gutter and cap the KPI row at a third of the screen.
 */
/** The requests a ticket can be about. A failure here must not close the support page. */
async function linkableRequests(session: Awaited<ReturnType<typeof requireSession>>) {
  try {
    const requests: Pick<StoredInspection, 'id' | 'vehicle' | 'status'>[] = isInspectorSession(session)
      ? (await Promise.all([
          listAssignedInspectionsForInspector(session.sub),
          listCompletedInspectionsForInspector(session.sub),
        ])).flat()
      : await getCustomerRequests(session.sub)
    return requests.slice(0, 50).map((request) => ({
      id: request.id,
      label: `${request.vehicle.make} ${request.vehicle.model} ${request.vehicle.year} · ${statusOf(request.status).label}`,
    }))
  } catch (error) {
    console.error('Support page could not load requests:', error)
    return []
  }
}

export default async function SupportTicketsPage({
  searchParams,
}: {
  searchParams: Promise<{ request?: string | string[] }>
}) {
  const session = await requireSession()
  await requirePhoneVerified(session)
  const [{ request }, tickets, requests] = await Promise.all([
    searchParams,
    listTicketsForRequester(session.sub),
    linkableRequests(session),
  ])
  const linked = requests.find((item) => item.id === request)

  return <TicketsPanel tickets={tickets} requests={requests} initialRequestId={linked?.id} />
}
