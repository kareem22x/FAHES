import { redirect } from 'next/navigation'

export const metadata = { title: 'انضم كفاحص' }

/**
 * The sign-up wizard was retired: recruitment is now a single public
 * application that only asks for an email address and a mobile number. This
 * route stays as a redirect so old links keep working.
 */
export default function InspectorSignupPage() {
  redirect('/become-inspector')
}
