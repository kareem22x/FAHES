import { permanentRedirect } from 'next/navigation'

/** The previous design was retired; this keeps links from the trial period working. */
export default function ClassicPage() {
  permanentRedirect('/')
}
