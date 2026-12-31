'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useState } from 'react'
import {
  ArrowLeft,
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
  { name: 'text', type: 'text', label: 'Text', required: true, defaultValue: 'hello toolhub' },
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
        ? `${sourceTool.name} (Remix)`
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
  const [durationMs, setDurationMs] = useState<number | null>(null)

  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState<string | null>(null)

  function handleNameChange(next: string) {
    setName(next)
    if (!slugTouched && mode !== 'edit') {
      setSlug(slugify(next))
    }
  }

  function updatePort(
    kind: 'in' | 'out',
    idx: number,
    patch: Partial<PortDef>
  ) {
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
        label: kind === 'in' ? `Input ${prev.length + 1}` : `Output ${prev.length + 1}`,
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
    setDurationMs(res.durationMs)
    if (res.ok) {
      setTestOutputs(res.outputs)
    } else {
      setTestError(res.error || 'Execution error.')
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
      setSaveError('Slug must be at least 2 characters (letters, numbers, hyphens).')
      return
    }
    if (!code.trim()) {
      setSaveError('Tool code cannot be empty.')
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
          ? `A tool with slug "${cleanSlug}" already exists. Try a different slug.`
          : error.message
      )
      return
    }

    router.push(`/tools/${cleanSlug}`)
    router.refresh()
  }

  return (
    <div className="flex min-h-screen w-full flex-col pt-16">
      <div aria-hidden="true" className="ambient-bg pointer-events-none fixed inset-0 -z-10" />

      <main className="mx-auto w-full max-w-6xl space-y-6 px-6 py-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link
            href={sourceTool ? `/tools/${sourceTool.slug}` : '/tools'}
            style={{ color: 'var(--text-secondary)' }}
            className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider hover:opacity-80"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Back</span>
          </Link>

          {!currentUserId && (
            <Link
              href="/login"
              style={{
                backgroundColor: 'var(--accent-orange-soft)',
                borderColor: 'var(--accent-orange)',
                color: 'var(--accent-orange)',
              }}
              className="rounded-lg border px-3 py-1.5 text-xs font-semibold"
            >
              Log in to save &amp; publish (you can still test below)
            </Link>
          )}
        </div>

        <div className="space-y-1">
          <h1 className="flex items-center gap-2.5 text-2xl font-bold tracking-tight">
            {mode === 'fork' && <GitFork style={{ color: 'var(--accent-orange)' }} className="h-6 w-6" />}
            <span>
              {mode === 'edit'
                ? `Edit ${sourceTool?.name ?? 'Tool'}`
                : mode === 'fork'
                  ? `Fork & Remix ${sourceTool?.name ?? 'Tool'}`
                  : 'Create a New Tool'}
            </span>
          </h1>
          <p style={{ color: 'var(--text-secondary)' }} className="text-sm">
            Define typed input/output ports and write an async JS body returning an object keyed by output port names.
          </p>
        </div>

        <form onSubmit={handleSave} className="grid gap-6 lg:grid-cols-5">
          {/* Left 3 cols: Metadata, Ports, Code */}
          <div className="space-y-6 lg:col-span-3">
            <section
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-strong)',
              }}
              className="dither-glass space-y-4 rounded-xl border p-5"
            >
              <h2 className="text-xs font-bold uppercase tracking-widest">Tool Info</h2>
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1">
                  <label className="block text-xs font-semibold">Name</label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => handleNameChange(e.target.value)}
                    placeholder="e.g. Title Case Converter"
                    style={{
                      backgroundColor: 'var(--bg-input)',
                      borderColor: 'var(--border-strong)',
                      color: 'var(--text-primary)',
                    }}
                    className="w-full rounded-lg border px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[var(--purple-muted)]"
                  />
                </div>
                <div className="space-y-1">
                  <label className="block text-xs font-semibold">Slug (URL ID)</label>
                  <input
                    type="text"
                    required
                    disabled={mode === 'edit'}
                    value={slug}
                    onChange={(e) => {
                      setSlugTouched(true)
                      setSlug(slugify(e.target.value))
                    }}
                    placeholder="title-case-converter"
                    style={{
                      backgroundColor: 'var(--bg-input)',
                      borderColor: 'var(--border-strong)',
                      color: 'var(--text-primary)',
                    }}
                    className="w-full rounded-lg border px-3 py-2 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-[var(--purple-muted)] disabled:opacity-60"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="block text-xs font-semibold">Short Description</label>
                <input
                  type="text"
                  maxLength={280}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="One-line summary shown on the tool card"
                  style={{
                    backgroundColor: 'var(--bg-input)',
                    borderColor: 'var(--border-strong)',
                    color: 'var(--text-primary)',
                  }}
                  className="w-full rounded-lg border px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[var(--purple-muted)]"
                />
              </div>

              <div className="space-y-1">
                <label className="block text-xs font-semibold">Wiki Documentation</label>
                <textarea
                  rows={3}
                  value={details}
                  onChange={(e) => setDetails(e.target.value)}
                  placeholder="Explain how this tool works, expected formats, and good workflow pairings..."
                  style={{
                    backgroundColor: 'var(--bg-input)',
                    borderColor: 'var(--border-strong)',
                    color: 'var(--text-primary)',
                  }}
                  className="w-full rounded-lg border px-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-[var(--purple-muted)]"
                />
              </div>

              <label className="flex cursor-pointer items-center gap-2 text-xs font-medium">
                <input
                  type="checkbox"
                  checked={isPublic}
                  onChange={(e) => setIsPublic(e.target.checked)}
                />
                <span>Public (visible on the community hub and forkable)</span>
              </label>
            </section>

            {/* Ports builder */}
            <section
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-strong)',
              }}
              className="dither-glass space-y-5 rounded-xl border p-5"
            >
              {(['in', 'out'] as const).map((kind) => {
                const list = kind === 'in' ? inputs : outputs
                return (
                  <div key={kind} className="space-y-2.5">
                    <div className="flex items-center justify-between">
                      <h2 className="text-xs font-bold uppercase tracking-widest">
                        {kind === 'in' ? 'Input Ports' : 'Output Ports'}
                      </h2>
                      <button
                        type="button"
                        onClick={() => addPort(kind)}
                        style={{ color: 'var(--accent-orange)' }}
                        className="inline-flex cursor-pointer items-center gap-1 text-xs font-semibold hover:underline"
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
                          placeholder="key"
                          style={{
                            backgroundColor: 'var(--bg-input)',
                            borderColor: 'var(--border-strong)',
                            color: 'var(--text-primary)',
                          }}
                          className="w-28 rounded-lg border px-2.5 py-1.5 text-xs font-mono"
                        />
                        <input
                          type="text"
                          value={p.label ?? ''}
                          onChange={(e) => updatePort(kind, idx, { label: e.target.value })}
                          placeholder="Label"
                          style={{
                            backgroundColor: 'var(--bg-input)',
                            borderColor: 'var(--border-strong)',
                            color: 'var(--text-primary)',
                          }}
                          className="min-w-28 flex-1 rounded-lg border px-2.5 py-1.5 text-xs"
                        />
                        <select
                          value={p.type}
                          onChange={(e) =>
                            updatePort(kind, idx, { type: e.target.value as PortType })
                          }
                          style={{
                            backgroundColor: 'var(--bg-input)',
                            borderColor: 'var(--border-strong)',
                            color: 'var(--text-primary)',
                          }}
                          className="rounded-lg border px-2 py-1.5 text-xs"
                        >
                          {PORT_TYPES.map((t) => (
                            <option key={t} value={t}>
                              {t}
                            </option>
                          ))}
                        </select>
                        <button
                          type="button"
                          onClick={() => removePort(kind, idx)}
                          className="cursor-pointer rounded p-1.5 text-rose-400 hover:bg-rose-500/15"
                          title="Remove port"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )
              })}
            </section>

            {/* Code Editor */}
            <section
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-strong)',
              }}
              className="dither-glass space-y-3 rounded-xl border p-5"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-xs font-bold uppercase tracking-widest">
                  Sandbox JS Function Body
                </h2>
                <span
                  style={{ color: 'var(--text-secondary)' }}
                  className="inline-flex items-center gap-1 text-[11px]"
                >
                  <ShieldCheck className="h-3.5 w-3.5 text-emerald-400" />
                  Runs isolated (no network/DOM access)
                </span>
              </div>
              <div style={{ color: 'var(--text-secondary)' }} className="text-xs font-mono">
                async function run(inputs) {'{'}
              </div>
              <textarea
                rows={12}
                value={code}
                onChange={(e) => setCode(e.target.value)}
                spellCheck={false}
                style={{
                  backgroundColor: 'var(--bg-input)',
                  borderColor: 'var(--border-strong)',
                  color: 'var(--text-primary)',
                }}
                className="w-full rounded-lg border p-3 text-xs font-mono leading-relaxed focus:outline-none focus:ring-2 focus:ring-[var(--purple-muted)]"
              />
              <div style={{ color: 'var(--text-secondary)' }} className="text-xs font-mono">
                {'}'}
              </div>
            </section>

            {saveError && (
              <p className="rounded-lg border border-rose-500/40 bg-rose-500/15 px-4 py-2.5 text-sm text-rose-300">
                {saveError}
              </p>
            )}

            <button
              type="submit"
              disabled={saving}
              style={{ backgroundColor: 'var(--purple-solid)', color: '#ffffff' }}
              className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-lg px-5 py-3 text-sm font-semibold shadow-md transition-opacity hover:opacity-90 disabled:opacity-50"
            >
              <Save className="h-4 w-4" />
              <span>
                {saving
                  ? 'Saving...'
                  : !currentUserId
                    ? 'Log in to Publish Tool'
                    : mode === 'edit'
                      ? 'Save Changes'
                      : mode === 'fork'
                        ? 'Publish Fork'
                        : 'Publish Tool'}
              </span>
            </button>
          </div>

          {/* Right 2 cols: Live Sandbox Preview */}
          <aside className="space-y-4 lg:col-span-2">
            <div
              style={{
                backgroundColor: 'var(--bg-surface-expanded)',
                borderColor: 'var(--border-strong)',
              }}
              className="module-chamfer module-3d dither-glass sticky top-20 space-y-4 border p-5"
            >
              <h2 className="text-xs font-bold uppercase tracking-widest">Live Test Sandbox</h2>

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
                style={{ backgroundColor: 'var(--accent-orange)', color: '#181304' }}
                className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-lg px-4 py-2 text-sm font-bold transition-opacity hover:opacity-90 disabled:opacity-50"
              >
                <Play className="h-4 w-4 fill-current" />
                <span>{testing ? 'Testing...' : 'Test Run'}</span>
              </button>

              {durationMs !== null && !testError && (
                <p style={{ color: 'var(--text-secondary)' }} className="text-center text-[11px]">
                  Ran in {durationMs} ms
                </p>
              )}

              {testError && (
                <p className="rounded-lg border border-rose-500/40 bg-rose-500/15 px-3 py-2 text-xs text-rose-300">
                  {testError}
                </p>
              )}

              <div className="space-y-2.5 pt-1">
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
    </div>
  )
}
