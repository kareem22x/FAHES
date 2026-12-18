'use client'

import { useRef, useState, type KeyboardEvent as ReactKeyboardEvent, type ReactNode } from 'react'
import { useRouter } from 'next/navigation'
import { ChevronDown } from 'lucide-react'

type Option = { value: string; label: string }

/** Two answers open the booking form with the city and the service filled in. */
export function QuickRequest({ cities, services }: { cities: Option[]; services: Option[] }) {
  const router = useRouter()
  const [city, setCity] = useState('')
  const [service, setService] = useState(services[0]?.value ?? '')

  return (
    <form
      className="gv-quick"
      onSubmit={(event) => {
        event.preventDefault()
        const query = new URLSearchParams()
        if (city) query.set('city', city)
        if (service) query.set('service', service)
        router.push(`/requests/new?${query.toString()}`)
      }}
    >
      <div className="gv-quick-head">
        <span className="gv-quick-kicker">نشر الطلب بدون أي مبلغ</span>
        <h2>ابدأ طلب فحص</h2>
      </div>
      <label>
        <span>مدينة السيارة</span>
        <span className="gv-select">
          <select required value={city} onChange={(event) => setCity(event.target.value)}>
            <option value="" disabled>اختر المدينة</option>
            {cities.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
          </select>
          <ChevronDown size={20} aria-hidden="true" />
        </span>
      </label>
      <label>
        <span>نوع الفحص</span>
        <span className="gv-select">
          <select value={service} onChange={(event) => setService(event.target.value)}>
            {services.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
          </select>
          <ChevronDown size={20} aria-hidden="true" />
        </span>
      </label>
      <button type="submit" className="gv-btn">ابدأ الطلب</button>
    </form>
  )
}

export function ServiceTabs({ tabs }: { tabs: { id: string; label: string; content: ReactNode }[] }) {
  const [active, setActive] = useState(0)
  const refs = useRef<(HTMLButtonElement | null)[]>([])

  function onKeyDown(event: ReactKeyboardEvent) {
    const step = event.key === 'ArrowLeft' ? 1 : event.key === 'ArrowRight' ? -1 : 0
    if (!step) return
    event.preventDefault()
    const next = (active + step + tabs.length) % tabs.length
    setActive(next)
    refs.current[next]?.focus()
  }

  return (
    <div className="gv-tabs reveal">
      <div role="tablist" aria-label="تفاصيل الخدمة" onKeyDown={onKeyDown}>
        {tabs.map((tab, index) => (
          <button
            key={tab.id}
            ref={(node) => { refs.current[index] = node }}
            type="button"
            role="tab"
            id={`gv-tab-${tab.id}`}
            aria-controls={`gv-panel-${tab.id}`}
            aria-selected={index === active}
            tabIndex={index === active ? 0 : -1}
            onClick={() => setActive(index)}
          >
            {tab.label}
          </button>
        ))}
      </div>
      {tabs.map((tab, index) => (
        <div key={tab.id} role="tabpanel" id={`gv-panel-${tab.id}`} aria-labelledby={`gv-tab-${tab.id}`} hidden={index !== active}>
          {tab.content}
        </div>
      ))}
    </div>
  )
}
