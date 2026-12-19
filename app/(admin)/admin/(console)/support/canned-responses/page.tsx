import { requireAdminPage } from '@/lib/admin/rbac'
import { listCannedResponses } from '@/lib/support/store'
import CannedResponsesManager from '@/components/admin/canned-responses-manager'

export const dynamic = 'force-dynamic'

export const metadata = { title: 'الردود الجاهزة — الدعم الفني' }

export default async function AdminCannedResponsesPage() {
  await requireAdminPage()
  const items = await listCannedResponses()
  return <CannedResponsesManager items={items} />
}
