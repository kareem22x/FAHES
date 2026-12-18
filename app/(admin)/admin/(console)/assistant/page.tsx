import Link from 'next/link'
import { ArrowUpLeft, Sparkles } from 'lucide-react'
import AgentChat from '@/components/admin/agent-chat'
import { GlassBadge, GlassPanel } from '@/components/admin/ui/glass'
import { requireAdminPage } from '@/lib/admin/rbac'
import {
  agentModelConfigured,
  agentSuggestions,
  buildAgentGreeting,
  buildAgentInsights,
  buildAgentSnapshot,
} from '@/lib/admin/agent'
import { getLocale } from '@/lib/i18n/server'

export const dynamic = 'force-dynamic'

export const metadata = { title: 'المساعد الذكي' }

/**
 * `/admin/assistant` — the console's AI assistant.
 *
 * The snapshot is built once on the server for the insight cards and greeting,
 * and rebuilt per question inside `/api/admin/agent`, so the cards and the chat
 * can never be more than one request apart from the database.
 */
export default async function AdminAssistantPage() {
  await requireAdminPage()

  const locale = await getLocale()
  const snapshot = await buildAgentSnapshot()
  const insights = buildAgentInsights(snapshot, locale)
  const greeting = buildAgentGreeting(snapshot, locale)
  const modelReady = agentModelConfigured()

  return (
    <div className="flex flex-col gap-4">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-base font-bold text-[#0c1c21]">
            <Sparkles size={16} className="text-[#8a5e2b]" />
            المساعد الذكي
          </h1>
          <p className="mt-1 text-[13px] text-[#5c6c71]">
            يقرأ بيانات المنصة الحيّة ويجيب عن أسئلتك بالأرقام — مع روابط مباشرة للصفحة المعنية.
          </p>
        </div>
        <GlassBadge tone={modelReady ? 'good' : 'neutral'}>
          {modelReady ? 'نموذج ذكي مُفعَّل' : 'محرك قواعد محلي'}
        </GlassBadge>
      </header>

      <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3" aria-label="مؤشرات سريعة">
        {insights.map((insight) => (
          <Link
            key={insight.label}
            href={insight.href}
            className="group rounded-xl border border-[#e2e1d7] bg-white p-4 transition hover:border-[#d9b473] hover:shadow-sm"
          >
            <div className="flex items-start justify-between gap-2">
              <span className="text-[13px] text-[#5c6c71]">{insight.label}</span>
              <ArrowUpLeft size={13} className="mt-0.5 shrink-0 text-[#cfcec3] transition group-hover:text-[#8a5e2b]" />
            </div>
            <p
              className={`mt-2 text-2xl font-semibold ${
                insight.tone === 'bad'
                  ? 'text-[#a8372a]'
                  : insight.tone === 'warn'
                    ? 'text-[#8a5e2b]'
                    : insight.tone === 'good'
                      ? 'text-[#146b4a]'
                      : 'text-[#0c1c21]'
              }`}
            >
              {insight.value}
            </p>
            <p className="mt-1 text-[13px] leading-5 text-[#5c6c71]">{insight.hint}</p>
          </Link>
        ))}
      </section>

      <AgentChat greeting={greeting} suggestions={agentSuggestions(locale)} modelReady={modelReady} />

      <GlassPanel className="p-4">
        <p className="text-[13px] leading-6 text-[#5c6c71]">
          كل إجابة تُبنى من قراءة حيّة لقاعدة البيانات لحظة السؤال. عند ضبط{' '}
          <code className="admin-code" dir="ltr">ADMIN_AGENT_API_KEY</code> (أو{' '}
          <code className="admin-code" dir="ltr">OPENAI_API_KEY</code>) تُصاغ الإجابة عبر نموذج لغوي
          متوافق مع OpenAI، وإلا يجيب محرك القواعد المحلي من نفس البيانات — فلا تتوقف الميزة ولا
          يختلق المساعد أرقامًا.
        </p>
      </GlassPanel>
    </div>
  )
}
