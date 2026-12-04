'use client'

import { motion } from 'motion/react'
import { ShieldCheck, UserRound } from 'lucide-react'
import { useLive } from '@/lib/live/live-provider'
import type { LiveRole } from '@/lib/live/types'

const ROLES: { id: LiveRole; label: string; icon: typeof UserRound }[] = [
  { id: 'client', label: 'عميل', icon: UserRound },
  { id: 'inspector', label: 'فاحص', icon: ShieldCheck },
]

export function RoleSwitch() {
  const { state, dispatch } = useLive()

  return (
    <div className="live-role-switch" role="tablist" aria-label="تبديل الدور">
      {ROLES.map((role) => {
        const selected = state.role === role.id
        const Icon = role.icon

        return (
          <button
            key={role.id}
            type="button"
            role="tab"
            aria-selected={selected}
            className="live-role-btn"
            data-selected={selected || undefined}
            onClick={() => dispatch({ type: 'set-role', role: role.id })}
          >
            {selected && (
              <motion.span
                layoutId="live-role-pill"
                className="live-role-pill"
                transition={{ type: 'spring', stiffness: 420, damping: 34, mass: 0.7 }}
              />
            )}
            <Icon size={14} aria-hidden="true" />
            <span>{role.label}</span>
            {role.id === 'inspector' && state.inspector.online && (
              <span className="live-role-online" aria-label="متصل" />
            )}
          </button>
        )
      })}
    </div>
  )
}
