'use client'

import { useEffect } from 'react'
import { useI18n } from '@/lib/i18n/client'
import { hasArabic, translate } from '@/lib/i18n/translate'

/**
 * Client-side translation overlay for the English locale.
 *
 * The codebase writes its copy directly in Arabic across ~170 files. Rather
 * than wrapping every string in a `t()` call, this runtime walks the rendered
 * DOM while the locale is English and swaps Arabic text nodes and the
 * user-facing attributes (`placeholder`, `aria-label`, `title`, `alt`) for
 * their dictionary entry. A `MutationObserver` keeps up with client-rendered
 * content (tables, modals, toasts), and the original strings are remembered so
 * switching back to Arabic restores the page without a reload.
 *
 * Anything without a dictionary entry stays Arabic — the fallback is the
 * source text, never a blank or a key.
 */
const SKIP_SELECTOR =
  'script,style,noscript,code,pre,textarea,[data-i18n-skip],[translate="no"],[contenteditable="true"]'
// Attributes (placeholder, aria-label…) are still translated on textareas and
// inputs — only their text content is left alone.
const ATTR_SKIP_SELECTOR =
  'script,style,noscript,code,pre,[data-i18n-skip],[translate="no"],[contenteditable="true"]'

const ATTRS = ['placeholder', 'aria-label', 'title', 'alt'] as const

const originalTexts = new WeakMap<Text, string>()
const originalAttrs = new WeakMap<Element, Map<string, string>>()
const touchedTexts = new Set<Text>()
const touchedAttrs = new Set<Element>()

function skipped(node: Node): boolean {
  const element = node.nodeType === Node.ELEMENT_NODE ? (node as Element) : node.parentElement
  if (!element) return true
  if (element.closest('head')) return true
  return Boolean(element.closest(SKIP_SELECTOR))
}

function translateTextNode(node: Text) {
  const current = node.nodeValue
  if (!current || !hasArabic(current)) return
  const next = translate(current, 'en')
  if (next === current) return
  const stored = originalTexts.get(node)
  // React may write a fresh Arabic string over an already-translated node.
  if (stored !== current) originalTexts.set(node, current)
  touchedTexts.add(node)
  node.nodeValue = next
}

function translateAttributes(element: Element) {
  for (const name of ATTRS) {
    const value = element.getAttribute(name)
    if (!value || !hasArabic(value)) continue
    const next = translate(value, 'en')
    if (next === value) continue
    let map = originalAttrs.get(element)
    if (!map) {
      map = new Map()
      originalAttrs.set(element, map)
    }
    if (!map.has(name)) map.set(name, value)
    touchedAttrs.add(element)
    element.setAttribute(name, next)
  }
  if (
    element instanceof HTMLInputElement &&
    (element.type === 'submit' || element.type === 'button') &&
    hasArabic(element.value)
  ) {
    const next = translate(element.value, 'en')
    if (next !== element.value) {
      let map = originalAttrs.get(element)
      if (!map) {
        map = new Map()
        originalAttrs.set(element, map)
      }
      if (!map.has('value')) map.set('value', element.value)
      touchedAttrs.add(element)
      element.value = next
    }
  }
}

function walkText(root: Node) {
  if (root.nodeType === Node.TEXT_NODE) {
    if (!skipped(root)) translateTextNode(root as Text)
    return
  }
  if (root.nodeType !== Node.ELEMENT_NODE && root.nodeType !== Node.DOCUMENT_FRAGMENT_NODE) return
  if (root.nodeType === Node.ELEMENT_NODE) {
    const element = root as Element
    if (element.matches(ATTR_SKIP_SELECTOR)) return
    translateAttributes(element)
  }
  if (root.nodeType === Node.ELEMENT_NODE && (root as Element).matches(SKIP_SELECTOR)) return
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
  let node: Node | null = walker.nextNode()
  while (node) {
    if (!skipped(node)) translateTextNode(node as Text)
    node = walker.nextNode()
  }
  if (root instanceof Element || root instanceof DocumentFragment) {
    for (const element of root.querySelectorAll('[placeholder],[aria-label],[title],[alt]')) {
      if (!element.closest(ATTR_SKIP_SELECTOR)) translateAttributes(element)
    }
  }
}

function restoreAll() {
  for (const node of touchedTexts) {
    const original = originalTexts.get(node)
    if (original !== undefined && node.isConnected) node.nodeValue = original
  }
  for (const element of touchedAttrs) {
    const map = originalAttrs.get(element)
    if (!map || !element.isConnected) continue
    for (const [name, value] of map) {
      if (name === 'value' && element instanceof HTMLInputElement) element.value = value
      else element.setAttribute(name, value)
    }
  }
  touchedTexts.clear()
  touchedAttrs.clear()
}

export default function I18nRuntime() {
  const { locale } = useI18n()

  useEffect(() => {
    if (typeof document === 'undefined') return

    if (locale !== 'en') {
      restoreAll()
      return
    }

    // The document title lives in <head>, outside the body walk. Titles are
    // composed as «page | brand», so translate each segment on its own.
    const translateTitle = () => {
      if (!hasArabic(document.title)) return
      const next = document.title
        .split(' | ')
        .map((part) => translate(part, 'en'))
        .join(' | ')
      if (next !== document.title) document.title = next
    }
    translateTitle()

    let observer: MutationObserver | null = null
    let scheduled = false
    const queue: Node[] = []

    function flush() {
      scheduled = false
      if (observer) observer.disconnect()
      const batch = queue.splice(0, queue.length)
      for (const node of batch) {
        if (node.isConnected) walkText(node)
      }
      translateTitle()
      if (observer) {
        observer.takeRecords()
        observe()
      }
    }

    function observe() {
      if (!observer) return
      observer.observe(document.body, {
        childList: true,
        subtree: true,
        characterData: true,
        attributes: true,
        attributeFilter: [...ATTRS],
      })
    }

    if (document.body) walkText(document.body)

    observer = new MutationObserver((records) => {
      for (const record of records) {
        if (record.type === 'childList') {
          record.addedNodes.forEach((node) => queue.push(node))
        } else {
          queue.push(record.target)
        }
      }
      if (queue.length === 0 || scheduled) return
      scheduled = true
      requestAnimationFrame(flush)
    })
    observe()

    return () => {
      if (observer) observer.disconnect()
      queue.length = 0
    }
  }, [locale])

  return null
}
