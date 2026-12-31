'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useState } from 'react'
import {
  ArrowLeft,
  Code2,
  GitFork,
  Play,
  Plus,
  Save,
  ShieldCheck,
  Trash2,
} from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import { runToolInSandbox } from '@/lib/sandbox'
import {
  PORT_META,
  PORT_TYPES,
  slugify,
  type PortDef,
  type PortType,
  type ToolRecord,
} from '@/lib/types'
import { PortInputControl, PortOutputPreview } from './PortValueIO'

const STARTER_CODE = `const text = String(inputs.text ?? '').trim();
return {
  result: text.toUpperCase()
};`

const DEFAULT_INPUTS: PortDef[] = [
  { name: 'text', type: 'text', label: 'Your text', required: true, defaultValue: 'hello world' },
]

const DEFAULT_OUTPUTS: PortDef[] = [
  { name: 'result', type: 'text', label: 'Result' },
]

export default function ToolEditor({
  mode,
  sourceTool,
  suggestedSlug,
  currentUserId,
  authorHandle,
}: {
  mode: 'create' | 'fork' | 'edit'
  sourceTool: ToolRecord | null
  suggestedSlug?: string
  currentUserId: string | null
  authorHandle: string
}) {
  const router = useRouter()
  const [supabase] = useState(() => createClient())

  const [name, setName] = useState(
    mode === 'edit' && sourceTool
      ? sourceTool.name
      : mode === 'fork' && sourceTool
        ? `${sourceTool.name} (My Version)`
        : ''
  )
  const [slug, setSlug] = useState(
    mode === 'edit' && sourceTool
      ? sourceTool.slug
      : mode === 'fork' && sourceTool
        ? suggestedSlug ?? `${sourceTool.slug}-remix`
        : ''
  )
  const [slugTouched, setSlugTouched] = useState(mode !== 'create')
  const [description, setDescription] = useState(sourceTool?.description ?? '')
  const [details, setDetails] = useState(sourceTool?.details ?? '')
  const [inputs, setInputs] = useState<PortDef[]>(
    sourceTool?.inputs.length ? sourceTool.inputs : DEFAULT_INPUTS
  )
  const [outputs, setOutputs] = useState<PortDef[]>(
    sourceTool?.outputs.length ? sourceTool.outputs : DEFAULT_OUTPUTS
  )
  const [code, setCode] = useState(sourceTool?.code ?? STARTER_CODE)
  const [isPublic, setIsPublic] = useState(sourceTool?.is_public ?? true)

  const [testInputs, setTestInputs] = useState<Record<string, unknown>>(() => {
    const initial: Record<string, unknown> = {}
    const list = sourceTool?.inputs.length ? sourceTool.inputs : DEFAULT_INPUTS
    for (const p of list) {
      if (p.defaultValue !== undefined && p.defaultValue !== null) initial[p.name] = p.defaultValue
    }
    return initial
  })
  const [testOutputs, setTestOutputs] = useState<Record<string, unknown>>({})
  const [testError, setTestError] = useState<string | null>(null)
  const [testing, setTesting] = useState(false)

  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState<string | null>(null)

  function handleNameChange(next: string) {
    setName(next)
    if (!slugTouched && mode !== 'edit') {
      setSlug(slugify(next))
    }
  }

  function updatePort(kind: 'in' | 'out', idx: number, patch: Partial<PortDef>) {
    const setter = kind === 'in' ? setInputs : setOutputs
    setter((prev) => prev.map((p, i) => (i === idx ? { ...p, ...patch } : p)))
  }

  function addPort(kind: 'in' | 'out') {
    const setter = kind === 'in' ? setInputs : setOutputs
    setter((prev) => [
      ...prev,
      {
        name: kind === 'in' ? `input_${prev.length + 1}` : `output_${prev.length + 1}`,
        type: 'text',
        label: kind === 'in' ? `Input ${prev.length + 1}` : `Result ${prev.length + 1}`,
        required: false,
      },
    ])
  }

  function removePort(kind: 'in' | 'out', idx: number) {
    const setter = kind === 'in' ? setInputs : setOutputs
    setter((prev) => prev.filter((_, i) => i !== idx))
  }

  async function handleTestRun() {
    setTesting(true)
    setTestError(null)
    const res = await runToolInSandbox({
      code,
      inputs: testInputs,
      inputPorts: inputs,
      outputPorts: outputs,
    })
    if (res.ok) {
      setTestOutputs(res.outputs)
    } else {
      setTestError(res.error || 'Could not run your code.')
    }
    setTesting(false)
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault()
    if (!currentUserId) {
      router.push('/login')
      return
    }
    setSaveError(null)

    const cleanSlug = slugify(slug || name)
    if (!name.trim()) {
      setSaveError('Please give your tool a name.')
      return
    }
    if (cleanSlug.length < 2) {
      setSaveError('The web address needs at least 2 letters or numbers.')
      return
    }
    if (!code.trim()) {
      setSaveError('Please add some code to tell the tool what to do.')
      return
    }

    const cleanInputs = inputs.map((p, i) => ({
      ...p,
      name: p.name.trim().replace(/[^a-zA-Z0-9_]/g, '_') || `input_${i + 1}`,
      label: (p.label || p.name).trim(),
    }))
    const cleanOutputs = outputs.map((p, i) => ({
      ...p,
      name: p.name.trim().replace(/[^a-zA-Z0-9_]/g, '_') || `output_${i + 1}`,
      label: (p.label || p.name).trim(),
    }))

    setSaving(true)

    if (mode === 'edit' && sourceTool) {
      const { error } = await supabase
        .from('tools')
        .update({
          name: name.trim(),
          description: description.trim(),
          details: details.trim(),
          inputs: cleanInputs,
          outputs: cleanOutputs,
          code,
          is_public: isPublic,
        })
        .eq('id', sourceTool.id)

      setSaving(false)
      if (error) {
        setSaveError(error.message)
        return
      }
      router.push(`/tools/${sourceTool.slug}`)
      router.refresh()
      return
    }

    const { error } = await supabase.from('tools').insert({
      slug: cleanSlug,
      name: name.trim(),
      description: description.trim(),
      details: details.trim(),
      author_id: currentUserId,
      author_handle: authorHandle,
      forked_from_id: mode === 'fork' && sourceTool ? sourceTool.id : null,
      inputs: cleanInputs,
      outputs: cleanOutputs,
      code,
      is_public: isPublic,
    })

    setSaving(false)
    if (error) {
      setSaveError(
        error.code === '23505'
          ? `A tool with address "${cleanSlug}" already exists. Please choose another.`
          : error.message
      )
      return
    }

    router.push(`/tools/${cleanSlug}`)
    router.refresh()
  }

  return (
    <main className="mx-auto w-full max-w-6xl space-y-6 px-4 py-8 sm:px-6 sm:py-10">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href={sourceTool ? `/tools/${sourceTool.slug}` : '/tools'}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-[var(--ink-soft)] hover:text-[var(--ink)]"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Back</span>
        </Link>

        {!currentUserId && (
          <Link
            href="/login"
            className="rounded-full bg-amber-50 px-3.5 py-1.5 text-xs font-semibold text-amber-900 border border-amber-200 hover:bg-amber-100"
          >
            Sign in to publish (you can still test your tool below)
          </Link>
        )}
      </div>

      <header className="space-y-1.5">
        <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[var(--accent)]">
          <Code2 className="h-4 w-4" />
          <span>Creator Studio</span>
        </div>
        <h1 className="font-display flex items-center gap-2.5 text-3xl font-semibold tracking-tight text-[var(--ink)]">
          {mode === 'fork' && <GitFork className="h-6 w-6 text-[var(--accent)]" />}
          <span>
            {mode === 'edit'
              ? `Edit ${sourceTool?.name ?? 'tool'}`
              : mode === 'fork'
                ? `Customize ${sourceTool?.name ?? 'tool'}`
                : 'Make a new tool'}
          </span>
        </h1>
        <p className="text-sm text-[var(--ink-soft)]">
          Only people creating or editing tools see this page. Everyone else gets a clean, simple form.
        </p>
      </header>

      <form onSubmit={handleSave} className="grid gap-6 lg:grid-cols-5">
        <div className="space-y-6 lg:col-span-3">
          {/* Basic details */}
          <section className="card-surface space-y-4 rounded-2xl p-6">
            <h2 className="text-sm font-bold text-[var(--ink)]">1. Name &amp; description</h2>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-[var(--ink-soft)]">
                  Tool name
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => handleNameChange(e.target.value)}
                  placeholder="e.g. Make Text Uppercase"
                  className="w-full rounded-xl border border-[var(--border-strong)] bg-white px-3.5 py-2 text-sm text-[var(--ink)] focus:border-[var(--accent)] focus:outline-none focus:ring-3 focus:ring-[var(--accent-soft)]"
                />
              </div>
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-[var(--ink-soft)]">
                  Web address (slug)
                </label>
                <input
                  type="text"
                  required
                  disabled={mode === 'edit'}
                  value={slug}
                  onChange={(e) => {
                    setSlugTouched(true)
                    setSlug(slugify(e.target.value))
                  }}
                  placeholder="make-text-uppercase"
                  className="w-full rounded-xl border border-[var(--border-strong)] bg-white px-3.5 py-2 font-mono text-sm text-[var(--ink)] focus:border-[var(--accent)] focus:outline-none disabled:bg-[var(--surface-subtle)] disabled:opacity-70"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-[var(--ink-soft)]">
                Short summary (shown on the card)
              </label>
              <input
                type="text"
                maxLength={280}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Explain in one friendly sentence what this tool does"
                className="w-full rounded-xl border border-[var(--border-strong)] bg-white px-3.5 py-2 text-sm text-[var(--ink)] focus:border-[var(--accent)] focus:outline-none focus:ring-3 focus:ring-[var(--accent-soft)]"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-[var(--ink-soft)]">
                Helpful instructions (shown under &ldquo;About this tool&rdquo;)
              </label>
              <textarea
                rows={3}
                value={details}
                onChange={(e) => setDetails(e.target.value)}
                placeholder="Tips for everyday users — write plainly with no jargon..."
                className="w-full rounded-xl border border-[var(--border-strong)] bg-white px-3.5 py-2 text-sm text-[var(--ink)] focus:border-[var(--accent)] focus:outline-none focus:ring-3 focus:ring-[var(--accent-soft)]"
              />
            </div>

            <label className="flex cursor-pointer items-center gap-2 text-sm text-[var(--ink-soft)]">
              <input
                type="checkbox"
                checked={isPublic}
                onChange={(e) => setIsPublic(e.target.checked)}
                className="h-4 w-4 accent-[var(--accent)]"
              />
              <span>Share publicly so anyone can use or remix this tool</span>
            </label>
          </section>

          {/* Inputs & Outputs */}
          <section className="card-surface space-y-5 rounded-2xl p-6">
            <h2 className="text-sm font-bold text-[var(--ink)]">2. What it takes &amp; gives back</h2>
            {(['in', 'out'] as const).map((kind) => {
              const list = kind === 'in' ? inputs : outputs
              return (
                <div key={kind} className="space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold uppercase tracking-wide text-[var(--ink-muted)]">
                      {kind === 'in' ? 'Inputs (what the user gives)' : 'Outputs (what the user gets)'}
                    </span>
                    <button
                      type="button"
                      onClick={() => addPort(kind)}
                      className="inline-flex cursor-pointer items-center gap-1 text-xs font-semibold text-[var(--accent)] hover:underline"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      Add
                    </button>
                  </div>
                  {list.map((p, idx) => (
                    <div key={idx} className="flex flex-wrap items-center gap-2">
                      <input
                        type="text"
                        value={p.name}
                        onChange={(e) => updatePort(kind, idx, { name: e.target.value })}
                        placeholder="variable"
                        className="w-28 rounded-xl border border-[var(--border-strong)] bg-white px-2.5 py-2 font-mono text-xs text-[var(--ink)]"
                      />
                      <input
                        type="text"
                        value={p.label ?? ''}
                        onChange={(e) => updatePort(kind, idx, { label: e.target.value })}
                        placeholder="Friendly label"
                        className="min-w-32 flex-1 rounded-xl border border-[var(--border-strong)] bg-white px-2.5 py-2 text-xs text-[var(--ink)]"
                      />
                      <select
                        value={p.type}
                        onChange={(e) =>
                          updatePort(kind, idx, { type: e.target.value as PortType })
                        }
                        className="rounded-xl border border-[var(--border-strong)] bg-white px-2.5 py-2 text-xs font-medium text-[var(--ink)]"
                      >
                        {PORT_TYPES.map((t) => (
                          <option key={t} value={t}>
                            {PORT_META[t].label}
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        onClick={() => removePort(kind, idx)}
                        className="cursor-pointer rounded-lg p-2 text-[var(--danger)] hover:bg-[var(--danger-soft)]"
                        title="Remove"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )
            })}
          </section>

          {/* Code editor (creator only!) */}
          <section className="card-surface space-y-3 rounded-2xl p-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-bold text-[var(--ink)]">3. Tool code (JavaScript)</h2>
              <span className="inline-flex items-center gap-1 text-xs text-emerald-800">
                <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
                Sandboxed inside the browser
              </span>
            </div>
            <div className="rounded-xl border border-[var(--border-strong)] bg-[#1e1e1e] p-4 text-slate-100">
              <div className="mb-1 font-mono text-xs text-slate-400">
                async function run(inputs) {'{'}
              </div>
              <textarea
                rows={12}
                value={code}
                onChange={(e) => setCode(e.target.value)}
                spellCheck={false}
                className="w-full bg-transparent font-mono text-xs leading-relaxed text-emerald-100 focus:outline-none"
              />
              <div className="mt-1 font-mono text-xs text-slate-400">{'}'}</div>
            </div>
          </section>

          {saveError && (
            <div
              style={{
                backgroundColor: 'var(--danger-soft)',
                borderColor: 'var(--danger-border)',
                color: 'var(--danger)',
              }}
              className="rounded-xl border px-4 py-3 text-sm"
            >
              {saveError}
            </div>
          )}

          <button
            type="submit"
            disabled={saving}
            style={{ backgroundColor: 'var(--accent)' }}
            className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-2xl px-6 py-3.5 text-base font-semibold text-white shadow-sm transition-colors hover:bg-[var(--accent-hover)] disabled:opacity-50"
          >
            <Save className="h-4 w-4" />
            <span>
              {saving
                ? 'Saving...'
                : !currentUserId
                  ? 'Sign in to publish tool'
                  : mode === 'edit'
                    ? 'Save changes'
                    : mode === 'fork'
                      ? 'Publish my version'
                      : 'Publish tool'}
            </span>
          </button>
        </div>

        {/* Live test preview */}
        <aside className="lg:col-span-2">
          <div className="card-surface sticky top-24 space-y-5 rounded-2xl p-6">
            <div>
              <h2 className="text-sm font-bold text-[var(--ink)]">Live preview</h2>
              <p className="text-xs text-[var(--ink-muted)]">
                This is how everyday users will experience your tool.
              </p>
            </div>

            <div className="space-y-3">
              {inputs.map((port, idx) => (
                <PortInputControl
                  key={`${port.name}-${idx}`}
                  port={port}
                  value={testInputs[port.name]}
                  compact
                  onChange={(next) =>
                    setTestInputs((prev) => ({
                      ...prev,
                      [port.name]: next,
                    }))
                  }
                />
              ))}
            </div>

            <button
              type="button"
              onClick={handleTestRun}
              disabled={testing}
              style={{ backgroundColor: 'var(--accent)' }}
              className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold text-white hover:bg-[var(--accent-hover)] disabled:opacity-50"
            >
              <Play className="h-4 w-4 fill-current" />
              <span>{testing ? 'Testing...' : 'Test run'}</span>
            </button>

            {testError && (
              <div
                style={{
                  backgroundColor: 'var(--danger-soft)',
                  borderColor: 'var(--danger-border)',
                  color: 'var(--danger)',
                }}
                className="rounded-xl border px-3 py-2 text-xs"
              >
                {testError}
              </div>
            )}

            <div className="space-y-3 border-t border-[var(--border)] pt-4">
              {outputs.map((port, idx) => (
                <PortOutputPreview
                  key={`${port.name}-${idx}`}
                  port={port}
                  value={testOutputs[port.name]}
                  compact
                />
              ))}
            </div>
          </div>
        </aside>
      </form>
    </main>
  )
}
