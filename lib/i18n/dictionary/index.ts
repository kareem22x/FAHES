import { common } from './common'
import { admin } from './admin'
import { customer } from './customer'
import { inspector } from './inspector'
import { support } from './support'
import { publicPages } from './public'
import { extra } from './extra'
import { errors } from './errors'
import { gaps } from './gaps'

/**
 * Arabic → English dictionary. `common` holds the shared vocabulary; each
 * surface adds its own file. Spread order means a surface-specific entry wins
 * over the shared one when the same Arabic string needs a different English
 * word in that context.
 */
export const messages: Record<string, string> = {
  ...common,
  ...publicPages,
  ...extra,
  ...customer,
  ...inspector,
  ...support,
  ...admin,
  ...errors,
  ...gaps,
}
