'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useMemo, useRef, useState } from 'react'
import {
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  GitFork,
  Layers,
  Play,
  Plus,
  Save,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import { executeWorkflowGraph, topologicalSort, type WorkflowNodeRun } from '@/lib/sandbox'
import {
  PORT_META,
  friendlySummary,
  slugify,
  type ToolRecord,
  type WorkflowEdge,
  type WorkflowGraph,
  type WorkflowNode,
  type WorkflowRecord,
} from '@/lib/types'
import { PortDot, PortPill } from './PortBadge'
import { PortInputControl, PortOutputPreview } from './PortValueIO'

type ShortcutStep = {
  id: string
  toolSlug: string
  constInputs: Record<string, unknown>
  /** Maps an input port name -> source step index (manual override removes entry) */
  manualInputs: Record<string, boolean>
}

function graphToSteps(
  graph: WorkflowGraph,
  toolsBySlug: Record<string, ToolRecord>
): ShortcutStep[] {
  const { order } = topologicalSort(graph)
  const orderedIds = order.length === graph.nodes.length ? order : graph.nodes.map((n) => n.id)
  const nodeMap = new Map(graph.nodes.map((n) => [n.id, n]))

  return orderedIds
    .map((id) => nodeMap.get(id))
    .filter((n): n is WorkflowNode => Boolean(n && toolsBySlug[n.toolSlug]))
    .map((n) => ({
      id: n.id,
      toolSlug: n.toolSlug,
      constInputs: { ...(n.constInputs ?? {}) },
      manualInputs: {},
    }))
}

function findAutoLink(
  steps: ShortcutStep[],
  stepIndex: number,
  inputPortName: string,
  inputPortType: string,
  toolsBySlug: Record<string, ToolRecord>
): { fromStepIndex: number; fromNode: string; fromPort: string; fromToolName: string } | null {
  for (let i = stepIndex - 1; i >= 0; i--) {
    const prev = steps[i]
    const prevTool = toolsBySlug[prev.toolSlug]
    if (!prevTool) continue
    const match = prevTool.outputs.find((o) => o.type === inputPortType)
    if (match) {
      return {
        fromStepIndex: i,
        fromNode: prev.id,
        fromPort: match.name,
        fromToolName: prevTool.name,
      }
    }
  }
  void inputPortName
  return null
}

function stepsToGraph(
  steps: ShortcutStep[],
  toolsBySlug: Record<string, ToolRecord>
): WorkflowGraph {
  const nodes: WorkflowNode[] = steps.map((step, i) => ({
    id: step.id,
    toolSlug: step.toolSlug,
    x: 80 + i * 360,
    y: 140,
    constInputs: step.constInputs,
  }))

  const edges: WorkflowEdge[] = []
  steps.forEach((step, idx) => {
    const tool = toolsBySlug[step.toolSlug]
    if (!tool) return
    for (const inp of tool.inputs) {
      if (step.manualInputs[inp.name]) continue
      const link = findAutoLink(steps, idx, inp.name, inp.type, toolsBySlug)
      if (link) {
        edges.push({
          id: `e-${link.fromNode}-${step.id}-${inp.name}`,
          fromNode: link.fromNode,
          fromPort: link.fromPort,
          toNode: step.id,
          toPort: inp.name,
        })
      }
    }
  })

  return { nodes, edges }
}

export default function WorkflowBuilder({
  tools,
  savedWorkflows,
  initialWorkflow,
  initialAddSlug,
  currentUserId,
  authorHandle,
}: {
  tools: ToolRecord[]
  savedWorkflows: WorkflowRecord[]
  initialWorkflow: WorkflowRecord | null
  initialAddSlug: string | null
  currentUserId: string | null
  authorHandle: string
}) {
  const router = useRouter()
  const [supabase] = useState(() => createClient())
  const idCounterRef = useRef(1)

  const toolsBySlug = useMemo(
    () => Object.fromEntries(tools.map((t) => [t.slug, t])),
    [tools]
  )

  const [workflowId, setWorkflowId] = useState<string | null>(initialWorkflow?.id ?? null)
  const [workflowOwnerId, setWorkflowOwnerId] = useState<string | null>(
    initialWorkflow?.author_id ?? null
  )
  const [name, setName] = useState(initialWorkflow?.name ?? 'My new Shortcut')
  const [description, setDescription] = useState(initialWorkflow?.description ?? '')
  const [isPublic, setIsPublic] = useState(initialWorkflow?.is_public ?? true)

  const [steps, setSteps] = useState<ShortcutStep[]>(() => {
    if (initialWorkflow) return graphToSteps(initialWorkflow.graph, toolsBySlug)
    if (initialAddSlug && toolsBySlug[initialAddSlug]) {
      return [
        {
          id: 'step-start',
          toolSlug: initialAddSlug,
          constInputs: {},
          manualInputs: {},
        },
      ]
    }
    return []
  })

  const [pickerOpen, setPickerOpen] = useState(false)
  const [running, setRunning] = useState(false)
  const [runError, setRunError] = useState<string | null>(null)
  const [stepRuns, setStepRuns] = useState<Record<string, WorkflowNodeRun>>({})

  const [saving, setSaving] = useState(false)
  const [saveMessage, setSaveMessage] = useState<{ type: 'ok' | 'err'; text: string } | null>(null)

  const isOwner = Boolean(workflowId && workflowOwnerId === currentUserId)

  // Suggest tools whose input matches the last step's output!
  const lastStepTool = steps.length > 0 ? toolsBySlug[steps[steps.length - 1].toolSlug] : null
  const lastOutputTypes = useMemo(
    () => new Set((lastStepTool?.outputs ?? []).map((o) => o.type)),
    [lastStepTool]
  )
  const suggestedTools = useMemo(
    () =>
      lastOutputTypes.size === 0
        ? []
        : tools.filter((t) => t.inputs.some((inp) => lastOutputTypes.has(inp.type))),
    [tools, lastOutputTypes]
  )
  const otherTools = useMemo(() => {
    const suggestedSlugs = new Set(suggestedTools.map((t) => t.slug))
    return tools.filter((t) => !suggestedSlugs.has(t.slug))
  }, [tools, suggestedTools])

  function makeStepId() {
    const seq = idCounterRef.current
    idCounterRef.current += 1
    return `step-${seq}`
  }

  function addStep(toolSlug: string) {
    setSteps((prev) => [
      ...prev,
      { id: makeStepId(), toolSlug, constInputs: {}, manualInputs: {} },
    ])
    setPickerOpen(false)
    setRunError(null)
  }

  function removeStep(index: number) {
    const target = steps[index]
    setSteps((prev) => prev.filter((_, i) => i !== index))
    if (target) {
      setStepRuns((prev) => {
        const next = { ...prev }
        delete next[target.id]
        return next
      })
    }
  }

  function moveStep(index: number, delta: -1 | 1) {
    const nextIdx = index + delta
    if (nextIdx < 0 || nextIdx >= steps.length) return
    setSteps((prev) => {
      const copy = [...prev]
      const [item] = copy.splice(index, 1)
      copy.splice(nextIdx, 0, item)
      return copy
    })
  }

  function loadShortcut(wf: WorkflowRecord) {
    setWorkflowId(wf.id)
    setWorkflowOwnerId(wf.author_id)
    setName(wf.name)
    setDescription(wf.description)
    setIsPublic(wf.is_public)
    setSteps(graphToSteps(wf.graph, toolsBySlug))
    setStepRuns({})
    setRunError(null)
    setSaveMessage(null)
    setPickerOpen(false)
  }

  function startNewShortcut() {
    setWorkflowId(null)
    setWorkflowOwnerId(null)
    setName('My new Shortcut')
    setDescription('')
    setSteps([])
    setStepRuns({})
    setRunError(null)
    setSaveMessage(null)
    setPickerOpen(true)
  }

  async function handleRun() {
    if (steps.length === 0) {
      setRunError('Add at least one step to run this Shortcut.')
      return
    }
    setRunning(true)
    setRunError(null)
    setStepRuns({})

    const graph = stepsToGraph(steps, toolsBySlug)
    const result = await executeWorkflowGraph(graph, toolsBySlug, (update) => {
      setStepRuns((prev) => ({ ...prev, [update.nodeId]: update }))
    })
    if (!result.ok && result.error) {
      setRunError(result.error)
    }
    setRunning(false)
  }

  async function handleSave(asCopy = false) {
    if (!currentUserId) {
      router.push('/login')
      return
    }
    if (!name.trim()) {
      setSaveMessage({ type: 'err', text: 'Please give your Shortcut a name first.' })
      return
    }
    setSaving(true)
    setSaveMessage(null)

    const graph = stepsToGraph(steps, toolsBySlug)

    if (isOwner && !asCopy && workflowId) {
      const { error } = await supabase
        .from('workflows')
        .update({
          name: name.trim(),
          description: description.trim(),
          graph,
          is_public: isPublic,
        })
        .eq('id', workflowId)

      setSaving(false)
      if (error) {
        setSaveMessage({ type: 'err', text: error.message })
      } else {
        setSaveMessage({ type: 'ok', text: 'Saved!' })
        router.refresh()
      }
      return
    }

    const baseSlug = slugify(name) || 'shortcut'
    const uniqueSlug = `${baseSlug}-${crypto.randomUUID().slice(0, 6)}`
    const { data, error } = await supabase
      .from('workflows')
      .insert({
        slug: uniqueSlug,
        name: asCopy ? `${name.trim()} (Copy)` : name.trim(),
        description: description.trim(),
        author_id: currentUserId,
        author_handle: authorHandle,
        forked_from_id: workflowId,
        graph,
        is_public: isPublic,
      })
      .select('id, author_id')
      .single()

    setSaving(false)
    if (error || !data) {
      setSaveMessage({ type: 'err', text: error?.message ?? 'Could not save this Shortcut.' })
      return
    }

    setWorkflowId(String(data.id))
    setWorkflowOwnerId(String(data.author_id))
    setSaveMessage({ type: 'ok', text: 'Saved to your Shortcuts!' })
    router.refresh()
  }

  const lastStep = steps.length > 0 ? steps[steps.length - 1] : null
  const finalTool = lastStep ? toolsBySlug[lastStep.toolSlug] : null
  const finalRun = lastStep ? stepRuns[lastStep.id] : null

  return (
    <main className="mx-auto w-full max-w-4xl space-y-8 px-4 py-8 sm:px-6 sm:py-12">
      {/* Friendly intro */}
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-1.5">
          <h1 className="font-display flex items-center gap-2.5 text-3xl font-semibold tracking-tight text-[var(--ink)] sm:text-4xl">
            <Layers className="h-7 w-7 text-[var(--accent)]" />
            <span>Shortcuts</span>
          </h1>
          <p className="text-sm text-[var(--ink-soft)] sm:text-base">
            Stack tools together like a recipe. Each step automatically passes its result to the next.
          </p>
        </div>

        <button
          type="button"
          onClick={startNewShortcut}
          className="card-interactive inline-flex cursor-pointer items-center gap-1.5 rounded-xl px-4 py-2.5 text-sm font-semibold text-[var(--ink)]"
        >
          <Plus className="h-4 w-4 text-[var(--accent)]" />
          <span>New Shortcut</span>
        </button>
      </header>

      {/* Ready-made Shortcut switcher */}
      {savedWorkflows.length > 0 && (
        <section className="space-y-2.5">
          <p className="text-xs font-semibold uppercase tracking-wide text-[var(--ink-muted)]">
            Try a ready-made Shortcut
          </p>
          <div className="h-scroll-clean flex gap-3 pb-1">
            {savedWorkflows.map((wf) => {
              const selected = workflowId === wf.id
              return (
                <button
                  key={wf.id}
                  type="button"
                  onClick={() => loadShortcut(wf)}
                  style={
                    selected
                      ? {
                          backgroundColor: 'var(--accent-soft)',
                          borderColor: 'var(--accent)',
                        }
                      : {
                          backgroundColor: 'var(--surface)',
                          borderColor: 'var(--border)',
                        }
                  }
                  className="flex w-64 shrink-0 cursor-pointer flex-col gap-1 rounded-2xl border p-4 text-left transition-colors hover:border-[var(--border-strong)]"
                >
                  <span className="line-clamp-1 text-sm font-bold text-[var(--ink)]">
                    {wf.name}
                  </span>
                  <span className="line-clamp-2 text-xs leading-relaxed text-[var(--ink-soft)]">
                    {wf.description || `${wf.graph.nodes.length} steps`}
                  </span>
                </button>
              )
            })}
          </div>
        </section>
      )}

      {/* Main Shortcut Recipe */}
      <section className="card-surface space-y-6 rounded-3xl p-6 sm:p-8">
        <div className="flex flex-col gap-4 border-b border-[var(--border)] pb-6 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0 flex-1 space-y-2">
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Name your Shortcut"
              className="font-display w-full rounded-xl bg-transparent text-2xl font-semibold text-[var(--ink)] focus:bg-[var(--surface-subtle)] focus:px-2 focus:outline-none sm:text-3xl"
            />
            <input
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Add a short description (optional)"
              className="w-full rounded-xl bg-transparent text-sm text-[var(--ink-soft)] focus:bg-[var(--surface-subtle)] focus:px-2 focus:outline-none"
            />
          </div>

          <div className="flex shrink-0 flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleRun}
              disabled={running || steps.length === 0}
              style={{ backgroundColor: 'var(--accent)' }}
              className="inline-flex cursor-pointer items-center gap-2 rounded-xl px-5 py-2.5 text-sm font-semibold text-white shadow-xs hover:bg-[var(--accent-hover)] disabled:opacity-50"
            >
              <Play className="h-4 w-4 fill-current" />
              <span>{running ? 'Running...' : 'Run Shortcut'}</span>
            </button>

            {workflowId && !isOwner && (
              <button
                type="button"
                onClick={() => handleSave(true)}
                disabled={saving}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-[var(--border)] bg-white px-3.5 py-2.5 text-sm font-semibold text-[var(--ink)] hover:border-[var(--border-strong)] disabled:opacity-50"
              >
                <GitFork className="h-4 w-4" />
                <span>Copy</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => handleSave(false)}
              disabled={saving}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-[var(--border)] bg-white px-3.5 py-2.5 text-sm font-semibold text-[var(--ink)] hover:border-[var(--border-strong)] disabled:opacity-50"
            >
              <Save className="h-4 w-4" />
              <span>{saving ? 'Saving...' : currentUserId ? 'Save' : 'Sign in to save'}</span>
            </button>
          </div>
        </div>

        {(runError || saveMessage) && (
          <div className="space-y-2">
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
            {saveMessage && (
              <div
                className={`rounded-xl border px-4 py-3 text-sm ${
                  saveMessage.type === 'ok'
                    ? 'border-[var(--accent-border)] bg-[var(--accent-soft)] text-[var(--accent)]'
                    : 'border-[var(--danger-border)] bg-[var(--danger-soft)] text-[var(--danger)]'
                }`}
              >
                {saveMessage.text}
              </div>
            )}
          </div>
        )}

        {/* Vertical Steps */}
        {steps.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-[var(--border-strong)] bg-[var(--surface-subtle)] p-10 text-center space-y-3">
            <p className="text-base font-semibold text-[var(--ink)]">
              Let&apos;s build your first Shortcut
            </p>
            <p className="mx-auto max-w-md text-sm text-[var(--ink-soft)]">
              Start by picking a tool below. You can add as many steps as you want and we&apos;ll automatically connect them for you.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {steps.map((step, idx) => {
              const tool = toolsBySlug[step.toolSlug]
              const run = stepRuns[step.id]
              if (!tool) return null

              return (
                <div key={step.id} className="space-y-3">
                  {idx > 0 && (
                    <div className="flex justify-center">
                      <span className="inline-flex items-center gap-1 rounded-full bg-[var(--surface-subtle)] px-3 py-1 text-xs font-medium text-[var(--ink-muted)]">
                        <ArrowDown className="h-3.5 w-3.5 text-[var(--accent)]" />
                        <span>Then</span>
                      </span>
                    </div>
                  )}

                  <article className="rounded-2xl border border-[var(--border)] bg-[var(--canvas)] p-5 space-y-4">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="flex items-start gap-3">
                        <span
                          style={{
                            backgroundColor: run?.status === 'ok' ? '#dcfce7' : 'var(--surface)',
                            color: run?.status === 'ok' ? '#166534' : 'var(--accent)',
                            borderColor: run?.status === 'ok' ? '#86efac' : 'var(--border)',
                          }}
                          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border text-sm font-bold"
                        >
                          {run?.status === 'ok' ? (
                            <CheckCircle2 className="h-4 w-4" />
                          ) : (
                            idx + 1
                          )}
                        </span>
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <h3 className="text-base font-bold text-[var(--ink)]">{tool.name}</h3>
                            <Link
                              href={`/tools/${tool.slug}`}
                              className="text-xs font-medium text-[var(--ink-muted)] hover:text-[var(--accent)] hover:underline"
                            >
                              open alone
                            </Link>
                          </div>
                          <p className="text-xs text-[var(--ink-soft)]">{tool.description}</p>
                        </div>
                      </div>

                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => moveStep(idx, -1)}
                          disabled={idx === 0}
                          className="cursor-pointer rounded-lg p-1.5 text-[var(--ink-muted)] hover:bg-white disabled:opacity-30"
                          title="Move up"
                        >
                          <ArrowUp className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => moveStep(idx, 1)}
                          disabled={idx === steps.length - 1}
                          className="cursor-pointer rounded-lg p-1.5 text-[var(--ink-muted)] hover:bg-white disabled:opacity-30"
                          title="Move down"
                        >
                          <ArrowDown className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => removeStep(idx)}
                          className="cursor-pointer rounded-lg p-1.5 text-[var(--danger)] hover:bg-[var(--danger-soft)]"
                          title="Remove step"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>

                    {/* Step inputs — auto-linked when possible! */}
                    {tool.inputs.length > 0 && (
                      <div className="space-y-3 pl-0 sm:pl-11">
                        {tool.inputs.map((inp) => {
                          const autoLink = findAutoLink(
                            steps,
                            idx,
                            inp.name,
                            inp.type,
                            toolsBySlug
                          )
                          const isAuto = Boolean(autoLink && !step.manualInputs[inp.name])

                          if (isAuto && autoLink) {
                            return (
                              <div
                                key={inp.name}
                                style={{
                                  backgroundColor: 'var(--accent-soft)',
                                  borderColor: 'var(--accent-border)',
                                }}
                                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border px-3.5 py-2.5 text-sm"
                              >
                                <span className="text-[var(--ink)]">
                                  <strong>{inp.label || inp.name}</strong> uses the result from{' '}
                                  <strong className="text-[var(--accent)]">
                                    Step {autoLink.fromStepIndex + 1} ({autoLink.fromToolName})
                                  </strong>
                                </span>
                                <button
                                  type="button"
                                  onClick={() =>
                                    setSteps((prev) =>
                                      prev.map((s, i) =>
                                        i === idx
                                          ? {
                                              ...s,
                                              manualInputs: {
                                                ...s.manualInputs,
                                                [inp.name]: true,
                                              },
                                            }
                                          : s
                                      )
                                    )
                                  }
                                  className="cursor-pointer text-xs font-semibold text-[var(--ink-soft)] hover:underline"
                                >
                                  Enter manually
                                </button>
                              </div>
                            )
                          }

                          return (
                            <div key={inp.name} className="space-y-1">
                              <PortInputControl
                                port={inp}
                                compact
                                value={step.constInputs[inp.name]}
                                onChange={(next) =>
                                  setSteps((prev) =>
                                    prev.map((s, i) =>
                                      i === idx
                                        ? {
                                            ...s,
                                            constInputs: {
                                              ...s.constInputs,
                                              [inp.name]: next,
                                            },
                                          }
                                        : s
                                    )
                                  )
                                }
                              />
                              {autoLink && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setSteps((prev) =>
                                      prev.map((s, i) => {
                                        if (i !== idx) return s
                                        const nextManual = { ...s.manualInputs }
                                        delete nextManual[inp.name]
                                        return { ...s, manualInputs: nextManual }
                                      })
                                    )
                                  }
                                  className="cursor-pointer text-xs font-semibold text-[var(--accent)] hover:underline"
                                >
                                  Use result from Step {autoLink.fromStepIndex + 1} instead
                                </button>
                              )}
                            </div>
                          )
                        })}
                      </div>
                    )}

                    {/* Inline step error or intermediate result */}
                    {run?.error && (
                      <div
                        style={{
                          backgroundColor: 'var(--danger-soft)',
                          borderColor: 'var(--danger-border)',
                          color: 'var(--danger)',
                        }}
                        className="rounded-xl border px-3.5 py-2.5 text-xs sm:ml-11"
                      >
                        {run.error}
                      </div>
                    )}

                    {run?.status === 'ok' && idx < steps.length - 1 && (
                      <div className="space-y-2 sm:pl-11">
                        {tool.outputs.map((out) => (
                          <PortOutputPreview
                            key={out.name}
                            port={out}
                            value={run.outputs[out.name]}
                            compact
                          />
                        ))}
                      </div>
                    )}
                  </article>
                </div>
              )
            })}
          </div>
        )}

        {/* Add Next Step picker */}
        <div className="space-y-4">
          {!pickerOpen ? (
            <button
              type="button"
              onClick={() => setPickerOpen(true)}
              className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-2xl border border-dashed border-[var(--border-strong)] bg-[var(--surface-subtle)] px-4 py-3.5 text-sm font-semibold text-[var(--ink)] transition-colors hover:border-[var(--accent)] hover:bg-[var(--accent-soft)] hover:text-[var(--accent)]"
            >
              <Plus className="h-4 w-4" />
              <span>{steps.length === 0 ? 'Pick your first tool' : 'Add another step'}</span>
            </button>
          ) : (
            <div className="rounded-2xl border border-[var(--border-strong)] bg-[var(--surface-subtle)] p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-[var(--ink)]">
                  {steps.length === 0 ? 'Choose your first tool' : 'Choose the next step'}
                </h3>
                <button
                  type="button"
                  onClick={() => setPickerOpen(false)}
                  className="cursor-pointer rounded-lg p-1 text-[var(--ink-muted)] hover:bg-white"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              {suggestedTools.length > 0 && (
                <div className="space-y-2">
                  <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--accent)]">
                    <Sparkles className="h-3.5 w-3.5" />
                    <span>Works great after {lastStepTool?.name}</span>
                  </p>
                  <div className="grid gap-2.5 sm:grid-cols-2">
                    {suggestedTools.map((tool) => (
                      <button
                        key={tool.slug}
                        type="button"
                        onClick={() => addStep(tool.slug)}
                        className="card-interactive flex cursor-pointer items-start gap-3 rounded-xl p-3.5 text-left"
                      >
                        <PortDot
                          type={tool.outputs[0]?.type ?? tool.inputs[0]?.type ?? 'text'}
                          size="sm"
                        />
                        <div className="min-w-0">
                          <p className="text-sm font-bold text-[var(--ink)]">{tool.name}</p>
                          <p className="line-clamp-1 text-xs text-[var(--ink-soft)]">
                            {friendlySummary(tool)}
                          </p>
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div className="space-y-2">
                {suggestedTools.length > 0 && (
                  <p className="text-xs font-semibold text-[var(--ink-muted)]">All other tools</p>
                )}
                <div className="grid gap-2.5 sm:grid-cols-2">
                  {otherTools.map((tool) => (
                    <button
                      key={tool.slug}
                      type="button"
                      onClick={() => addStep(tool.slug)}
                      className="flex cursor-pointer items-start gap-3 rounded-xl border border-[var(--border)] bg-white p-3.5 text-left transition-colors hover:border-[var(--border-strong)]"
                    >
                      <PortDot
                        type={tool.outputs[0]?.type ?? tool.inputs[0]?.type ?? 'text'}
                        size="sm"
                      />
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-[var(--ink)]">{tool.name}</p>
                        <p className="line-clamp-1 text-xs text-[var(--ink-soft)]">
                          {tool.description}
                        </p>
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Highlighted Final Result */}
        {finalTool && finalRun?.status === 'ok' && (
          <div className="space-y-3 rounded-2xl border-2 border-emerald-200 bg-emerald-50/70 p-5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-emerald-900">
                <CheckCircle2 className="h-5 w-5 text-emerald-600" />
                <h3 className="text-base font-bold">Final result</h3>
              </div>
              {finalTool.outputs[0] && (
                <PortPill
                  type={finalTool.outputs[0].type}
                  label={PORT_META[finalTool.outputs[0].type].label}
                  size="xs"
                />
              )}
            </div>
            {finalTool.outputs.map((out) => (
              <PortOutputPreview key={out.name} port={out} value={finalRun.outputs[out.name]} />
            ))}
          </div>
        )}

        {/* Sharing toggle */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border)] pt-4">
          <label className="flex cursor-pointer items-center gap-2 text-xs text-[var(--ink-soft)]">
            <input
              type="checkbox"
              checked={isPublic}
              onChange={(e) => setIsPublic(e.target.checked)}
              className="h-4 w-4 accent-[var(--accent)]"
            />
            <span>Let others try this Shortcut</span>
          </label>

          {steps.length > 0 && (
            <button
              type="button"
              onClick={handleRun}
              disabled={running}
              style={{ backgroundColor: 'var(--accent)' }}
              className="inline-flex cursor-pointer items-center gap-2 rounded-xl px-5 py-2.5 text-sm font-semibold text-white hover:bg-[var(--accent-hover)] disabled:opacity-50"
            >
              <Play className="h-4 w-4 fill-current" />
              <span>{running ? 'Running...' : 'Run Shortcut'}</span>
            </button>
          )}
        </div>
      </section>
    </main>
  )
}
