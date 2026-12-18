import type { ComponentProps } from 'react'
import type { SignIn } from '@clerk/nextjs'

type Appearance = ComponentProps<typeof SignIn>['appearance']

/**
 * One Clerk look for both auth screens so the hosted forms match the product
 * palette («حبر ونحاس») instead of Clerk's default indigo. Variable names follow
 * the Clerk 7 appearance API (`colorForeground`, `colorInput`, `colorMutedForeground`).
 */
export const clerkAppearance: Appearance = {
  variables: {
    colorPrimary: '#0c1c21',
    colorForeground: '#0c1c21',
    colorMutedForeground: '#5c6c71',
    colorBackground: '#ffffff',
    colorInput: '#ffffff',
    colorInputForeground: '#0c1c21',
    colorBorder: '#cfcec3',
    colorRing: 'rgba(168, 118, 58, 0.28)',
    borderRadius: '10px',
    fontFamily: 'var(--fh-font, var(--font-site))',
    fontSize: '16px',
  },
  elements: {
    rootBox: 'w-full',
    cardBox: 'w-full shadow-none',
    card: 'w-full border border-[#e2e1d7] rounded-2xl shadow-none p-6 sm:p-7',
    headerTitle: 'font-bold text-[#0c1c21]',
    headerSubtitle: 'text-[#5c6c71]',
    socialButtonsBlockButton: 'border-[#e2e1d7] rounded-xl hover:border-[#a8763a]',
    formFieldLabel: 'font-medium text-[#0c1c21]',
    formFieldInput: 'rounded-xl border-[#cfcec3] focus:border-[#a8763a]',
    formButtonPrimary: 'rounded-xl font-semibold shadow-none normal-case',
    footerActionLink: 'font-bold text-[#8a5e2b]',
    identityPreview: 'rounded-xl border-[#e2e1d7]',
    otpCodeFieldInput: 'rounded-lg',
    formResendCodeLink: 'font-bold text-[#8a5e2b]',
    dividerText: 'text-[#5c6c71]',
    badge: 'rounded-lg',
    alert: 'rounded-xl',
  },
}
