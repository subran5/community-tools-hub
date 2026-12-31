import Link from 'next/link'
import { Suspense } from 'react'
import { redirect } from 'next/navigation'
import { Plus } from 'lucide-react'
import { createClient } from '@/lib/supabase/server'
import { mapToolRow, TOOL_COLUMNS } from '@/lib/data'
import { formatRuns, friendlySummary } from '@/lib/types'
import { PortDot } from '@/components/PortBadge'

async function ToolsCatalogLoader({
  searchParams,
}: {
  searchParams: Promise<{ tool?: string }>
}) {
  const params = await searchParams
  if (params.tool) {
    redirect(`/tools/${encodeURIComponent(params.tool)}`)
  }

  const supabase = await createClient()
  const { data } = await supabase
    .from('tools')
    .select(TOOL_COLUMNS)
    .order('runs_count', { ascending: false })

  const tools = (data ?? []).map((r) => mapToolRow(r as Record<string, unknown>))

  return (
    <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
      {tools.map((tool) => {
        const primaryType = tool.outputs[0]?.type ?? tool.inputs[0]?.type ?? 'text'
        return (
          <Link
            key={tool.id}
            href={`/tools/${tool.slug}`}
            className="card-interactive flex flex-col justify-between gap-5 rounded-2xl p-6"
          >
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-3">
                <PortDot type={primaryType} size="md" />
                <span className="text-xs font-medium text-[var(--ink-muted)]">
                  {formatRuns(tool.runs_count)} uses
                </span>
              </div>
              <div className="space-y-1.5">
                <h2 className="text-lg font-bold tracking-tight text-[var(--ink)]">
                  {tool.name}
                </h2>
                <p className="line-clamp-2 text-sm leading-relaxed text-[var(--ink-soft)]">
                  {tool.description}
                </p>
              </div>
            </div>

            <div className="flex items-center justify-between gap-2 border-t border-[var(--border)] pt-3.5 text-xs">
              <span className="font-medium text-[var(--ink-soft)]">
                {friendlySummary(tool)}
              </span>
              <span className="font-semibold text-[var(--accent)]">Open →</span>
            </div>
          </Link>
        )
      })}
    </div>
  )
}

export default function ToolsPage({
  searchParams,
}: {
  searchParams: Promise<{ tool?: string }>
}) {
  return (
    <main className="mx-auto w-full max-w-6xl space-y-8 px-4 py-10 sm:px-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-1.5">
          <h1 className="font-display text-3xl font-semibold tracking-tight text-[var(--ink)] sm:text-4xl">
            All Tools
          </h1>
          <p className="text-sm text-[var(--ink-soft)] sm:text-base">
            Every community tool in one place. Click any card to use it right away.
          </p>
        </div>
        <Link
          href="/tools/new"
          style={{ backgroundColor: 'var(--accent)' }}
          className="inline-flex items-center gap-1.5 rounded-xl px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-[var(--accent-hover)]"
        >
          <Plus className="h-4 w-4" />
          <span>Make a tool</span>
        </Link>
      </div>

      <Suspense
        fallback={
          <div className="py-12 text-center text-sm text-[var(--ink-muted)]">
            Loading tools...
          </div>
        }
      >
        <ToolsCatalogLoader searchParams={searchParams} />
      </Suspense>
    </main>
  )
}
