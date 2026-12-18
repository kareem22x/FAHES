import 'server-only'
import { getSupabaseAdmin, isMissingRelationError } from '@/lib/supabase/server'

/**
 * The emergency switch, read where it actually matters.
 *
 * `toggleKillSwitchAction` has been writing `system_settings.kill_switch` since
 * the console shipped, but nothing outside the settings page ever read it — the
 * switch looked live while booking carried on. `getKillSwitch` is the single
 * reader: the booking endpoint calls it before creating an inspection, so
 * flipping the switch actually pauses new requests.
 */
export type KillSwitchState = {
  globalDisabled: boolean
  disabledCities: string[]
}

const OFF: KillSwitchState = { globalDisabled: false, disabledCities: [] }

export async function getKillSwitch(): Promise<KillSwitchState> {
  try {
    const { data, error } = await getSupabaseAdmin()
      .from('system_settings')
      .select('value')
      .eq('key', 'kill_switch')
      .maybeSingle()
    if (isMissingRelationError(error)) return OFF
    if (error) throw new Error(error.message)
    const value = (data?.value ?? {}) as { global_disabled?: boolean; disabled_cities?: string[] }
    return {
      globalDisabled: value.global_disabled === true,
      disabledCities: Array.isArray(value.disabled_cities) ? value.disabled_cities.filter((city) => typeof city === 'string') : [],
    }
  } catch (error) {
    // A failed read must never block every booking — the switch is a brake, not
    // a dependency.
    console.error('kill_switch_read_failed', error)
    return OFF
  }
}
