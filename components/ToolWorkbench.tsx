'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useState } from 'react'
import {
  ArrowLeft,
  Code2,
  GitBranch,
  GitFork,
  Pencil,
  Play,
  ShieldCheck,
  Trash2,
} from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import { runToolInSandbox } from '@/lib/sandbox'
import { formatRuns, type ToolRecord } from '@/lib/types'
import { PortDot } from './PortBadge'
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
  const [running, setRunning] = useState(false)
  const [durationMs, setDurationMs] = useState<number | null>(null)
  const [runError, setRunError] = useState<string | null>(null)
  const [runsCount, setRunsCount] = useState(tool.runs_count)
  const [showCode, setShowCode] = useState(false)
  const [deleting, setDeleting] = useState(false)

  async function handleRun() {
    setRunning(true)
    setRunError(null)

    const result = await runToolInSandbox({
      code: tool.code,
      inputs,
      inputPorts: tool.inputs,
      outputPorts: tool.outputs,
    })

    setDurationMs(result.durationMs)
    if (result.ok) {
      setOutputs(result.outputs)
      // Record run asynchronously in Supabase (trigger bumps tools.runs_count)
      const { error } = await supabase.from('tool_runs').insert({
        tool_id: tool.id,
        user_id: currentUserId,
      })
      if (!error) {
        setRunsCount((c) => c + 1)
      }
    } else {
      setRunError(result.error || 'Execution failed.')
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
    <div className="flex min-h-screen w-full flex-col pt-16">
      <div aria-hidden="true" className="ambient-bg pointer-events-none fixed inset-0 -z-10" />

      <main className="mx-auto w-full max-w-6xl space-y-6 px-6 py-8">
        {/* Top bar */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link
            href="/"
            style={{ color: 'var(--text-secondary)' }}
            className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider hover:opacity-80"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Back to Hub</span>
          </Link>

          <div className="flex flex-wrap items-center gap-2">
            <Link
              href={`/workflows?add=${tool.slug}`}
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-strong)',
                color: 'var(--text-primary)',
              }}
              className="dither-glass inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold hover:opacity-90"
            >
              <GitBranch className="h-3.5 w-3.5" style={{ color: 'var(--purple-muted)' }} />
              <span>Add to Workflow</span>
            </Link>

            <Link
              href={`/tools/new?fork=${tool.slug}`}
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-strong)',
                color: 'var(--text-primary)',
              }}
              className="dither-glass inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold hover:opacity-90"
            >
              <GitFork className="h-3.5 w-3.5" style={{ color: 'var(--accent-orange)' }} />
              <span>Fork &amp; Remix</span>
            </Link>

            {isOwner && (
              <>
                <Link
                  href={`/tools/new?edit=${tool.slug}`}
                  style={{
                    backgroundColor: 'var(--purple-solid)',
                    color: '#ffffff',
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold hover:opacity-90"
                >
                  <Pencil className="h-3.5 w-3.5" />
                  <span>Edit</span>
                </Link>
                <button
                  type="button"
                  onClick={handleDelete}
                  disabled={deleting}
                  className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-rose-500/40 bg-rose-500/10 px-2.5 py-1.5 text-xs font-semibold text-rose-300 hover:bg-rose-500/20 disabled:opacity-50"
                  title="Delete tool"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </>
            )}
          </div>
        </div>

        {/* Tool Header Card */}
        <section
          style={{
            backgroundColor: 'var(--bg-surface-expanded)',
            borderColor: 'var(--border-strong)',
          }}
          className="module-chamfer module-3d dither-glass space-y-4 border p-6"
        >
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-2.5">
                <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">{tool.name}</h1>
                <span
                  style={{ color: 'var(--text-secondary)', borderColor: 'var(--border-subtle)' }}
                  className="rounded-md border px-2 py-0.5 text-xs font-mono"
                >
                  /{tool.slug}
                </span>
              </div>
              <p style={{ color: 'var(--text-secondary)' }} className="text-sm font-medium">
                {tool.description}
              </p>
              {forkedFrom && (
                <p style={{ color: 'var(--text-secondary)' }} className="flex items-center gap-1.5 text-xs">
                  <GitFork className="h-3.5 w-3.5" style={{ color: 'var(--purple-muted)' }} />
                  <span>Forked from</span>
                  <Link
                    href={`/tools/${forkedFrom.slug}`}
                    style={{ color: 'var(--accent-orange)' }}
                    className="font-semibold hover:underline"
                  >
                    {forkedFrom.name} ({forkedFrom.author_handle})
                  </Link>
                </p>
              )}
            </div>

            <div className="flex flex-col items-end gap-1.5 text-xs font-semibold">
              <span>by {tool.author_handle}</span>
              <span style={{ color: 'var(--purple-muted)' }} className="inline-flex items-center gap-1">
                <Play className="h-3 w-3 fill-current" />
                {formatRuns(runsCount)} runs
              </span>
              <span
                style={{ color: 'var(--text-secondary)' }}
                className="inline-flex items-center gap-1 text-[11px] font-normal"
              >
                <ShieldCheck className="h-3.5 w-3.5 text-emerald-400" />
                Runs in isolated sandbox
              </span>
            </div>
          </div>

          <div
            style={{ borderColor: 'var(--border-subtle)' }}
            className="flex flex-wrap items-center gap-4 border-t pt-3 text-xs"
          >
            <div className="flex flex-wrap items-center gap-2">
              <span style={{ color: 'var(--text-secondary)' }} className="font-semibold uppercase">
                Inputs:
              </span>
              {tool.inputs.map((inp) => (
                <span key={inp.name} className="inline-flex items-center gap-1.5">
                  <PortDot type={inp.type} size="xs" />
                  <span>{inp.label || inp.name}</span>
                </span>
              ))}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <span style={{ color: 'var(--text-secondary)' }} className="font-semibold uppercase">
                Outputs:
              </span>
              {tool.outputs.map((out) => (
                <span key={out.name} className="inline-flex items-center gap-1.5">
                  <PortDot type={out.type} size="xs" />
                  <span>{out.label || out.name}</span>
                </span>
              ))}
            </div>
          </div>
        </section>

        {/* Interactive Runner: Inputs + Outputs */}
        <div className="grid gap-6 lg:grid-cols-2">
          <section
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-strong)',
            }}
            className="dither-glass flex flex-col justify-between space-y-5 rounded-xl border p-5"
          >
            <div className="space-y-4">
              <h2 className="text-xs font-bold uppercase tracking-widest">Inputs</h2>
              {tool.inputs.length === 0 ? (
                <p style={{ color: 'var(--text-secondary)' }} className="text-xs">
                  This tool takes no inputs.
                </p>
              ) : (
                tool.inputs.map((port) => (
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
                ))
              )}
            </div>

            <div className="space-y-2 pt-2">
              <button
                type="button"
                onClick={handleRun}
                disabled={running}
                style={{ backgroundColor: 'var(--purple-solid)', color: '#ffffff' }}
                className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-lg px-5 py-2.5 text-sm font-semibold shadow-md transition-opacity hover:opacity-90 disabled:opacity-50"
              >
                <Play className="h-4 w-4 fill-current" />
                <span>{running ? 'Running in sandbox...' : 'Run Tool'}</span>
              </button>
              {durationMs !== null && !runError && (
                <p style={{ color: 'var(--text-secondary)' }} className="text-center text-[11px]">
                  Completed in {durationMs} ms
                </p>
              )}
              {runError && (
                <p className="rounded-lg border border-rose-500/40 bg-rose-500/15 px-3 py-2 text-xs text-rose-300">
                  {runError}
                </p>
              )}
            </div>
          </section>

          <section
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-strong)',
            }}
            className="dither-glass space-y-4 rounded-xl border p-5"
          >
            <h2 className="text-xs font-bold uppercase tracking-widest">Outputs</h2>
            {tool.outputs.length === 0 ? (
              <p style={{ color: 'var(--text-secondary)' }} className="text-xs">
                No output ports defined.
              </p>
            ) : (
              tool.outputs.map((port) => (
                <PortOutputPreview key={port.name} port={port} value={outputs[port.name]} />
              ))
            )}
          </section>
        </div>

        {/* Wiki-style Documentation & Source Code */}
        <section
          style={{
            backgroundColor: 'var(--bg-surface)',
            borderColor: 'var(--border-strong)',
          }}
          className="dither-glass space-y-4 rounded-xl border p-6"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-xs font-bold uppercase tracking-widest">
              Documentation &amp; Source
            </h2>
            <button
              type="button"
              onClick={() => setShowCode((s) => !s)}
              style={{
                backgroundColor: 'var(--bg-input)',
                borderColor: 'var(--border-strong)',
                color: 'var(--text-primary)',
              }}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border px-3 py-1 text-xs font-semibold hover:opacity-90"
            >
              <Code2 className="h-3.5 w-3.5" style={{ color: 'var(--purple-muted)' }} />
              <span>{showCode ? 'Hide Source' : 'Inspect Source'}</span>
            </button>
          </div>

          <p className="whitespace-pre-line text-sm leading-relaxed">
            {tool.details || 'No extended documentation yet. Fork this tool to improve its docs or code.'}
          </p>

          {showCode && (
            <pre
              style={{
                backgroundColor: 'var(--bg-input)',
                borderColor: 'var(--border-subtle)',
              }}
              className="max-h-96 overflow-auto rounded-lg border p-4 text-xs font-mono leading-relaxed"
            >
              {`async function run(inputs) {\n${tool.code
                .trim()
                .split('\n')
                .map((l) => `  ${l}`)
                .join('\n')}\n}`}
            </pre>
          )}
        </section>
      </main>
    </div>
  )
}
