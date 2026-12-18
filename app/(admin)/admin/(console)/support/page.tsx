import { requireAdminPage } from '@/lib/admin/rbac'
import { computeSupportStats, listSupportAgents, listTicketsForAdmin } from '@/lib/support/store'
import SupportConsole from '@/components/admin/support-console'

export const dynamic = 'force-dynamic'

export default async function AdminSupportPage() {
  await requireAdminPage()

  const tickets = await listTicketsForAdmin({})
  const stats = computeSupportStats(tickets)
  // Reuses the tickets just loaded for the per-agent open counts.
  const agents = await listSupportAgents(tickets)

  return <SupportConsole tickets={tickets} stats={stats} agents={agents} />
}
