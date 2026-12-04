'use client'

import { useSyncExternalStore } from 'react'

type Clock = {
  value: number
  listeners: Set<() => void>
  timer: ReturnType<typeof setInterval> | null
}

/**
 * One shared ticker per interval.
 *
 * The obvious implementation — `useState(Date.now())` plus an interval that
 * calls `setState` inside an effect — trips the project's
 * `react-hooks/set-state-in-effect` rule and re-renders every consumer on its
 * own schedule. This store publishes one value and lets every hook subscribe,
 * and `useSyncExternalStore` gives React a server snapshot of `0` so the first
 * client paint hydrates cleanly before the timer starts.
 */
const clocks = new Map<number, Clock>()

/**
 * `useSyncExternalStore` resubscribes whenever its `subscribe` argument changes
 * identity. An inline arrow would therefore resubscribe on every render — and
 * because subscribing refreshes the stored value, that re-render would produce
 * a new snapshot, which produces another render, and so on until React aborts
 * with "maximum update depth exceeded". Both callbacks are cached per interval
 * so their identity is stable for the life of the module.
 */
const subscriptions = new Map<number, (listener: () => void) => () => void>()
const snapshots = new Map<number, () => number>()

function clockFor(interval: number): Clock {
  let clock = clocks.get(interval)
  if (!clock) {
    clock = { value: Date.now(), listeners: new Set(), timer: null }
    clocks.set(interval, clock)
  }
  return clock
}

function subscriptionFor(interval: number): (listener: () => void) => () => void {
  let subscription = subscriptions.get(interval)
  if (!subscription) {
    subscription = (listener) => subscribe(interval, listener)
    subscriptions.set(interval, subscription)
  }
  return subscription
}

function snapshotFor(interval: number): () => number {
  let snapshot = snapshots.get(interval)
  if (!snapshot) {
    snapshot = () => clockFor(interval).value
    snapshots.set(interval, snapshot)
  }
  return snapshot
}

function subscribe(interval: number, listener: () => void): () => void {
  const clock = clockFor(interval)
  clock.listeners.add(listener)

  if (clock.timer === null) {
    clock.value = Date.now()
    clock.timer = setInterval(() => {
      clock.value = Date.now()
      for (const notify of clock.listeners) notify()
    }, interval)
  }

  return () => {
    clock.listeners.delete(listener)
    if (clock.listeners.size === 0 && clock.timer !== null) {
      clearInterval(clock.timer)
      clock.timer = null
    }
  }
}

const serverSnapshot = () => 0

export function useClock(interval = 1000): number {
  return useSyncExternalStore(
    subscriptionFor(interval),
    snapshotFor(interval),
    serverSnapshot,
  )
}
