import {
  BOT_ETA_MS,
  EMPTY_CHECKLIST,
  FLEET,
  SELF_ETA_MS,
  SELF_INSPECTOR,
  DEFAULT_VEHICLE,
  nearestInspector,
} from './data'
import { canTransition, isTerminal, nextChecklistKey } from './state-machine'
import { CHECKLIST_KEYS, STATUSES, type LiveAction, type LiveRequest, type LiveState } from './types'

export function createInitialLiveState(): LiveState {
  return {
    rev: 0,
    role: 'client',
    fleet: [...FLEET],
    request: null,
    offer: null,
    client: {
      sheetOpen: true,
      packageId: 'full',
      vehicle: { ...DEFAULT_VEHICLE },
    },
    inspector: { online: false },
  }
}

function update(state: LiveState, patch: Partial<LiveState>): LiveState {
  return { ...state, ...patch, rev: state.rev + 1 }
}

function move(request: LiveRequest, to: LiveRequest['status'], at: number): LiveRequest | null {
  if (!canTransition(request.status, to)) return null

  return {
    ...request,
    status: to,
    updatedAt: at,
    etaAt: to === 'en_route' ? request.etaAt : null,
    completedAt: to === 'completed' ? at : request.completedAt,
    cancelledAt: to === 'cancelled' ? at : request.cancelledAt,
  }
}

/**
 * Release an unanswered offer.
 *
 * A simulated job disappears. A real customer request is handed to the nearest
 * available inspector after a short simulated delay — the customer must never
 * be left waiting because the one inspector who was online let the ring run out.
 */
function releaseOffer(state: LiveState, at: number): LiveState {
  const request = state.request
  if (!request) return update(state, { offer: null })

  if (request.isDemo) return update(state, { request: null, offer: null })

  if (request.status === 'searching') {
    const bot = nearestInspector(state.fleet, request)
    const next = bot ? move(request, 'en_route', at) : null
    if (bot && next) {
      return update(state, {
        request: { ...next, inspector: bot, etaAt: at + BOT_ETA_MS },
        offer: null,
      })
    }
  }

  return update(state, { offer: null })
}

export function liveReducer(state: LiveState, action: LiveAction): LiveState {
  switch (action.type) {
    case 'hydrate': {
      const incoming = action.state
      if (!incoming || typeof incoming.rev !== 'number') {
        return state
      }

      const request = normalizeRequest(incoming.request)
      const offer =
        incoming.offer && incoming.offer.expiresAt > Date.now() ? incoming.offer : null

      return {
        ...state,
        rev: Math.max(state.rev, incoming.rev),
        // Everything outside the shared slice — role, draft, sheet, online —
        // stays exactly as this tab left it.
        request,
        offer,
      }
    }

    case 'set-role':
      return state.role === action.role ? state : update(state, { role: action.role })

    case 'set-package':
      return update(state, {
        client: { ...state.client, packageId: action.packageId },
      })

    case 'set-vehicle':
      return update(state, {
        client: { ...state.client, vehicle: { ...state.client.vehicle, ...action.patch } },
      })

    case 'set-sheet':
      return update(state, { client: { ...state.client, sheetOpen: action.open } })

    case 'set-online':
      return update(state, {
        inspector: { online: action.online },
        // Going offline explicitly withdraws an unanswered ring.
        offer: action.online ? state.offer : null,
      })

    case 'start-request': {
      const current = state.request
      if (current && !current.isDemo && !isTerminal(current.status)) return state

      return update(state, {
        request: action.request,
        offer: null,
        client: { ...state.client, sheetOpen: true },
      })
    }

    case 'create-offer': {
      const request = state.request
      if (!request || request.status !== 'searching' || request.inspector || state.offer) {
        return state
      }
      return update(state, { offer: action.offer })
    }

    case 'accept-offer': {
      const { request, offer } = state
      if (!offer || !request || request.id !== offer.requestId) return state
      const next = move(request, 'en_route', action.at)
      if (!next) return state

      return update(state, {
        request: {
          ...next,
          inspector: SELF_INSPECTOR,
          etaAt: action.at + SELF_ETA_MS,
        },
        offer: null,
        client: { ...state.client, sheetOpen: true },
      })
    }

    case 'decline-offer':
    case 'expire-offer':
      return releaseOffer(state, action.at)

    case 'assign-bot': {
      const request = state.request
      if (!request || request.status !== 'searching' || request.inspector) return state
      const next = move(request, 'en_route', action.at)
      if (!next) return state

      return update(state, {
        request: {
          ...next,
          inspector: action.inspector,
          etaAt: action.at + BOT_ETA_MS,
        },
        offer: null,
      })
    }

    case 'arrive': {
      const request = state.request
      if (!request) return state
      const next = move(request, 'inspecting', action.at)
      if (!next) return state
      return update(state, { request: next })
    }

    case 'toggle-check': {
      const request = state.request
      if (!request || request.status !== 'inspecting') return state
      return update(state, {
        request: {
          ...request,
          checklist: { ...request.checklist, [action.key]: !request.checklist[action.key] },
          updatedAt: action.at,
        },
      })
    }

    case 'bot-check-next': {
      const request = state.request
      if (!request || request.status !== 'inspecting') return state
      if (request.inspector?.id !== SELF_INSPECTOR.id) {
        const key = nextChecklistKey(request.checklist)
        if (!key) return state
        return update(state, {
          request: {
            ...request,
            checklist: { ...request.checklist, [key]: true },
            updatedAt: action.at,
          },
        })
      }
      return state
    }

    case 'complete': {
      const request = state.request
      if (!request) return state
      const next = move(request, 'completed', action.at)
      if (!next) return state
      return update(state, { request: next })
    }

    case 'cancel': {
      const request = state.request
      if (!request) return state
      const next = move(request, 'cancelled', action.at)
      if (!next) return state
      return update(state, { request: next, offer: null })
    }

    case 'add-photo': {
      const request = state.request
      if (!request || request.photos.length >= 6) return state
      return update(state, {
        request: { ...request, photos: [...request.photos, action.photo] },
      })
    }

    case 'remove-photo': {
      const request = state.request
      if (!request) return state
      return update(state, {
        request: {
          ...request,
          photos: request.photos.filter((photo) => photo.id !== action.id),
        },
      })
    }

    case 'dismiss-request': {
      const request = state.request
      if (!request) return state
      if (!request.isDemo && !isTerminal(request.status)) return state
      return update(state, {
        request: null,
        offer: null,
        client: { ...state.client, sheetOpen: true },
      })
    }

    case 'reset':
      return {
        ...createInitialLiveState(),
        rev: state.rev + 1,
        role: state.role,
        client: {
          sheetOpen: true,
          packageId: state.client.packageId,
          vehicle: { ...state.client.vehicle },
        },
        inspector: state.inspector,
      }

    default:
      return state
  }
}

function normalizeRequest(
  raw: Omit<LiveRequest, 'photos'> | null | undefined,
): LiveRequest | null {
  if (!raw || typeof raw !== 'object' || !raw.id || !raw.reference) return null
  if (!(STATUSES as readonly string[]).includes(raw.status)) return null

  // A searching request older than five minutes is a leftover from a previous
  // session, not something the inspector should be rung about on page load.
  if (raw.status === 'searching' && Date.now() - Number(raw.updatedAt ?? 0) > 5 * 60_000) {
    return null
  }

  const checklist = { ...EMPTY_CHECKLIST }
  for (const key of CHECKLIST_KEYS) {
    checklist[key] = Boolean(raw.checklist?.[key])
  }

  return {
    ...raw,
    checklist,
    photos: [],
    etaAt: typeof raw.etaAt === 'number' ? raw.etaAt : null,
    completedAt: typeof raw.completedAt === 'number' ? raw.completedAt : null,
    cancelledAt: typeof raw.cancelledAt === 'number' ? raw.cancelledAt : null,
    isDemo: Boolean(raw.isDemo),
  } as LiveRequest
}
