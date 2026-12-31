import Link from 'next/link'
import { Suspense } from 'react'
import { redirect } from 'next/navigation'
import { GitBranch, GitFork, Play, Plus, Wrench } from 'lucide-react'
import { createClient } from '@/lib/supabase/server'
import { mapToolRow, TOOL_COLUMNS } from '@/lib/data'
import { formatRuns } from '@/lib/types'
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
    <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
      {tools.map((tool) => (
        <article
          key={tool.id}
          style={{
            backgroundColor: 'var(--bg-surface)',
            borderColor: 'var(--border-strong)',
          }}
          className="module-chamfer module-3d dither-glass flex flex-col justify-between gap-4 border p-5"
        >
          <div className="space-y-2.5">
            <div className="flex items-start justify-between gap-2">
              <Link href={`/tools/${tool.slug}`} className="text-lg font-bold tracking-tight hover:underline">
                {tool.name}
              </Link>
              {tool.forked_from_id && (
                <GitFork
                  style={{ color: 'var(--purple-muted)' }}
                  className="mt-1 h-4 w-4 shrink-0"
                  aria-label="Remixed tool"
                />
              )}
            </div>
            <p style={{ color: 'var(--text-secondary)' }} className="line-clamp-2 text-xs leading-relaxed">
              {tool.description}
            </p>
            <div className="flex flex-wrap items-center gap-2 pt-1 text-[11px]">
              <div className="flex items-center gap-1">
                {tool.inputs.map((inp) => (
                  <PortDot key={inp.name} type={inp.type} size="xs" title={`in: ${inp.name} (${inp.type})`} />
                ))}
              </div>
              <span style={{ color: 'var(--text-secondary)' }}>&rarr;</span>
              <div className="flex items-center gap-1">
                {tool.outputs.map((out) => (
                  <PortDot key={out.name} type={out.type} size="xs" title={`out: ${out.name} (${out.type})`} />
                ))}
              </div>
            </div>
          </div>

          <div
            style={{ borderColor: 'var(--border-subtle)' }}
            className="flex items-center justify-between gap-2 border-t pt-3 text-xs"
          >
            <div className="flex items-center gap-3 font-semibold">
              <span>{tool.author_handle}</span>
              <span style={{ color: 'var(--text-secondary)' }} className="inline-flex items-center gap-1">
                <Play className="h-3 w-3 fill-current" />
                {formatRuns(tool.runs_count)}
              </span>
            </div>
            <div className="flex items-center gap-2">
              <Link
                href={`/workflows?add=${tool.slug}`}
                style={{ color: 'var(--purple-muted)' }}
                className="inline-flex items-center gap-1 font-semibold hover:underline"
                title="Add to workflow"
              >
                <GitBranch className="h-3.5 w-3.5" />
              </Link>
              <Link
                href={`/tools/${tool.slug}`}
                style={{ backgroundColor: 'var(--purple-solid)', color: '#ffffff' }}
                className="rounded-md px-3 py-1 font-semibold hover:opacity-90"
              >
                Open
              </Link>
            </div>
          </div>
        </article>
      ))}
    </div>
  )
}

export default function ToolsPage({
  searchParams,
}: {
  searchParams: Promise<{ tool?: string }>
}) {
  return (
    <div className="flex min-h-screen w-full flex-col pt-16">
      <div aria-hidden="true" className="ambient-bg pointer-events-none fixed inset-0 -z-10" />

      <main className="mx-auto w-full max-w-6xl space-y-8 px-6 py-8">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1">
            <h1 className="flex items-center gap-2.5 text-2xl font-bold tracking-tight">
              <Wrench style={{ color: 'var(--purple-muted)' }} className="h-6 w-6" />
              <span>Community Tools</span>
            </h1>
            <p style={{ color: 'var(--text-secondary)' }} className="text-sm">
              Run standalone browser tools, fork &amp; remix any tool, or chain them into workflows.
            </p>
          </div>
          <Link
            href="/tools/new"
            style={{ backgroundColor: 'var(--purple-solid)', color: '#ffffff' }}
            className="inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-sm font-semibold shadow-sm transition-opacity hover:opacity-90"
          >
            <Plus className="h-4 w-4" />
            <span>New Tool</span>
          </Link>
        </div>

        <Suspense
          fallback={
            <div style={{ color: 'var(--text-secondary)' }} className="text-sm">
              Loading tools...
            </div>
          }
        >
          <ToolsCatalogLoader searchParams={searchParams} />
        </Suspense>
      </main>
    </div>
  )
}
