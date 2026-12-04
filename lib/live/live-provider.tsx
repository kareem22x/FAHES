'use client'

import {
  createContext,
  useContext,
  useEffect,
  useReducer,
  useRef,
  type Dispatch,
  type ReactNode,
} from 'react'
import { playOfferChime, showOfferNotification, vibrateOffer } from './alerts'
import {
  BOT_ASSIGN_DELAY_MS,
  BOT_CHECK_INTERVAL_MS,
  BOT_FINISH_DELAY_MS,
  DEMO_OFFER_DELAY_MS,
  OFFER_CREATE_DELAY_MS,
  SELF_INSPECTOR,
  isSelfInspector,
  nearestInspector,
} from './data'
import { buildDemoRequest, buildOffer } from './factory'
import { createInitialLiveState, liveReducer } from './reducer'
import { isChecklistComplete } from './state-machine'
import type { LiveAction, LiveState, PersistedLiveState } from './types'

const STORAGE_KEY = 'fahes:live-dispatch:v1'
const CHANNEL_NAME = 'fahes-live-dispatch'

/** Identifies a version of the shared dispatch without hashing photo data URLs. */
function sharedKey(
  request: { id: string; updatedAt: number } | null,
  offer: PersistedLiveState['offer'],
): string {
  const requestKey = request ? `${request.id}:${request.updatedAt}` : 'request:none'
  return `${requestKey}|${offer ? offer.id : 'offer:none'}`
}

type LiveContextValue = {
  state: LiveState
  dispatch: Dispatch<LiveAction>
}

const LiveContext = createContext<LiveContextValue | null>(null)

/**
 * Local dispatch engine for the live preview.
 *
 * ── Why the state lives here and not in Supabase ───────────────────────────
 * The production path is `inspection_requests` + Realtime + the atomic
 * `accept_inspection_job` RPC (see `supabase/migrations/20261022000000_...`).
 * That path needs an authenticated inspector and RLS grants, and this preview
 * must work on first load with no account and no network. So the exact same
 * lifecycle is driven locally, with the SQL contract kept in the migration.
 *
 * ── Tabs are one fleet ─────────────────────────────────────────────────────
 * `localStorage` carries the dispatch and a `BroadcastChannel` mirrors it to
 * every tab on the origin. That is what lets the preview be demonstrated on one
 * screen: open `/live` twice, be a client in one tab and an inspector in the
 * other.
 *
 * Only the *shared slice* — the request and the offer — crosses the channel.
 * The role, the customer's draft, the open sheet and the inspector's online flag
 * are per-tab. That separation is what makes the two-tab demo possible, and it
 * also stops a local click in one tab from overwriting a live job in the other.
 * The revision advances only when that shared slice actually changes.
 */
export function LiveProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(liveReducer, undefined, createInitialLiveState)

  const hydrated = useRef(false)
  const sharedRevRef = useRef(0)
  const sharedKeyRef = useRef('')
  const channelRef = useRef<BroadcastChannel | null>(null)

  /* ── restore ──────────────────────────────────────────────────────────── */

  useEffect(() => {
    let restored = false

    try {
      const raw = window.localStorage.getItem(STORAGE_KEY)
      if (raw) {
        const parsed = JSON.parse(raw) as PersistedLiveState
        if (parsed && typeof parsed.rev === 'number') {
          sharedRevRef.current = parsed.rev
          sharedKeyRef.current = sharedKey(parsed.request, parsed.offer)
          dispatch({ type: 'hydrate', state: parsed })
          restored = true
        }
      }
    } catch {
      // Storage can be blocked in private windows, and a corrupted snapshot is
      // not worth failing over; the preview starts fresh instead.
    }

    if (!restored) sharedKeyRef.current = sharedKey(null, null)
    hydrated.current = true
  }, [])

  /* ── cross-tab mirror ─────────────────────────────────────────────────── */

  useEffect(() => {
    if (typeof BroadcastChannel === 'undefined') return

    const channel = new BroadcastChannel(CHANNEL_NAME)
    channelRef.current = channel

    channel.onmessage = (event: MessageEvent<PersistedLiveState>) => {
      const incoming = event.data
      if (!incoming || typeof incoming.rev !== 'number') return
      if (incoming.rev < sharedRevRef.current) return

      // Two tabs can act in the same millisecond, producing equal revisions.
      // Equal revisions are still worth applying; an identical slice is not.
      const key = sharedKey(incoming.request, incoming.offer)
      if (key === sharedKeyRef.current) {
        if (incoming.rev > sharedRevRef.current) sharedRevRef.current = incoming.rev
        return
      }

      sharedRevRef.current = incoming.rev
      sharedKeyRef.current = key
      dispatch({ type: 'hydrate', state: incoming })
    }

    return () => {
      channel.close()
      channelRef.current = null
    }
  }, [])

  useEffect(() => {
    if (!hydrated.current) return

    const key = sharedKey(state.request, state.offer)
    if (key === sharedKeyRef.current) return

    sharedKeyRef.current = key
    sharedRevRef.current += 1
    const rev = sharedRevRef.current

    const timer = setTimeout(() => {
      // Evidence photos are data URLs measured in hundreds of kilobytes.
      // They stay in memory; the report is assembled in the same session.
      let request: PersistedLiveState['request'] = null
      if (state.request) {
        const { photos, ...rest } = state.request
        void photos
        request = rest
      }

      const snapshot: PersistedLiveState = {
        rev,
        request,
        offer: state.offer,
      }

      try {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(snapshot))
      } catch {
        // Quota or private mode — the in-memory engine is unaffected.
      }

      try {
        channelRef.current?.postMessage(snapshot)
      } catch {
        // A channel closed mid-unmount is harmless.
      }
    }, 160)

    return () => clearTimeout(timer)
  }, [state.request, state.offer])

  /* ── the simulated fleet ──────────────────────────────────────────────── */

  // An inspector who comes online with an empty screen receives a demo job.
  useEffect(() => {
    if (state.role !== 'inspector' || !state.inspector.online) return
    if (state.request || state.offer) return

    const timer = setTimeout(() => {
      dispatch({ type: 'start-request', request: buildDemoRequest(Date.now()) })
    }, DEMO_OFFER_DELAY_MS)

    return () => clearTimeout(timer)
  }, [state.role, state.inspector.online, state.request, state.offer])

  // Ring the signed-in inspector first; the fallback below covers the case
  // where they are on the client screen or offline.
  useEffect(() => {
    const request = state.request
    if (!request || request.status !== 'searching' || request.inspector || state.offer) return
    if (state.role !== 'inspector' || !state.inspector.online) return

    const timer = setTimeout(() => {
      dispatch({ type: 'create-offer', offer: buildOffer(request, Date.now()) })
    }, OFFER_CREATE_DELAY_MS)

    return () => clearTimeout(timer)
  }, [state.request, state.offer, state.role, state.inspector.online])

  // Nobody rang: a simulated inspector picks the job up. The customer never
  // stares at "searching" forever just because the demo inspector is offline.
  useEffect(() => {
    const request = state.request
    if (!request || request.status !== 'searching' || request.inspector || state.offer) return
    if (state.role === 'inspector' && state.inspector.online) return

    const timer = setTimeout(() => {
      const bot = nearestInspector(state.fleet, request)
      if (bot) dispatch({ type: 'assign-bot', inspector: bot, at: Date.now() })
    }, BOT_ASSIGN_DELAY_MS)

    return () => clearTimeout(timer)
  }, [state.request, state.offer, state.role, state.inspector.online, state.fleet])

  // The 20-second ring is enforced here as well as in the modal. A user who
  // switches to the client role while the ring is live still gets an inspector.
  useEffect(() => {
    if (!state.offer) return
    const delay = Math.max(0, state.offer.expiresAt - Date.now())

    const timer = setTimeout(() => {
      dispatch({ type: 'expire-offer', at: Date.now() })
    }, delay + 80)

    return () => clearTimeout(timer)
  }, [state.offer])

  useEffect(() => {
    if (!state.offer) return
    playOfferChime()
    vibrateOffer()
    void showOfferNotification(state.offer)
  }, [state.offer])

  // A simulated inspector drives to the pickup and starts the inspection.
  useEffect(() => {
    const request = state.request
    if (!request || request.status !== 'en_route' || !request.inspector) return
    if (isSelfInspector(request.inspector)) return

    const dueAt = request.etaAt ?? Date.now() + 30_000
    const timer = setTimeout(() => {
      dispatch({ type: 'arrive', at: Date.now() })
    }, Math.max(0, dueAt - Date.now()))

    return () => clearTimeout(timer)
  }, [state.request])

  // And works through the checklist, so the customer watches real progress
  // instead of a status that jumps straight from arrival to completion.
  useEffect(() => {
    const request = state.request
    if (!request || request.status !== 'inspecting') return
    if (request.inspector?.id === SELF_INSPECTOR.id) return

    const finish = isChecklistComplete(request.checklist)
    const timer = setTimeout(
      () => {
        if (finish) dispatch({ type: 'complete', at: Date.now() })
        else dispatch({ type: 'bot-check-next', at: Date.now() })
      },
      finish ? BOT_FINISH_DELAY_MS : BOT_CHECK_INTERVAL_MS,
    )

    return () => clearTimeout(timer)
  }, [state.request])

  return <LiveContext.Provider value={{ state, dispatch }}>{children}</LiveContext.Provider>
}

export function useLive(): LiveContextValue {
  const value = useContext(LiveContext)
  if (!value) throw new Error('useLive must be used inside <LiveProvider>')
  return value
}
