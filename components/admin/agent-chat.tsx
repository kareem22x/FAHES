'use client'

import { useRef, useState } from 'react'
import Link from 'next/link'
import { ArrowUp, Bot, Loader2, Sparkles, UserRound } from 'lucide-react'
import { GlassPanel } from '@/components/admin/ui/glass'

/**
 * The chat panel of the admin AI assistant.
 *
 * Pure presentation + transport: it posts `{ question }` to `/api/admin/agent`
 * and renders the answer, its deep links and follow-up chips. No platform data
 * is embedded here — the snapshot is built and read on the server, so the
 * browser never receives platform-wide figures it did not ask for.
 */

type ChatLink = { label: string; href: string }

type ChatMessage = {
  id: string
  role: 'user' | 'assistant'
  text: string
  links?: ChatLink[]
  source?: 'model' | 'rules'
}

export default function AgentChat({
  greeting,
  suggestions,
  modelReady,
}: {
  greeting: string
  suggestions: string[]
  modelReady: boolean
}) {
  // The greeting is derived from the server prop (not stored in state) so it
  // follows the locale when the switcher refreshes the page.
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [input, setInput] = useState('')
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')
  const listRef = useRef<HTMLDivElement>(null)
  const idRef = useRef(0)

  function scrollToBottom() {
    requestAnimationFrame(() => {
      const node = listRef.current
      if (node) node.scrollTop = node.scrollHeight
    })
  }

  async function send(question: string) {
    const text = question.trim()
    if (!text || pending) return
    idRef.current += 1
    const userMessage: ChatMessage = { id: `u${idRef.current}`, role: 'user', text }
    setMessages((prev) => [...prev, userMessage])
    setInput('')
    setError('')
    setPending(true)
    scrollToBottom()
    try {
      const response = await fetch('/api/admin/agent', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ question: text }),
      })
      const data: {
        answer?: string
        links?: ChatLink[]
        source?: 'model' | 'rules'
        error?: string
      } = await response.json().catch(() => ({}))
      if (!response.ok || !data.answer) {
        setError(data.error || 'تعذر الحصول على إجابة. حاول مرة أخرى.')
        return
      }
      idRef.current += 1
      setMessages((prev) => [
        ...prev,
        {
          id: `a${idRef.current}`,
          role: 'assistant',
          text: data.answer as string,
          links: data.links,
          source: data.source,
        },
      ])
      scrollToBottom()
    } catch {
      setError('تعذر الاتصال بالخادم. تحقق من اتصالك ثم حاول مجددًا.')
    } finally {
      setPending(false)
    }
  }

  return (
    <GlassPanel className="flex flex-col overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#e2e1d7] px-4 py-3">
        <div className="flex items-center gap-2">
          <span className="flex size-8 items-center justify-center rounded-lg bg-[#f6efe3] text-[#8a5e2b]">
            <Sparkles size={15} />
          </span>
          <div>
            <strong className="block text-[13px] text-[#0c1c21]">المساعد الذكي</strong>
            <span className="text-[13px] text-[#5c6c71]">
              {modelReady ? 'نموذج لغوي + بيانات المنصة الحيّة' : 'محرك تحليل يعمل على بيانات المنصة الحيّة'}
            </span>
          </div>
        </div>
      </div>

      <div ref={listRef} className="flex max-h-[440px] min-h-[260px] flex-col gap-3 overflow-y-auto px-4 py-4">
        {[{ id: 'greeting', role: 'assistant' as const, text: greeting }, ...messages].map((message) => {
          const isUser = message.role === 'user'
          return (
            <div key={message.id} className={`flex gap-2 ${isUser ? 'flex-row-reverse' : ''}`}>
              <span
                className={`mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-full ${
                  isUser ? 'bg-[#0c1c21] text-white' : 'bg-[#f6efe3] text-[#8a5e2b]'
                }`}
                aria-hidden="true"
              >
                {isUser ? <UserRound size={13} /> : <Bot size={14} />}
              </span>
              <div
                className={`max-w-[85%] rounded-xl px-3.5 py-2.5 text-[13px] leading-6 ${
                  isUser ? 'bg-[#0c1c21] text-white' : 'bg-[#f6efe3] text-[#0c1c21]'
                }`}
              >
                <p className="whitespace-pre-wrap">{message.text}</p>
                {message.links && message.links.length > 0 && (
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {message.links.map((link) => (
                      <Link
                        key={link.href}
                        href={link.href}
                        className="rounded-md border border-[#d9c9ab] bg-white/70 px-2 py-1 text-[13px] font-medium text-[#8a5e2b] hover:border-[#a8763a]"
                      >
                        {link.label}
                      </Link>
                    ))}
                  </div>
                )}
                {!isUser && message.source && (
                  <span className="mt-1.5 block text-[13px] text-[#5c6c71]">
                    {message.source === 'model' ? 'إجابة نموذج ذكي' : 'إجابة محرك القواعد'}
                  </span>
                )}
              </div>
            </div>
          )
        })}
        {pending && (
          <div className="flex items-center gap-2 text-[13px] text-[#5c6c71]">
            <Loader2 size={13} className="animate-spin" />
            جارٍ تحليل بيانات المنصة…
          </div>
        )}
      </div>

      <div className="border-t border-[#e2e1d7] px-4 py-3">
        {suggestions.length > 0 && (
          <div className="mb-2 flex flex-wrap gap-1.5">
            {suggestions.map((suggestion) => (
              <button
                key={suggestion}
                type="button"
                disabled={pending}
                onClick={() => void send(suggestion)}
                className="admin-chip rounded-full border border-[#e2e1d7] bg-white px-3 py-1 text-[13px] text-[#5c6c71] transition hover:border-[#d9b473] hover:text-[#0c1c21] disabled:opacity-50"
              >
                {suggestion}
              </button>
            ))}
          </div>
        )}

        <form
          className="flex items-end gap-2"
          onSubmit={(event) => {
            event.preventDefault()
            void send(input)
          }}
        >
          <textarea
            value={input}
            onChange={(event) => setInput(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter' && !event.shiftKey) {
                event.preventDefault()
                void send(input)
              }
            }}
            rows={2}
            maxLength={500}
            placeholder="اسأل عن التذاكر، الطلبات، طلبات التقديم، الإيرادات…"
            aria-label="سؤال المساعد الذكي"
            className="min-h-11 w-full flex-1 resize-y rounded-lg border border-[#e2e1d7] px-3 py-2 text-[13px] leading-6 outline-none focus:border-[#d9b473]"
          />
          <button
            type="submit"
            disabled={pending || input.trim().length === 0}
            className="admin-btn admin-btn-sm admin-btn-solid inline-flex items-center gap-1.5 disabled:opacity-50"
          >
            {pending ? <Loader2 size={13} className="animate-spin" /> : <ArrowUp size={14} />}
            إرسال
          </button>
        </form>

        {error && (
          <p role="alert" className="mt-2 text-[13px] font-medium text-[#a8372a]">
            {error}
          </p>
        )}
      </div>
    </GlassPanel>
  )
}
