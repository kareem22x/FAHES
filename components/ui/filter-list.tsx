'use client'

import { useState, type ReactNode } from 'react'
import { Search } from 'lucide-react'

export type FilterListItem = {
  id: string
  /** Everything the search looks in. */
  text: string
  tags?: string[]
  node: ReactNode
}

/** «أحمد» finds «احمد», and «٢٠٢١» finds «2021». */
export function normalizeSearch(value: string): string {
  return value
    .toLowerCase()
    .replace(/[\u064b-\u0652\u0640]/g, '')
    .replace(/[أإآ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .replace(/[٠-٩]/g, (digit) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(digit)))
    .replace(/\s+/g, ' ')
    .trim()
}

/** Search and tabs over cards the server already rendered. */
export default function FilterList({
  items,
  tabs = [],
  searchLabel,
  empty = 'ما فيه نتيجة. جرّب كلمة ثانية.',
  className,
  searchFrom = 4,
}: {
  items: FilterListItem[]
  tabs?: { key: string; label: string }[]
  searchLabel: string
  empty?: string
  className?: string
  /** A search box over three cards is only clutter. */
  searchFrom?: number
}) {
  const [query, setQuery] = useState('')
  const [tab, setTab] = useState('')
  const words = normalizeSearch(query).split(' ').filter(Boolean)
  const usedTabs = tabs
    .map((item) => ({ ...item, count: items.filter((entry) => entry.tags?.includes(item.key)).length }))
    .filter((item) => item.count > 0)
  const visible = items.filter((item) => {
    if (tab && !item.tags?.includes(tab)) return false
    const text = normalizeSearch(item.text)
    return words.every((word) => text.includes(word))
  })
  const showTabs = usedTabs.length > 1

  return (
    <>
      {(showTabs || items.length >= searchFrom) && (
        <div className="ui-filter">
          {showTabs && (
            <div className="ui-filter-tabs" role="group" aria-label="تصفية القائمة">
              <button type="button" aria-pressed={tab === ''} onClick={() => setTab('')}>الكل <span>{items.length}</span></button>
              {usedTabs.map((item) => (
                <button key={item.key} type="button" aria-pressed={tab === item.key} onClick={() => setTab(item.key)}>{item.label} <span>{item.count}</span></button>
              ))}
            </div>
          )}
          {items.length >= searchFrom && (
            <label className="ui-filter-search">
              <Search size={17} aria-hidden="true" />
              <input type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder={searchLabel} aria-label={searchLabel} />
            </label>
          )}
        </div>
      )}
      {visible.length === 0
        ? <p role="status" className="ui-filter-empty">{empty}</p>
        : <div className={className}>{visible.map((item) => <div key={item.id} className="ui-filter-item">{item.node}</div>)}</div>}
    </>
  )
}
