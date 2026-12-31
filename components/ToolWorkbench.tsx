'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useState } from 'react'
import {
  ArrowLeft,
  GitFork,
  Layers,
  Pencil,
  Play,
  ShieldCheck,
  Trash2,
} from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import { runToolInSandbox } from '@/lib/sandbox'
import { formatRuns, type ToolRecord } from '@/lib/types'
import { PortDot, PortPill } from './PortBadge'
import { PortInputControl, PortOutputPreview } from './PortValueIO'

export default function ToolWorkbench({
  tool,
  forkedFrom,
  isOwner,
  currentUserId,
}: {
  tool: ToolRecord
  forkedFrom: { slug: string; name: string; author_handle: string } | null
  isOwner: boolean
  currentUserId: string | null
}) {
  const router = useRouter()
  const [supabase] = useState(() => createClient())

  const [inputs, setInputs] = useState<Record<string, unknown>>(() => {
    const initial: Record<string, unknown> = {}
    for (const p of tool.inputs) {
      if (p.defaultValue !== undefined && p.defaultValue !== null) {
        initial[p.name] = p.defaultValue
      }
    }
    return initial
  })

  const [outputs, setOutputs] = useState<Record<string, unknown>>({})
  const [hasRun, setHasRun] = useState(false)
  const [running, setRunning] = useState(false)
  const [runError, setRunError] = useState<string | null>(null)
  const [runsCount, setRunsCount] = useState(tool.runs_count)
  const [deleting, setDeleting] = useState(false)

  const primaryType = tool.outputs[0]?.type ?? tool.inputs[0]?.type ?? 'text'

  async function handleRun() {
    setRunning(true)
    setRunError(null)

    const result = await runToolInSandbox({
      code: tool.code,
      inputs,
      inputPorts: tool.inputs,
      outputPorts: tool.outputs,
    })

    if (result.ok) {
      setOutputs(result.outputs)
      setHasRun(true)
      const { error } = await supabase.from('tool_runs').insert({
        tool_id: tool.id,
        user_id: currentUserId,
      })
      if (!error) {
        setRunsCount((c) => c + 1)
      }
    } else {
      setRunError(result.error || 'Something went wrong while running this tool. Please double-check your input.')
    }
    setRunning(false)
  }

  async function handleDelete() {
    if (!isOwner) return
    if (!window.confirm(`Delete "${tool.name}" permanently?`)) return
    setDeleting(true)
    const { error } = await supabase.from('tools').delete().eq('id', tool.id)
    if (error) {
      setRunError(error.message)
      setDeleting(false)
      return
    }
    router.push('/tools')
    router.refresh()
  }

  return (
    <main className="mx-auto w-full max-w-3xl space-y-8 px-4 py-8 sm:px-6 sm:py-12">
      {/* Friendly breadcrumb */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/tools"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-[var(--ink-soft)] hover:text-[var(--ink)]"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Back to all tools</span>
        </Link>

        <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-xs font-medium text-emerald-800">
          <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
          <span>Private — runs on your device</span>
        </span>
      </div>

      {/* Tool heading */}
      <header className="space-y-4">
        <div className="flex items-start gap-4">
          <PortDot type={primaryType} size="md" />
          <div className="space-y-1.5">
            <h1 className="font-display text-3xl font-semibold tracking-tight text-[var(--ink)] sm:text-4xl">
              {tool.name}
            </h1>
            <p className="text-base leading-relaxed text-[var(--ink-soft)]">
              {tool.description}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-[var(--ink-muted)]">
          <span>Created by {tool.author_handle}</span>
          <span>&bull;</span>
          <span>Used {formatRuns(runsCount)} times</span>
          {forkedFrom && (
            <>
              <span>&bull;</span>
              <span className="inline-flex items-center gap-1">
                <GitFork className="h-3 w-3" />
                Based on{' '}
                <Link
                  href={`/tools/${forkedFrom.slug}`}
                  className="font-semibold text-[var(--accent)] hover:underline"
                >
                  {forkedFrom.name}
                </Link>
              </span>
            </>
          )}
        </div>
      </header>

      {/* Main interactive card — clean Step 1 -> Run -> Step 2 */}
      <section className="card-surface space-y-6 rounded-3xl p-6 sm:p-8">
        <div className="space-y-4">
          <div className="flex items-center gap-2.5">
            <span
              style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent)' }}
              className="flex h-6 w-6 items-center justify-center rounded-full text-xs font-bold"
            >
              1
            </span>
            <h2 className="text-base font-bold text-[var(--ink)]">
              {tool.inputs.length === 0 ? 'Ready to start' : 'Add your input'}
            </h2>
          </div>

          {tool.inputs.length === 0 ? (
            <p className="text-sm text-[var(--ink-soft)]">
              This tool doesn&apos;t need any input. Just press the button below.
            </p>
          ) : (
            <div className="space-y-5">
              {tool.inputs.map((port) => (
                <PortInputControl
                  key={port.name}
                  port={port}
                  value={inputs[port.name]}
                  onChange={(next) =>
                    setInputs((prev) => ({
                      ...prev,
                      [port.name]: next,
                    }))
                  }
                />
              ))}
            </div>
          )}
        </div>

        <div className="space-y-3 pt-1">
          <button
            type="button"
            onClick={handleRun}
            disabled={running}
            style={{ backgroundColor: 'var(--accent)' }}
            className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-2xl px-6 py-3.5 text-base font-semibold text-white shadow-sm transition-colors hover:bg-[var(--accent-hover)] disabled:opacity-50"
          >
            <Play className="h-4 w-4 fill-current" />
            <span>{running ? 'Working on it...' : `Run ${tool.name}`}</span>
          </button>

          {runError && (
            <div
              style={{
                backgroundColor: 'var(--danger-soft)',
                borderColor: 'var(--danger-border)',
                color: 'var(--danger)',
              }}
              className="rounded-xl border px-4 py-3 text-sm"
            >
              {runError}
            </div>
          )}
        </div>

        <div className="space-y-4 border-t border-[var(--border)] pt-6">
          <div className="flex items-center gap-2.5">
            <span
              style={
                hasRun
                  ? { backgroundColor: '#dcfce7', color: '#166534' }
                  : { backgroundColor: 'var(--surface-subtle)', color: 'var(--ink-muted)' }
              }
              className="flex h-6 w-6 items-center justify-center rounded-full text-xs font-bold"
            >
              2
            </span>
            <h2 className="text-base font-bold text-[var(--ink)]">Your result</h2>
          </div>

          <div className="space-y-3">
            {tool.outputs.map((port) => (
              <PortOutputPreview key={port.name} port={port} value={outputs[port.name]} />
            ))}
          </div>
        </div>
      </section>

      {/* Wikipedia-style About section (no code exposed!) */}
      <section className="card-surface space-y-4 rounded-3xl p-6 sm:p-8">
        <h2 className="font-display text-2xl font-semibold text-[var(--ink)]">
          About this tool
        </h2>
        <p className="whitespace-pre-line text-sm leading-relaxed text-[var(--ink-soft)] sm:text-base">
          {tool.details || 'This community tool runs directly in your web browser.'}
        </p>

        <div className="grid gap-4 border-t border-[var(--border)] pt-4 sm:grid-cols-2">
          <div className="space-y-2">
            <p className="text-xs font-semibold uppercase tracking-wide text-[var(--ink-muted)]">
              What it needs
            </p>
            <div className="flex flex-wrap gap-2">
              {tool.inputs.length === 0 ? (
                <span className="text-sm text-[var(--ink-soft)]">Nothing required</span>
              ) : (
                tool.inputs.map((inp) => (
                  <PortPill key={inp.name} type={inp.type} label={inp.label || undefined} />
                ))
              )}
            </div>
          </div>

          <div className="space-y-2">
            <p className="text-xs font-semibold uppercase tracking-wide text-[var(--ink-muted)]">
              What it gives back
            </p>
            <div className="flex flex-wrap gap-2">
              {tool.outputs.map((out) => (
                <PortPill key={out.name} type={out.type} label={out.label || undefined} />
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Next-step actions */}
      <section className="flex flex-wrap items-center justify-between gap-3 pt-1">
        <div className="flex flex-wrap items-center gap-2.5">
          <Link
            href={`/workflows?add=${tool.slug}`}
            className="card-interactive inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold text-[var(--ink)]"
          >
            <Layers className="h-4 w-4 text-[var(--accent)]" />
            <span>Use in a Shortcut</span>
          </Link>

          <Link
            href={`/tools/new?fork=${tool.slug}`}
            className="card-interactive inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold text-[var(--ink)]"
          >
            <GitFork className="h-4 w-4 text-[var(--ink-soft)]" />
            <span>Make your own version</span>
          </Link>
        </div>

        {isOwner && (
          <div className="flex items-center gap-2">
            <Link
              href={`/tools/new?edit=${tool.slug}`}
              style={{ backgroundColor: 'var(--accent)' }}
              className="inline-flex items-center gap-1.5 rounded-xl px-4 py-2.5 text-sm font-semibold text-white hover:bg-[var(--accent-hover)]"
            >
              <Pencil className="h-3.5 w-3.5" />
              <span>Edit tool</span>
            </Link>
            <button
              type="button"
              onClick={handleDelete}
              disabled={deleting}
              style={{
                backgroundColor: 'var(--danger-soft)',
                borderColor: 'var(--danger-border)',
                color: 'var(--danger)',
              }}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border px-3 py-2.5 text-sm font-semibold hover:opacity-90 disabled:opacity-50"
              title="Delete tool"
            >
              <Trash2 className="h-4 w-4" />
            </button>
          </div>
        )}
      </section>
    </main>
  )
}
