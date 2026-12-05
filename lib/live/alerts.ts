import type { JobOffer } from './types'
import { moneyText } from '@/lib/money'

/**
 * The three signals an inspector actually feels: sound, haptics, and a system
 * notification. None of them may ever throw into the React tree — an inspector
 * whose browser blocks audio must still be able to accept the job.
 */

let context: AudioContext | null = null

function audioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null
  if (context) return context

  try {
    const Constructor =
      window.AudioContext ??
      (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    if (!Constructor) return null
    context = new Constructor()
    return context
  } catch {
    return null
  }
}

/**
 * Call from a real user gesture (the online toggle). Browsers start an
 * AudioContext suspended otherwise, and the first chime — the one that matters —
 * would be silent.
 */
export function primeOfferAlerts(): void {
  const audio = audioContext()
  if (!audio) return
  if (audio.state === 'suspended') void audio.resume().catch(() => undefined)
}

export function playOfferChime(): void {
  const audio = audioContext()
  if (!audio || audio.state !== 'running') return

  try {
    const start = audio.currentTime
    const notes = [880, 1174.7]

    notes.forEach((frequency, index) => {
      const oscillator = audio.createOscillator()
      const gain = audio.createGain()
      const at = start + index * 0.17

      oscillator.type = 'sine'
      oscillator.frequency.setValueAtTime(frequency, at)
      gain.gain.setValueAtTime(0, at)
      gain.gain.linearRampToValueAtTime(0.16, at + 0.02)
      gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.16)

      oscillator.connect(gain)
      gain.connect(audio.destination)
      oscillator.start(at)
      oscillator.stop(at + 0.2)
    })
  } catch {
    // Audio is a nicety; never let it block the offer.
  }
}

export function vibrateOffer(): void {
  try {
    navigator.vibrate?.([140, 70, 140])
  } catch {
    // Vibration is not available on desktop Safari; ignore.
  }
}

export async function requestNotificationPermission(): Promise<boolean> {
  if (typeof Notification === 'undefined') return false
  if (Notification.permission === 'granted') return true
  if (Notification.permission === 'denied') return false

  try {
    return (await Notification.requestPermission()) === 'granted'
  } catch {
    return false
  }
}

export async function showOfferNotification(offer: JobOffer): Promise<void> {
  if (typeof Notification === 'undefined' || Notification.permission !== 'granted') return

  try {
    const registration = await navigator.serviceWorker?.getRegistration()
    if (!registration) return

    // `renotify`, `vibrate` and `actions` are part of the Notifications spec
    // but still missing from TypeScript's DOM library, so they are added
    // through an intersection.
    const options: NotificationOptions & {
      renotify?: boolean
      vibrate?: number[]
      actions?: ReadonlyArray<{ action: string; title: string }>
    } = {
      // ⚠️ إشعار النظام لا يرسم SVG — فالشكل النصّي هنا هو الصواب لا تنازل.
      // و`moneyText` تُنسّق الرقم أيضًا؛ كان `${offer.price}` يطبع `1500`
      // بلا فاصلة آلاف في إشعار يظهر على شاشة القفل.
      body: `${offer.vehicle.make} ${offer.vehicle.model} · ${offer.distanceKm} كم · ${moneyText(offer.price)}`,
      icon: '/icons/icon-192.png',
      badge: '/icons/icon-192.png',
      dir: 'rtl',
      lang: 'ar',
      tag: `fahes-offer-${offer.id}`,
      renotify: true,
      requireInteraction: true,
      vibrate: [160, 80, 160],
      data: { url: '/live' },
      actions: [{ action: 'open', title: 'عرض الطلب' }],
    }

    await registration.showNotification('طلب فحص جديد — فاحص', options)
  } catch {
    // A denied or unsupported notification must not affect the in-app ring.
  }
}
