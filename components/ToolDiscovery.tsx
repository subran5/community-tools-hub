'use client'

import Link from 'next/link'
import { useMemo, useState } from 'react'
import { ArrowRight, Layers, Plus, Search, ShieldCheck } from 'lucide-react'
import {
  PORT_META,
  PORT_TYPES,
  formatRuns,
  friendlySummary,
  type PortType,
  type ToolRecord,
  type WorkflowRecord,
} from '@/lib/types'
import { PortDot, PortSymbol } from './PortBadge'

const CATEGORIES: ('all' | PortType)[] = [
  'all',
  'image',
  'text',
  'number',
  'audio',
  'video',
  'json',
  'tuple',
]

export default function ToolDiscovery({
  tools,
  workflows,
}: {
  tools: ToolRecord[]
  workflows: WorkflowRecord[]
}) {
  const [query, setQuery] = useState('')
  const [selectedPort, setSelectedPort] = useState<'all' | PortType>('all')

  const filteredTools = useMemo(() => {
    const q = query.trim().toLowerCase()
    return tools.filter((tool) => {
      const matchesPort =
        selectedPort === 'all' ||
        tool.inputs.some((p) => p.type === selectedPort) ||
        tool.outputs.some((p) => p.type === selectedPort)
      if (!matchesPort) return false
      if (!q) return true
      return (
        tool.name.toLowerCase().includes(q) ||
        tool.description.toLowerCase().includes(q) ||
        tool.details.toLowerCase().includes(q) ||
        tool.inputs.some((p) => PORT_META[p.type].label.toLowerCase().includes(q)) ||
        tool.outputs.some((p) => PORT_META[p.type].label.toLowerCase().includes(q))
      )
    })
  }, [tools, query, selectedPort])

  const isFiltering = query.trim().length > 0 || selectedPort !== 'all'

  // Make sure unused import check is satisfied cleanly
  void PORT_TYPES

  return (
    <main className="mx-auto w-full max-w-6xl space-y-12 px-4 py-10 sm:px-6 sm:py-14">
      {/* Calm, inviting hero */}
      <section className="mx-auto max-w-2xl space-y-5 text-center">
        <h1 className="font-display text-4xl font-semibold tracking-tight text-[var(--ink)] sm:text-5xl">
          Simple little tools for everyday things.
        </h1>
        <p className="text-base leading-relaxed text-[var(--ink-soft)] sm:text-lg">
          Pick a tool to get something done right away, or stack a few together into a{' '}
          <Link href="/workflows" className="font-semibold text-[var(--accent)] hover:underline">
            Shortcut
          </Link>
          . Everything stays private on your device.
        </p>

        {/* Big friendly search */}
        <div className="mx-auto max-w-xl pt-2">
          <div className="card-surface flex items-center gap-3 rounded-2xl px-4 py-3.5 focus-within:border-[var(--accent)] focus-within:ring-3 focus-within:ring-[var(--accent-soft)]">
            <Search className="h-5 w-5 shrink-0 text-[var(--ink-muted)]" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="What would you like to do? (e.g. crop photo, count words)"
              className="w-full bg-transparent text-base text-[var(--ink)] placeholder:text-[var(--ink-muted)] focus:outline-none"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery('')}
                className="cursor-pointer rounded-lg px-2 py-1 text-xs font-medium text-[var(--ink-muted)] hover:bg-[var(--surface-subtle)]"
              >
                Clear
              </button>
            )}
          </div>
        </div>

        {/* Friendly category pills */}
        <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
          {CATEGORIES.map((cat) => {
            const active = selectedPort === cat
            const meta = cat === 'all' ? null : PORT_META[cat]
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedPort(cat)}
                style={
                  active
                    ? {
                        backgroundColor: 'var(--accent)',
                        color: '#ffffff',
                        borderColor: 'var(--accent)',
                      }
                    : {
                        backgroundColor: 'var(--surface)',
                        color: 'var(--ink-soft)',
                        borderColor: 'var(--border)',
                      }
                }
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-sm font-medium transition-colors hover:border-[var(--border-strong)]"
              >
                {meta && <PortSymbol type={cat as PortType} className="h-3.5 w-3.5" />}
                <span>{cat === 'all' ? 'Everything' : meta?.plural}</span>
              </button>
            )
          })}
        </div>
      </section>

      {/* Ready-made Shortcuts showcase */}
      {!isFiltering && workflows.length > 0 && (
        <section className="space-y-4">
          <div className="flex flex-wrap items-end justify-between gap-2">
            <div>
              <h2 className="font-display flex items-center gap-2 text-2xl font-semibold text-[var(--ink)]">
                <Layers className="h-5 w-5 text-[var(--accent)]" />
                <span>Popular Shortcuts</span>
              </h2>
              <p className="text-sm text-[var(--ink-soft)]">
                Tools already chained together so you can finish in one click.
              </p>
            </div>
            <Link
              href="/workflows"
              className="inline-flex items-center gap-1 text-sm font-semibold text-[var(--accent)] hover:underline"
            >
              <span>See all Shortcuts</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>

          <div className="grid gap-4 md:grid-cols-3">
            {workflows.slice(0, 3).map((wf) => (
              <Link
                key={wf.id}
                href={`/workflows?wf=${wf.slug}`}
                className="card-interactive flex flex-col justify-between gap-4 rounded-2xl p-5"
              >
                <div className="space-y-2">
                  <span
                    style={{
                      backgroundColor: 'var(--accent-soft)',
                      color: 'var(--accent)',
                    }}
                    className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold"
                  >
                    {wf.graph.nodes.length} steps
                  </span>
                  <h3 className="text-base font-bold text-[var(--ink)]">{wf.name}</h3>
                  <p className="text-sm leading-relaxed text-[var(--ink-soft)]">
                    {wf.description}
                  </p>
                </div>
                <span className="inline-flex items-center gap-1 text-sm font-semibold text-[var(--accent)]">
                  <span>Open Shortcut</span>
                  <ArrowRight className="h-4 w-4" />
                </span>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* Tools Grid */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <h2 className="font-display text-2xl font-semibold text-[var(--ink)]">
              {isFiltering ? 'Matching tools' : 'Community tools'}
            </h2>
            <p className="text-sm text-[var(--ink-soft)]">
              {filteredTools.length} {filteredTools.length === 1 ? 'tool' : 'tools'} ready to use
            </p>
          </div>
          <Link
            href="/tools"
            className="text-sm font-semibold text-[var(--accent)] hover:underline"
          >
            Browse full directory
          </Link>
        </div>

        {filteredTools.length === 0 ? (
          <div className="card-surface space-y-3 rounded-2xl p-12 text-center">
            <p className="text-base font-medium text-[var(--ink)]">
              We couldn&apos;t find a tool matching that.
            </p>
            <button
              type="button"
              onClick={() => {
                setQuery('')
                setSelectedPort('all')
              }}
              className="cursor-pointer rounded-xl bg-[var(--accent)] px-4 py-2 text-sm font-semibold text-white hover:bg-[var(--accent-hover)]"
            >
              Show all tools
            </button>
          </div>
        ) : (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {filteredTools.map((tool) => {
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
                      <h3 className="text-lg font-bold tracking-tight text-[var(--ink)]">
                        {tool.name}
                      </h3>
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
        )}
      </section>

      {/* Friendly creator invitation + privacy reassurance */}
      <section className="card-surface flex flex-col items-start justify-between gap-6 rounded-3xl p-8 sm:flex-row sm:items-center">
        <div className="max-w-xl space-y-2">
          <h2 className="font-display text-2xl font-semibold text-[var(--ink)]">
            Don&apos;t see what you need?
          </h2>
          <p className="text-sm leading-relaxed text-[var(--ink-soft)]">
            Anyone can make a new tool or customize an existing one. Regular users only ever see clean forms and results — code stays tucked away inside the builder.
          </p>
          <p className="inline-flex items-center gap-1.5 pt-1 text-xs font-medium text-emerald-800">
            <ShieldCheck className="h-4 w-4 text-emerald-600" />
            <span>Every tool runs directly on your device, so your files stay private.</span>
          </p>
        </div>
        <Link
          href="/tools/new"
          style={{ backgroundColor: 'var(--accent)' }}
          className="inline-flex shrink-0 items-center gap-2 rounded-xl px-5 py-3 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-[var(--accent-hover)]"
        >
          <Plus className="h-4 w-4" />
          <span>Make a tool</span>
        </Link>
      </section>
    </main>
  )
}
