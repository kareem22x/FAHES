import { notFound } from 'next/navigation'
import { requireAdminPage } from '@/lib/admin/rbac'
import { getCustomerRequests } from '@/lib/customer-data'
import { getUserById } from '@/lib/user-store'
import { getTicket, listCannedResponses, listEvents, listMessages, listSupportAgents } from '@/lib/support/store'
import { statusOf } from '@/lib/inspection-status'
import { listAssignedInspectionsForInspector, listCompletedInspectionsForInspector, type StoredInspection } from '@/lib/inspection-store'
import { formatAccountAge, formatLastSeen } from '@/lib/relative-time'
import AdminTicketDetail from '@/components/admin/support-ticket-detail'

export const dynamic = 'force-dynamic'

export default async function AdminTicketPage({ params }: { params: Promise<{ id: string }> }) {
  const session = await requireAdminPage()

  const { id } = await params
  const ticket = await getTicket(id)
  if (!ticket) notFound()

  const [messages, events, canned, requester, agents] = await Promise.all([
    listMessages(id, true),
    listEvents(id),
    listCannedResponses(),
    getUserById(ticket.requesterId),
    listSupportAgents(),
  ])

  // Recent orders are a convenience for the agent, not a requirement — a failure
  // here must not take down the ticket they are trying to answer.
  let recentOrders: { id: string; label: string; status: string }[] = []
  try {
    const requests: Pick<StoredInspection, 'id' | 'vehicle' | 'city' | 'status'>[] = ticket.requesterRole === 'inspector'
      ? (await Promise.all([
          listAssignedInspectionsForInspector(ticket.requesterId),
          listCompletedInspectionsForInspector(ticket.requesterId),
        ])).flat()
      : await getCustomerRequests(ticket.requesterId)
    // The request the ticket is about comes first, however old it is.
    const linked = requests.filter((request) => request.id === ticket.inspectionId)
    const others = requests.filter((request) => request.id !== ticket.inspectionId)
    recentOrders = [...linked, ...others].slice(0, 5).map((request) => ({
      id: request.id,
      label: `${request.vehicle.make} ${request.vehicle.model} · ${request.city}`,
      status: statusOf(request.status).label,
    }))
  } catch {
    recentOrders = []
  }

  // Resolved on the server, once, and shipped as plain strings. `Date.now()` is
  // deliberately not called here: reading the clock during a render is impure
  // (and the linter rejects it), and the browser recomputing the label could
  // land on the other side of a boundary ("أقل من يوم" vs "1 يوم"), which React
  // reports as a hydration mismatch. The default lives inside the helpers.
  return (
    <AdminTicketDetail
      ticket={ticket}
      messages={messages}
      events={events}
      canned={canned}
      requester={{
        name: requester?.name ?? '—',
        phone: requester?.phone ?? null,
        role: requester?.role ?? 'customer',
        verified: requester?.phoneVerified ?? false,
        accountAge: formatAccountAge(requester?.createdAt),
        lastSeen: formatLastSeen(requester?.lastLoginAt),
      }}
      recentOrders={recentOrders}
      agents={agents}
      currentAdminId={session.sub}
    />
  )
}
