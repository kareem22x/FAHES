import { NextRequest, NextResponse } from 'next/server'
import { getSession } from '@/lib/auth'
import { resolveInspectorSession } from '@/lib/field/access'
import { enforceApiRateLimit } from '@/lib/api-rate-limit'
import { isOperationalCity } from '@/lib/locations/saudi-cities'
import { createInspection, listOpenInspectionsForInspector } from '@/lib/inspection-store'
import { isValidInspectionConsent } from '@/lib/inspection-booking'
import { assertSameOrigin } from '@/lib/origin'
import { getUserById, isApprovedInspector } from '@/lib/user-store'
import { getKillSwitch } from '@/lib/system-settings'
import {
  bookingLimits,
  hasValidListingLine,
  inspectionTermsVersion,
  isOptionalMileage,
  isOptionalText,
  isOptionalVin,
  isRequiredText,
  isVehicleYear,
} from '@/types/booking'

const allowedServices = ['فحص شامل', 'فحص ميكانيكي', 'فحص هيكل وبوية', 'فحص كمبيوتر']

export async function GET() {
  const session = await resolveInspectorSession()
  if (!session) return NextResponse.json({ error: 'يجب تسجيل الدخول' }, { status: 401 })

  const user = await getUserById(session.sub)
  // The session guard above admits an owner in inspector view mode; this second
  // check is about the *feed* this account sees. An owner whose stored status is
  // not `approved` has no coverage cities of their own, so they get the empty
  // list rather than someone else's work — see the note in the field dashboard.
  if (!user || !isApprovedInspector(user)) {
    return NextResponse.json({ error: 'هذه الصفحة للفاحصين المعتمدين فقط' }, { status: 403 })
  }

  const profile = user.inspectorProfile
  return NextResponse.json({
    inspections: await listOpenInspectionsForInspector(user.id, profile?.cities ?? []),
    isOnline: profile?.isOnline ?? false,
  })
}

export async function POST(request: NextRequest) {
  const originError = assertSameOrigin(request)
  if (originError) return originError

  const session = await getSession()
  if (!session || session.role !== 'customer') {
    return NextResponse.json({ error: 'سجّل الدخول كعميل لنشر طلب فحص' }, { status: 401 })
  }
  const rateLimitResponse = await enforceApiRateLimit(request, 'inspection-create', session.sub, {
    user: 5,
    ip: 20,
    windowMs: 60 * 60_000,
  })
  if (rateLimitResponse) return rateLimitResponse

  let body: unknown
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: 'بيانات الطلب غير صالحة' }, { status: 400 })
  }

  if (!body || typeof body !== 'object') {
    return NextResponse.json({ error: 'بيانات الطلب غير صالحة' }, { status: 400 })
  }

  const payload = body as Record<string, unknown>
  const vehicle = payload.vehicle
  if (!vehicle || typeof vehicle !== 'object') {
    return NextResponse.json({ error: 'بيانات السيارة غير مكتملة' }, { status: 400 })
  }
  const car = vehicle as Record<string, unknown>
  const requiredStrings = [
    car.make,
    car.model,
    payload.city,
    payload.district,
    payload.address,
    payload.scheduledAt,
  ]
  if (requiredStrings.some((value) => typeof value !== 'string' || !value.trim())) {
    return NextResponse.json({ error: 'أكمل بيانات السيارة وموقعها وموعد الفحص' }, { status: 400 })
  }
  const killSwitch = await getKillSwitch()
  if (killSwitch.globalDisabled) {
    return NextResponse.json({ error: 'الحجز متوقف مؤقتًا من إدارة المنصة. حاول لاحقًا.' }, { status: 503 })
  }
  if (typeof payload.city === 'string' && killSwitch.disabledCities.includes(payload.city)) {
    return NextResponse.json({ error: 'الحجز غير متاح حاليًا في هذه المدينة. اختر مدينة أخرى أو حاول لاحقًا.' }, { status: 400 })
  }
  if (typeof payload.city === 'string' && !isOperationalCity(payload.city)) {
    return NextResponse.json({ error: 'التغطية متاحة حاليًا في مدن المنطقة الشرقية فقط' }, { status: 400 })
  }
  if (!isValidInspectionConsent(payload.termsAccepted, payload.termsVersion)) {
    return NextResponse.json({ error: 'وافق على التعهد الحالي قبل نشر طلب الفحص' }, { status: 400 })
  }
  if (typeof payload.notes === 'string' && !hasValidListingLine(payload.notes)) {
    return NextResponse.json({ error: 'رابط الإعلان غير صحيح. انسخه كامل ويبدأ بـ https://' }, { status: 400 })
  }
  // Mileage, colour, VIN, plate and notes may be empty, but the keys must be there
  // and anything filled in follows the same rules as the form.
  if (
    !isRequiredText(car.make, bookingLimits.make) ||
    !isRequiredText(car.model, bookingLimits.model) ||
    !isVehicleYear(car.year) ||
    !isOptionalVin(car.vin) ||
    !isOptionalText(car.color, bookingLimits.color) ||
    // Any text up to the limit, as before: other clients may format a plate differently.
    !isOptionalText(car.plateNumber, bookingLimits.plate) ||
    !isOptionalMileage(car.mileage) ||
    typeof payload.city !== 'string' ||
    !isRequiredText(payload.district, bookingLimits.district) ||
    !isRequiredText(payload.address, bookingLimits.address) ||
    typeof payload.scheduledAt !== 'string' || Number.isNaN(Date.parse(payload.scheduledAt)) ||
    Date.parse(payload.scheduledAt) < Date.now() - 60_000 ||
    !Array.isArray(payload.services) || payload.services.length === 0 ||
    payload.services.length > allowedServices.length ||
    !payload.services.every((item): item is string => typeof item === 'string' && allowedServices.includes(item)) ||
    new Set(payload.services).size !== payload.services.length ||
    !isOptionalText(payload.notes, bookingLimits.notes)
  ) {
    return NextResponse.json({ error: 'تحقق من بيانات السيارة وموقعها وموعدها ونوع الفحص' }, { status: 400 })
  }

  const user = await getUserById(session.sub)
  if (!user) return NextResponse.json({ error: 'تعذر العثور على حساب العميل' }, { status: 401 })

  try {
    const inspection = await createInspection({
      customerId: user.id,
      vehicle: {
        make: car.make.trim(),
        model: car.model.trim(),
        year: car.year,
        mileage: car.mileage,
        color: car.color.trim(),
        vin: car.vin.trim(),
        plateNumber: car.plateNumber.trim(),
      },
      city: payload.city,
      district: payload.district.trim(),
      address: payload.address.trim(),
      services: payload.services,
      scheduledAt: payload.scheduledAt,
      notes: payload.notes.trim(),
      termsVersion: inspectionTermsVersion,
    })
    return NextResponse.json({ success: true, inspectionId: inspection.id }, { status: 201 })
  } catch {
    return NextResponse.json({ error: 'تعذر حفظ الطلب. حاول مرة أخرى' }, { status: 500 })
  }
}
