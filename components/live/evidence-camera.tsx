'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { AlertTriangle, Camera, ImagePlus, RefreshCw, ShieldCheck, SwitchCamera, X } from 'lucide-react'
import { cn } from '@/lib/utils'
import { useClock } from '@/lib/live/clock'
import type { PhotoSlotDefinition } from '@/lib/live/data'
import type { EvidencePhoto, LiveRequest } from '@/lib/live/types'

type Facing = 'environment' | 'user'
type Coordinates = { lat: number; lng: number; source: 'gps' | 'request' }

function describeFailure(cause: unknown): string {
  const name = (cause as { name?: string } | null)?.name ?? ''
  if (name === 'NotAllowedError' || name === 'SecurityError') {
    return 'تم رفض إذن الكاميرا. يمكنك السماح به من إعدادات المتصفح أو استخدام كاميرا الجهاز.'
  }
  if (name === 'NotFoundError' || name === 'OverconstrainedError') {
    return 'لم يُعثر على كاميرا متاحة على هذا الجهاز.'
  }
  if (name === 'NotReadableError') {
    return 'الكاميرا مشغولة بتطبيق آخر. أغلق التطبيقات الأخرى ثم أعد المحاولة.'
  }
  return 'تعذّر تشغيل الكاميرا. يمكنك استخدام كاميرا الجهاز مباشرة.'
}

/**
 * Evidence capture with a baked-in watermark.
 *
 * The overlay in the viewfinder is a preview of what gets drawn onto the JPEG —
 * the coordinates, timestamp and request reference are rendered into the
 * canvas, not layered on top with CSS. A watermark that exists only in the DOM
 * is not evidence: it disappears the moment the file leaves the page.
 *
 * GPS is requested for real. If the browser denies it, the photo is still
 * capturable but the watermark says `موقع الطلب` rather than claiming a reading
 * that was never taken — the difference matters in a dispute.
 */
export function EvidenceCamera({
  slot,
  request,
  onClose,
  onCapture,
}: {
  slot: PhotoSlotDefinition
  request: LiveRequest
  onClose: () => void
  onCapture: (photo: EvidencePhoto) => void
}) {
  const stampNow = useClock(1000)

  const videoRef = useRef<HTMLVideoElement | null>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const fallbackRef = useRef<HTMLInputElement | null>(null)

  const [facing, setFacing] = useState<Facing>('environment')
  const [error, setError] = useState<string | null>(null)
  const [ready, setReady] = useState(false)
  const [canSwitch, setCanSwitch] = useState(false)
  const [busy, setBusy] = useState(false)
  const [attempt, setAttempt] = useState(0)
  const [coords, setCoords] = useState<Coordinates>({
    lat: request.lat,
    lng: request.lng,
    source: 'request',
  })

  const streamKey = `${facing}|${attempt}`
  const [lastStreamKey, setLastStreamKey] = useState(streamKey)
  if (lastStreamKey !== streamKey) {
    setLastStreamKey(streamKey)
    setReady(false)
    setError(null)
  }

  const stamp =
    stampNow > 0
      ? new Intl.DateTimeFormat('ar-SA', {
          dateStyle: 'short',
          timeStyle: 'medium',
        }).format(new Date(stampNow))
      : ''

  const releaseTracks = useCallback(() => {
    const stream = streamRef.current
    if (stream) {
      for (const track of stream.getTracks()) track.stop()
      streamRef.current = null
    }
    if (videoRef.current) videoRef.current.srcObject = null
  }, [])

  useEffect(() => {
    let cancelled = false

    async function start() {
      if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
        if (!cancelled) setError('المتصفح لا يدعم الكاميرا المباشرة. استخدم كاميرا الجهاز.')
        return
      }

      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: { ideal: facing },
            width: { ideal: 1920 },
            height: { ideal: 1080 },
          },
          audio: false,
        })

        if (cancelled) {
          for (const track of stream.getTracks()) track.stop()
          return
        }

        streamRef.current = stream
        if (videoRef.current) {
          videoRef.current.srcObject = stream
          await videoRef.current.play().catch(() => undefined)
        }
        setReady(true)

        try {
          const devices = await navigator.mediaDevices.enumerateDevices()
          if (!cancelled) setCanSwitch(devices.filter((device) => device.kind === 'videoinput').length > 1)
        } catch {
          // Device enumeration is unavailable in some webviews; switching is optional.
        }
      } catch (cause) {
        if (!cancelled) setError(describeFailure(cause))
      }
    }

    void start()

    return () => {
      cancelled = true
      releaseTracks()
    }
  }, [facing, attempt, releaseTracks])

  // Real coordinates. A denial is not an error state — the request location is
  // the honest fallback and the watermark states which one was used.
  useEffect(() => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) return
    let cancelled = false

    navigator.geolocation.getCurrentPosition(
      (position) => {
        if (cancelled) return
        setCoords({
          lat: position.coords.latitude,
          lng: position.coords.longitude,
          source: 'gps',
        })
      },
      () => undefined,
      { enableHighAccuracy: true, timeout: 7000, maximumAge: 20_000 },
    )

    return () => {
      cancelled = true
    }
  }, [])

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKeyDown)

    const previous = document.body.style.overflow
    document.body.style.overflow = 'hidden'

    return () => {
      window.removeEventListener('keydown', onKeyDown)
      document.body.style.overflow = previous
    }
  }, [onClose])

  const paintWatermark = useCallback(
    (context: CanvasRenderingContext2D, width: number, height: number) => {
      const pad = Math.round(width * 0.032)
      const barHeight = Math.round(height * 0.23)
      const titleSize = Math.max(16, Math.round(width * 0.026))
      const lineSize = Math.max(11, Math.round(width * 0.0165))
      const lineGap = Math.round(lineSize * 1.7)

      const gradient = context.createLinearGradient(0, height - barHeight, 0, height)
      gradient.addColorStop(0, 'rgba(3, 5, 10, 0)')
      gradient.addColorStop(0.55, 'rgba(3, 5, 10, 0.58)')
      gradient.addColorStop(1, 'rgba(3, 5, 10, 0.92)')
      context.fillStyle = gradient
      context.fillRect(0, height - barHeight, width, barHeight)

      context.direction = 'rtl'
      context.textAlign = 'right'
      context.textBaseline = 'alphabetic'
      const maxWidth = width - pad * 2
      const baseY = height - pad

      context.fillStyle = '#ffffff'
      context.font = `700 ${titleSize}px "Alexandria", "Segoe UI", Tahoma, sans-serif`
      context.fillText(`فاحص · ${request.reference}`, width - pad, baseY - lineGap * 2, maxWidth)

      context.fillStyle = 'rgba(226, 236, 248, 0.86)'
      context.font = `500 ${lineSize}px "Alexandria", "Segoe UI", Tahoma, sans-serif`
      context.fillText(
        `${coords.lat.toFixed(5)}, ${coords.lng.toFixed(5)} · ${
          coords.source === 'gps' ? 'GPS مباشر' : 'موقع الطلب'
        }`,
        width - pad,
        baseY - lineGap,
        maxWidth,
      )
      context.fillText(
        `${stamp} · ${slot.label}`,
        width - pad,
        baseY,
        maxWidth,
      )
    },
    [coords.lat, coords.lng, coords.source, request.reference, slot.label, stamp],
  )

  const emit = useCallback(
    (dataUrl: string) => {
      onCapture({
        id: `photo-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        slot: slot.slot,
        label: slot.label,
        dataUrl,
        takenAt: Date.now(),
        lat: coords.lat,
        lng: coords.lng,
        locationSource: coords.source,
      })
      onClose()
    },
    [coords.lat, coords.lng, coords.source, onCapture, onClose, slot.label, slot.slot],
  )

  const capture = useCallback(async () => {
    const video = videoRef.current
    if (!video || !ready) return

    setBusy(true)
    try {
      const sourceWidth = video.videoWidth
      const sourceHeight = video.videoHeight
      if (!sourceWidth || !sourceHeight) {
        throw new Error('الكاميرا لم تجهّز الصورة بعد. انتظر لحظة ثم أعد المحاولة.')
      }

      const scale = Math.min(1, 1280 / sourceWidth)
      const width = Math.round(sourceWidth * scale)
      const height = Math.round(sourceHeight * scale)

      const canvas = document.createElement('canvas')
      canvas.width = width
      canvas.height = height
      const context = canvas.getContext('2d')
      if (!context) throw new Error('تعذّر تجهيز الصورة.')

      if (facing === 'user') {
        context.translate(width, 0)
        context.scale(-1, 1)
      }
      context.drawImage(video, 0, 0, width, height)
      // The watermark is never mirrored, even when the sensor is.
      context.setTransform(1, 0, 0, 1, 0, 0)
      paintWatermark(context, width, height)

      emit(canvas.toDataURL('image/jpeg', 0.84))
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'تعذّر التقاط الصورة.')
    } finally {
      setBusy(false)
    }
  }, [emit, facing, paintWatermark, ready])

  const handleFile = useCallback(
    async (file: File) => {
      setBusy(true)
      const objectUrl = URL.createObjectURL(file)

      try {
        const image = await new Promise<HTMLImageElement>((resolve, reject) => {
          const element = new Image()
          element.onload = () => resolve(element)
          element.onerror = () => reject(new Error('تعذّر قراءة الصورة المختارة.'))
          element.src = objectUrl
        })

        const scale = Math.min(1, 1280 / image.width)
        const width = Math.round(image.width * scale)
        const height = Math.round(image.height * scale)

        const canvas = document.createElement('canvas')
        canvas.width = width
        canvas.height = height
        const context = canvas.getContext('2d')
        if (!context) throw new Error('تعذّر تجهيز الصورة.')

        context.drawImage(image, 0, 0, width, height)
        paintWatermark(context, width, height)
        emit(canvas.toDataURL('image/jpeg', 0.84))
      } catch (cause) {
        setError(cause instanceof Error ? cause.message : 'تعذّر تجهيز الصورة.')
      } finally {
        URL.revokeObjectURL(objectUrl)
        setBusy(false)
      }
    },
    [emit, paintWatermark],
  )

  return (
    <div className="live-camera" dir="rtl" role="dialog" aria-modal="true" aria-label={slot.label}>
      <header className="live-camera-head">
        <div>
          <span className="live-eyebrow">
            <ShieldCheck size={11} aria-hidden="true" />
            توثيق الفحص
          </span>
          <strong>{slot.label}</strong>
          <small>{slot.hint}</small>
        </div>
        <button type="button" className="live-camera-close" onClick={onClose} aria-label="إغلاق الكاميرا">
          <X size={18} aria-hidden="true" />
        </button>
      </header>

      <div className="live-camera-stage">
        {error ? (
          <div className="live-camera-error">
            <span>
              <AlertTriangle size={22} aria-hidden="true" />
            </span>
            <p>{error}</p>
            <div>
              <button type="button" onClick={() => setAttempt((value) => value + 1)}>
                <RefreshCw size={14} aria-hidden="true" />
                إعادة المحاولة
              </button>
              <button type="button" onClick={() => fallbackRef.current?.click()}>
                <ImagePlus size={14} aria-hidden="true" />
                من الجهاز
              </button>
            </div>
          </div>
        ) : (
          <>
            <video
              ref={videoRef}
              playsInline
              muted
              autoPlay
              className={cn('live-camera-video', facing === 'user' && 'is-mirrored')}
            />

            <div className="live-camera-frame" aria-hidden="true">
              <i />
              <i />
              <i />
              <i />
            </div>

            <div className="live-camera-badges">
              <span className="live-camera-gps" data-source={coords.source}>
                <span aria-hidden="true" />
                {coords.source === 'gps' ? 'GPS مباشر' : 'موقع الطلب'}
              </span>
              <span className="live-camera-time" dir="rtl">{stamp}</span>
            </div>

            {!ready && (
              <div className="live-camera-loading">
                <span aria-hidden="true" />
                جارٍ تشغيل الكاميرا…
              </div>
            )}

            {ready && (
              <div className="live-camera-stamp" aria-hidden="true">
                <strong>فاحص · {request.reference}</strong>
                <span>
                  {coords.lat.toFixed(5)}, {coords.lng.toFixed(5)} ·{' '}
                  {coords.source === 'gps' ? 'GPS مباشر' : 'موقع الطلب'}
                </span>
                <small>{stamp} · {slot.label}</small>
              </div>
            )}
          </>
        )}
      </div>

      {!error && (
        <footer className="live-camera-foot">
          <button
            type="button"
            className="live-camera-side"
            onClick={() => fallbackRef.current?.click()}
            aria-label="اختيار صورة من الجهاز"
          >
            <ImagePlus size={19} aria-hidden="true" />
          </button>

          <button
            type="button"
            className="live-camera-shutter"
            disabled={!ready || busy}
            onClick={() => void capture()}
            aria-label="التقاط الصورة"
          >
            <span />
          </button>

          {canSwitch ? (
            <button
              type="button"
              className="live-camera-side"
              onClick={() => setFacing((current) => (current === 'environment' ? 'user' : 'environment'))}
              aria-label="تبديل الكاميرا"
            >
              <SwitchCamera size={19} aria-hidden="true" />
            </button>
          ) : (
            <span className="live-camera-side-space" aria-hidden="true" />
          )}
        </footer>
      )}

      <input
        ref={fallbackRef}
        type="file"
        accept="image/jpeg,image/png,image/webp,image/heic"
        capture="environment"
        className="hidden"
        onChange={(event) => {
          const file = event.target.files?.[0]
          event.target.value = ''
          if (file) void handleFile(file)
        }}
      />
    </div>
  )
}
