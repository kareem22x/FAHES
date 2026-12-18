import {
  InspectorApplicationsTable,
  type InspectorApplicationRowView,
} from '@/components/admin/inspector-applications-table'
import { Notice } from '@/components/admin/ui/glass'
import { requireAdminPage } from '@/lib/admin/rbac'
import {
  inspectorApplicationsPublicSchemaReady,
  inspectorApplicationsTableExists,
  listInspectorApplications,
  listUsers,
} from '@/lib/user-store'

export const dynamic = 'force-dynamic'

export const metadata = { title: 'طلبات التقديم كفاحص' }

/**
 * The inspector-applications inbox.
 *
 * Answers one question — «من ينتظر قرارًا؟» — and is therefore separate from
 * `/admin/inspectors`, which answers «من هو فاحص؟» and mixes approved accounts
 * with applicants.
 *
 * Recruitment is public: most rows have no account (`user_id` null) and are
 * identified by the email and mobile number the applicant typed. Approving a
 * guest row authorises that email; the account is activated the first time its
 * owner signs in with the same verified email (`claimApprovedInspectorApplication`).
 *
 * The guard is the console layout's `requireAdminPage()` plus the phone gate
 * applied in `app/(admin)/admin/(console)/layout.tsx`; this page adds no
 * authorization of its own, so it cannot drift from the rest of the console.
 */
export default async function AdminInspectorApplicationsPage() {
  await requireAdminPage()

  const [users, applications, tableReady, publicSchemaReady] = await Promise.all([
    listUsers(),
    listInspectorApplications(),
    inspectorApplicationsTableExists(),
    inspectorApplicationsPublicSchemaReady(),
  ])

  const userById = new Map(users.map((user) => [user.id, user]))

  const rows: InspectorApplicationRowView[] = applications.map((application) => {
    const account = application.user_id ? userById.get(application.user_id) : undefined
    const accountStatus = account?.inspectorStatus
    // A linked account's status wins once it has one (e.g. `suspended` from the
    // roster); guest rows carry their decision on the application itself.
    const effectiveStatus =
      accountStatus && accountStatus !== 'none' ? accountStatus : application.status ?? 'pending'
    return {
      id: application.id ?? application.user_id ?? '',
      userId: application.user_id ?? null,
      fullName: application.full_name || account?.name || 'بدون اسم',
      accountName: account?.name ?? '',
      email: application.email ?? null,
      nationalId: application.national_id,
      phone: application.phone ?? account?.phone ?? null,
      age: application.age,
      experienceYears: application.experience_years,
      experienceDetails: application.experience_details,
      hasCertificates: application.has_certificates,
      qualification: application.qualification,
      cities: application.cities ?? [],
      specialties: application.specialties ?? [],
      availability: application.availability,
      hasEquipment: application.has_equipment,
      notes: application.notes,
      submittedAt: application.submitted_at,
      inspectorStatus: effectiveStatus,
    }
  })

  const pending = rows.filter((row) => row.inspectorStatus === 'pending').length
  const guestRows = rows.filter((row) => !row.userId).length

  return (
    <div className="flex flex-col gap-4">
      {!tableReady && (
        <Notice tone="warn" title="جدول طلبات الفاحصين غير مُنشأ بعد">
          لم يُطبَّق ملف الترحيل{' '}
          <span dir="ltr">20261001000004_inspector_applications.sql</span> على قاعدة البيانات، لذلك لا
          يمكن استقبال الطلبات. شغّل ملف الترحيل لتفعيل هذه الصفحة.
        </Notice>
      )}

      {tableReady && !publicSchemaReady && (
        <Notice tone="warn" title="ترحيل التقديم العام غير مُطبَّق بعد">
          شغّل ملف الترحيل{' '}
          <span dir="ltr">20261218000000_public_inspector_applications.sql</span> لتفعيل استقبال
          الطلبات بالبريد والجوال (بلا حساب) وقرارات الاعتماد عليها. حتى ذلك الحين ستظهر الطلبات
          القديمة فقط.
        </Notice>
      )}

      <Notice tone="neutral" title={`${pending} طلب بانتظار المراجعة`}>
        تُعرض هنا بيانات التقديم كما أدخلها المتقدم — الاسم، البريد الإلكتروني، الجوال، الهوية،
        العمر، الخبرة والشهادات.
        {guestRows > 0 && (
          <>
            {' '}
            الطلبات التي بلا حساب ({guestRows}) تُعتمد على البريد؛ عند أول تسجيل دخول بنفس البريد
            الموثّق يُفعَّل حساب الفاحص تلقائيًا.
          </>
        )}{' '}
        الاعتماد على حساب مرتبط يمنحه دور <code>inspector</code> ويربط مدن التغطية من الطلب، وكل
        قرار يُسجَّل في سجل التدقيق.
      </Notice>

      <InspectorApplicationsTable rows={rows} />

      <p className="admin-footnote">
        الطلبات مرتّبة من الأحدث. الاعتماد والرفض يتمّان من الخادم بعد التحقق من جلسة المدير، ولا
        يمكن للمتقدم اعتماد نفسه.
      </p>
    </div>
  )
}
