'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useMemo, useRef, useState } from 'react'
import {
  CheckCircle2,
  GitBranch,
  GitFork,
  Play,
  Plus,
  Save,
  Trash2,
  X,
  AlertCircle,
} from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import { executeWorkflowGraph, type WorkflowNodeRun } from '@/lib/sandbox'
import {
  PORT_META,
  slugify,
  type PortType,
  type ToolRecord,
  type WorkflowEdge,
  type WorkflowGraph,
  type WorkflowNode,
  type WorkflowRecord,
} from '@/lib/types'
import { PortSymbol } from './PortBadge'
import { PortInputControl, PortOutputPreview } from './PortValueIO'

const NODE_WIDTH = 256
const NODE_HEADER_HEIGHT = 48
const PORT_ROW_HEIGHT = 34
const PORT_START_Y = NODE_HEADER_HEIGHT + 18

function getPortY(index: number) {
  return PORT_START_Y + index * PORT_ROW_HEIGHT + 10
}

type PendingWire = {
  fromNode: string
  fromPort: string
  portType: PortType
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
  const canvasRef = useRef<HTMLDivElement>(null)
  const idCounterRef = useRef(1)

  function makeId(prefix: string) {
    const seq = idCounterRef.current
    idCounterRef.current += 1
    return `${prefix}-${seq}`
  }

  const toolsBySlug = useMemo(
    () => Object.fromEntries(tools.map((t) => [t.slug, t])),
    [tools]
  )

  const [workflowId, setWorkflowId] = useState<string | null>(initialWorkflow?.id ?? null)
  const [workflowOwnerId, setWorkflowOwnerId] = useState<string | null>(
    initialWorkflow?.author_id ?? null
  )
  const [name, setName] = useState(initialWorkflow?.name ?? 'Untitled Workflow')
  const [description, setDescription] = useState(initialWorkflow?.description ?? '')
  const [isPublic, setIsPublic] = useState(initialWorkflow?.is_public ?? true)

  const [nodes, setNodes] = useState<WorkflowNode[]>(() => {
    if (initialWorkflow) return initialWorkflow.graph.nodes
    if (initialAddSlug && toolsBySlug[initialAddSlug]) {
      return [
        { id: 'n-initial-1', toolSlug: initialAddSlug, x: 140, y: 120, constInputs: {} },
      ]
    }
    return []
  })
  const [edges, setEdges] = useState<WorkflowEdge[]>(() =>
    initialWorkflow ? initialWorkflow.graph.edges : []
  )

  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(
    nodes[0]?.id ?? null
  )
  const [pendingWire, setPendingWire] = useState<PendingWire | null>(null)
  const [toolSearch, setToolSearch] = useState('')

  const [dragging, setDragging] = useState<{
    nodeId: string
    startX: number
    startY: number
    origX: number
    origY: number
  } | null>(null)

  const [running, setRunning] = useState(false)
  const [runError, setRunError] = useState<string | null>(null)
  const [nodeRuns, setNodeRuns] = useState<Record<string, WorkflowNodeRun>>({})

  const [saving, setSaving] = useState(false)
  const [saveMessage, setSaveMessage] = useState<{ type: 'ok' | 'err'; text: string } | null>(null)

  const filteredTools = useMemo(() => {
    const q = toolSearch.trim().toLowerCase()
    if (!q) return tools
    return tools.filter(
      (t) =>
        t.name.toLowerCase().includes(q) ||
        t.description.toLowerCase().includes(q) ||
        t.inputs.some((p) => p.type.includes(q)) ||
        t.outputs.some((p) => p.type.includes(q))
    )
  }, [tools, toolSearch])

  const selectedNode = nodes.find((n) => n.id === selectedNodeId) ?? null
  const selectedTool = selectedNode ? toolsBySlug[selectedNode.toolSlug] ?? null : null

  function addNode(toolSlug: string) {
    const offset = nodes.length * 40
    const id = makeId('n')
    const next: WorkflowNode = {
      id,
      toolSlug,
      x: 80 + (offset % 420),
      y: 90 + (offset % 240),
      constInputs: {},
    }
    setNodes((prev) => [...prev, next])
    setSelectedNodeId(id)
  }

  function removeNode(nodeId: string) {
    setNodes((prev) => prev.filter((n) => n.id !== nodeId))
    setEdges((prev) => prev.filter((e) => e.fromNode !== nodeId && e.toNode !== nodeId))
    if (selectedNodeId === nodeId) setSelectedNodeId(null)
    if (pendingWire?.fromNode === nodeId) setPendingWire(null)
    setNodeRuns((prev) => {
      const next = { ...prev }
      delete next[nodeId]
      return next
    })
  }

  function removeEdge(edgeId: string) {
    setEdges((prev) => prev.filter((e) => e.id !== edgeId))
  }

  function loadWorkflow(wf: WorkflowRecord) {
    setWorkflowId(wf.id)
    setWorkflowOwnerId(wf.author_id)
    setName(wf.name)
    setDescription(wf.description)
    setIsPublic(wf.is_public)
    setNodes(wf.graph.nodes)
    setEdges(wf.graph.edges)
    setSelectedNodeId(wf.graph.nodes[0]?.id ?? null)
    setPendingWire(null)
    setNodeRuns({})
    setRunError(null)
    setSaveMessage(null)
  }

  function startNewWorkflow() {
    setWorkflowId(null)
    setWorkflowOwnerId(null)
    setName('Untitled Workflow')
    setDescription('')
    setNodes([])
    setEdges([])
    setSelectedNodeId(null)
    setPendingWire(null)
    setNodeRuns({})
    setRunError(null)
    setSaveMessage(null)
  }

  function handleOutputPortClick(nodeId: string, portName: string, portType: PortType) {
    if (
      pendingWire &&
      pendingWire.fromNode === nodeId &&
      pendingWire.fromPort === portName
    ) {
      setPendingWire(null)
      return
    }
    setPendingWire({ fromNode: nodeId, fromPort: portName, portType })
  }

  function handleInputPortClick(nodeId: string, portName: string, portType: PortType) {
    if (!pendingWire) {
      // Clicking an already-wired input disconnects it
      setEdges((prev) => prev.filter((e) => !(e.toNode === nodeId && e.toPort === portName)))
      return
    }
    if (pendingWire.fromNode === nodeId) return
    if (pendingWire.portType !== portType) {
      setRunError(
        `Port type mismatch: cannot wire "${pendingWire.portType}" into "${portType}".`
      )
      return
    }
    setRunError(null)
    const edgeId = makeId('e')
    setEdges((prev) => [
      ...prev.filter((e) => !(e.toNode === nodeId && e.toPort === portName)),
      {
        id: edgeId,
        fromNode: pendingWire.fromNode,
        fromPort: pendingWire.fromPort,
        toNode: nodeId,
        toPort: portName,
      },
    ])
    setPendingWire(null)
  }

  function handleCanvasPointerMove(e: React.PointerEvent<HTMLDivElement>) {
    if (!dragging) return
    const dx = e.clientX - dragging.startX
    const dy = e.clientY - dragging.startY
    setNodes((prev) =>
      prev.map((n) =>
        n.id === dragging.nodeId
          ? {
              ...n,
              x: Math.max(16, dragging.origX + dx),
              y: Math.max(16, dragging.origY + dy),
            }
          : n
      )
    )
  }

  function handleCanvasPointerUp() {
    setDragging(null)
  }

  async function handleRunWorkflow() {
    if (nodes.length === 0) {
      setRunError('Add at least one tool node before running.')
      return
    }
    setRunning(true)
    setRunError(null)
    setNodeRuns({})
    const graph: WorkflowGraph = { nodes, edges }
    const result = await executeWorkflowGraph(graph, toolsBySlug, (update) => {
      setNodeRuns((prev) => ({ ...prev, [update.nodeId]: update }))
    })
    if (!result.ok && result.error) {
      setRunError(result.error)
    }
    setRunning(false)
  }

  async function handleSave(asFork = false) {
    if (!currentUserId) {
      router.push('/login')
      return
    }
    if (!name.trim()) {
      setSaveMessage({ type: 'err', text: 'Give your workflow a name before saving.' })
      return
    }
    setSaving(true)
    setSaveMessage(null)

    const graph: WorkflowGraph = { nodes, edges }
    const isOwner = Boolean(workflowId && workflowOwnerId === currentUserId)

    if (isOwner && !asFork && workflowId) {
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
        setSaveMessage({ type: 'ok', text: 'Workflow saved.' })
        router.refresh()
      }
      return
    }

    const baseSlug = slugify(name) || 'workflow'
    const uniqueSlug = `${baseSlug}-${crypto.randomUUID().slice(0, 6)}`
    const { data, error } = await supabase
      .from('workflows')
      .insert({
        slug: uniqueSlug,
        name: asFork ? `${name.trim()} (Remix)` : name.trim(),
        description: description.trim(),
        author_id: currentUserId,
        author_handle: authorHandle,
        forked_from_id: workflowId,
        graph,
        is_public: isPublic,
      })
      .select('id, slug, author_id')
      .single()

    setSaving(false)
    if (error || !data) {
      setSaveMessage({ type: 'err', text: error?.message ?? 'Could not save workflow.' })
      return
    }
    setWorkflowId(String(data.id))
    setWorkflowOwnerId(String(data.author_id))
    setSaveMessage({ type: 'ok', text: `Saved as /workflows?wf=${data.slug}` })
    router.refresh()
  }

  const canvasHeight = Math.max(
    560,
    ...nodes.map((n) => {
      const tool = toolsBySlug[n.toolSlug]
      const rows = Math.max(tool?.inputs.length ?? 1, tool?.outputs.length ?? 1)
      return n.y + PORT_START_Y + rows * PORT_ROW_HEIGHT + 80
    })
  )
  const canvasWidth = Math.max(
    900,
    ...nodes.map((n) => n.x + NODE_WIDTH + 120)
  )

  return (
    <div className="flex min-h-screen w-full flex-col pt-14">
      <div aria-hidden="true" className="ambient-bg pointer-events-none fixed inset-0 -z-10" />

      {/* Toolbar */}
      <div
        style={{
          backgroundColor: 'var(--bg-nav)',
          borderColor: 'var(--border-subtle)',
        }}
        className="dither-glass flex flex-wrap items-center justify-between gap-3 border-b px-4 py-3 sm:px-6"
      >
        <div className="flex flex-wrap items-center gap-3">
          <GitBranch style={{ color: 'var(--purple-muted)' }} className="h-5 w-5" />
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            aria-label="Workflow name"
            style={{
              backgroundColor: 'var(--bg-input)',
              borderColor: 'var(--border-strong)',
              color: 'var(--text-primary)',
            }}
            className="w-56 rounded-lg border px-3 py-1.5 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-[var(--purple-muted)]"
          />

          <button
            type="button"
            onClick={startNewWorkflow}
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-strong)',
              color: 'var(--text-primary)',
            }}
            className="cursor-pointer rounded-lg border px-2.5 py-1.5 text-xs font-semibold hover:opacity-90"
          >
            New
          </button>

          {savedWorkflows.length > 0 && (
            <select
              value={workflowId ?? ''}
              onChange={(e) => {
                const found = savedWorkflows.find((w) => w.id === e.target.value)
                if (found) loadWorkflow(found)
              }}
              style={{
                backgroundColor: 'var(--bg-input)',
                borderColor: 'var(--border-strong)',
                color: 'var(--text-primary)',
              }}
              className="rounded-lg border px-2.5 py-1.5 text-xs font-medium"
            >
              <option value="" disabled>
                Load community workflow...
              </option>
              {savedWorkflows.map((wf) => (
                <option key={wf.id} value={wf.id}>
                  {wf.name} ({wf.author_handle})
                </option>
              ))}
            </select>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {pendingWire && (
            <button
              type="button"
              onClick={() => setPendingWire(null)}
              style={{
                backgroundColor: 'var(--accent-orange-soft)',
                borderColor: 'var(--accent-orange)',
                color: 'var(--accent-orange)',
              }}
              className="inline-flex cursor-pointer items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-semibold"
            >
              <span>Wiring {pendingWire.portType}... Cancel</span>
              <X className="h-3 w-3" />
            </button>
          )}

          <button
            type="button"
            onClick={handleRunWorkflow}
            disabled={running}
            style={{ backgroundColor: 'var(--accent-orange)', color: '#181304' }}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-4 py-1.5 text-xs font-bold shadow-sm hover:opacity-90 disabled:opacity-50"
          >
            <Play className="h-3.5 w-3.5 fill-current" />
            <span>{running ? 'Running...' : 'Run Workflow'}</span>
          </button>

          {workflowId && workflowOwnerId && workflowOwnerId !== currentUserId && (
            <button
              type="button"
              onClick={() => handleSave(true)}
              disabled={saving}
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-strong)',
                color: 'var(--text-primary)',
              }}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold hover:opacity-90 disabled:opacity-50"
            >
              <GitFork className="h-3.5 w-3.5" />
              <span>Fork</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => handleSave(false)}
            disabled={saving}
            style={{ backgroundColor: 'var(--purple-solid)', color: '#ffffff' }}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold hover:opacity-90 disabled:opacity-50"
          >
            <Save className="h-3.5 w-3.5" />
            <span>{saving ? 'Saving...' : currentUserId ? 'Save' : 'Log in to Save'}</span>
          </button>
        </div>
      </div>

      {(runError || saveMessage) && (
        <div className="flex flex-wrap gap-2 px-4 pt-2 sm:px-6">
          {runError && (
            <p className="rounded-lg border border-rose-500/40 bg-rose-500/15 px-3 py-1.5 text-xs text-rose-300">
              {runError}
            </p>
          )}
          {saveMessage && (
            <p
              className={`rounded-lg border px-3 py-1.5 text-xs ${
                saveMessage.type === 'ok'
                  ? 'border-[var(--border-strong)] bg-[var(--purple-soft)]'
                  : 'border-rose-500/40 bg-rose-500/15 text-rose-300'
              }`}
            >
              {saveMessage.text}
            </p>
          )}
        </div>
      )}

      {/* Main 3-pane Workspace: Tool Palette | Node Graph Canvas | Inspector */}
      <div className="grid flex-1 lg:grid-cols-[240px_1fr_320px]">
        {/* Left Palette */}
        <aside
          style={{
            backgroundColor: 'var(--bg-surface)',
            borderColor: 'var(--border-subtle)',
          }}
          className="dither-glass flex flex-col gap-3 border-b p-4 lg:border-r lg:border-b-0"
        >
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-bold uppercase tracking-widest">Tool Nodes</h2>
            <Link
              href="/tools/new"
              style={{ color: 'var(--accent-orange)' }}
              className="inline-flex items-center gap-0.5 text-[11px] font-semibold hover:underline"
            >
              <Plus className="h-3 w-3" />
              New
            </Link>
          </div>
          <input
            type="text"
            value={toolSearch}
            onChange={(e) => setToolSearch(e.target.value)}
            placeholder="Filter tools..."
            style={{
              backgroundColor: 'var(--bg-input)',
              borderColor: 'var(--border-strong)',
              color: 'var(--text-primary)',
            }}
            className="w-full rounded-lg border px-2.5 py-1.5 text-xs focus:outline-none"
          />

          <div className="flex gap-2 overflow-x-auto pb-1 lg:flex-col lg:overflow-x-visible lg:overflow-y-auto">
            {filteredTools.map((tool) => (
              <button
                key={tool.slug}
                type="button"
                onClick={() => addNode(tool.slug)}
                style={{
                  backgroundColor: 'var(--bg-input)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-primary)',
                }}
                className="flex shrink-0 cursor-pointer flex-col gap-1 rounded-lg border p-2.5 text-left transition-colors hover:border-[var(--border-strong)]"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="truncate text-xs font-semibold">{tool.name}</span>
                  <Plus className="h-3 w-3 shrink-0" style={{ color: 'var(--purple-muted)' }} />
                </div>
                <div className="flex items-center gap-1 text-[10px]" style={{ color: 'var(--text-secondary)' }}>
                  <span>{tool.inputs.map((i) => i.type).join(', ') || 'none'}</span>
                  <span>&rarr;</span>
                  <span>{tool.outputs.map((o) => o.type).join(', ') || 'none'}</span>
                </div>
              </button>
            ))}
          </div>
        </aside>

        {/* Center Node Graph Canvas */}
        <section className="workflow-grid-bg relative overflow-auto">
          <div
            ref={canvasRef}
            onPointerMove={handleCanvasPointerMove}
            onPointerUp={handleCanvasPointerUp}
            onPointerLeave={handleCanvasPointerUp}
            onClick={() => setPendingWire(null)}
            style={{ width: `${canvasWidth}px`, height: `${canvasHeight}px` }}
            className="relative select-none"
          >
            {/* Empty helper */}
            {nodes.length === 0 && (
              <div className="pointer-events-none flex h-full w-full items-center justify-center p-10">
                <div
                  style={{
                    backgroundColor: 'var(--bg-surface)',
                    borderColor: 'var(--border-strong)',
                  }}
                  className="dither-glass max-w-sm space-y-2 rounded-xl border border-dashed p-6 text-center"
                >
                  <p className="text-sm font-semibold">Your canvas is empty</p>
                  <p style={{ color: 'var(--text-secondary)' }} className="text-xs">
                    Click any tool on the left to drop a node, or load a community workflow above. Then click an output port dot and a matching input port dot to wire them together.
                  </p>
                </div>
              </div>
            )}

            {/* SVG Bezier Wires */}
            <svg
              className="pointer-events-none absolute inset-0"
              width={canvasWidth}
              height={canvasHeight}
            >
              {edges.map((edge) => {
                const fromNode = nodes.find((n) => n.id === edge.fromNode)
                const toNode = nodes.find((n) => n.id === edge.toNode)
                if (!fromNode || !toNode) return null
                const fromTool = toolsBySlug[fromNode.toolSlug]
                const toTool = toolsBySlug[toNode.toolSlug]
                const fromIdx = fromTool?.outputs.findIndex((p) => p.name === edge.fromPort) ?? 0
                const toIdx = toTool?.inputs.findIndex((p) => p.name === edge.toPort) ?? 0
                const portType = fromTool?.outputs[fromIdx]?.type ?? 'text'
                const color = PORT_META[portType].solid

                const x1 = fromNode.x + NODE_WIDTH
                const y1 = fromNode.y + getPortY(Math.max(0, fromIdx))
                const x2 = toNode.x
                const y2 = toNode.y + getPortY(Math.max(0, toIdx))
                const dx = Math.max(50, Math.abs(x2 - x1) * 0.5)
                const d = `M ${x1} ${y1} C ${x1 + dx} ${y1}, ${x2 - dx} ${y2}, ${x2} ${y2}`

                return (
                  <g key={edge.id} className="pointer-events-auto cursor-pointer">
                    <path
                      d={d}
                      fill="none"
                      stroke="transparent"
                      strokeWidth={14}
                      onClick={(e) => {
                        e.stopPropagation()
                        removeEdge(edge.id)
                      }}
                    >
                      <title>Click to disconnect wire</title>
                    </path>
                    <path
                      d={d}
                      fill="none"
                      stroke={color}
                      strokeWidth={3}
                      strokeLinecap="round"
                      opacity={0.9}
                    />
                  </g>
                )
              })}
            </svg>

            {/* Draggable Tool Nodes */}
            {nodes.map((node) => {
              const tool = toolsBySlug[node.toolSlug]
              const isSelected = selectedNodeId === node.id
              const runState = nodeRuns[node.id]
              const maxPorts = Math.max(tool?.inputs.length ?? 0, tool?.outputs.length ?? 0, 1)
              const nodeHeight = PORT_START_Y + maxPorts * PORT_ROW_HEIGHT + 24

              return (
                <div
                  key={node.id}
                  onClick={(e) => {
                    e.stopPropagation()
                    setSelectedNodeId(node.id)
                  }}
                  style={{
                    left: `${node.x}px`,
                    top: `${node.y}px`,
                    width: `${NODE_WIDTH}px`,
                    height: `${nodeHeight}px`,
                    backgroundColor: 'var(--bg-surface-expanded)',
                    borderColor: isSelected
                      ? 'var(--accent-orange)'
                      : runState?.status === 'ok'
                        ? '#10b981'
                        : runState?.status === 'error'
                          ? '#f43f5e'
                          : 'var(--border-strong)',
                  }}
                  className="module-3d dither-glass absolute rounded-xl border-2 transition-colors"
                >
                  {/* Node drag handle header */}
                  <div
                    onPointerDown={(e) => {
                      e.stopPropagation()
                      setSelectedNodeId(node.id)
                      setDragging({
                        nodeId: node.id,
                        startX: e.clientX,
                        startY: e.clientY,
                        origX: node.x,
                        origY: node.y,
                      })
                    }}
                    style={{
                      height: `${NODE_HEADER_HEIGHT}px`,
                      borderColor: 'var(--border-subtle)',
                    }}
                    className="flex cursor-grab items-center justify-between gap-2 border-b px-3 active:cursor-grabbing"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-xs font-bold">
                        {tool?.name ?? node.toolSlug}
                      </p>
                      <p style={{ color: 'var(--text-secondary)' }} className="truncate text-[10px]">
                        {tool?.author_handle ?? 'missing'}
                      </p>
                    </div>
                    <div className="flex items-center gap-1">
                      {runState?.status === 'ok' && (
                        <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
                      )}
                      {runState?.status === 'error' && (
                        <AlertCircle className="h-3.5 w-3.5 text-rose-400" />
                      )}
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation()
                          removeNode(node.id)
                        }}
                        className="cursor-pointer rounded p-1 text-rose-400 hover:bg-rose-500/15"
                        title="Remove node"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    </div>
                  </div>

                  {/* Input ports (left edge) */}
                  {(tool?.inputs ?? []).map((inp, idx) => {
                    const y = getPortY(idx)
                    const meta = PORT_META[inp.type]
                    const isWired = edges.some(
                      (e) => e.toNode === node.id && e.toPort === inp.name
                    )
                    const isCompatible =
                      pendingWire !== null &&
                      pendingWire.fromNode !== node.id &&
                      pendingWire.portType === inp.type

                    return (
                      <div
                        key={inp.name}
                        style={{ top: `${y - 10}px` }}
                        className="absolute left-0 flex items-center gap-1.5"
                      >
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation()
                            handleInputPortClick(node.id, inp.name, inp.type)
                          }}
                          style={{
                            backgroundColor: meta.solid,
                            color: meta.ink,
                          }}
                          title={
                            isWired
                              ? `Input ${inp.name} (${inp.type}) — click to disconnect`
                              : `Input ${inp.name} (${inp.type})`
                          }
                          className={`-ml-2.5 flex h-5 w-5 cursor-pointer items-center justify-center rounded-full shadow-md transition-transform hover:scale-125 ${
                            isCompatible ? 'ring-2 ring-white scale-125 animate-pulse' : ''
                          } ${isWired ? 'ring-2 ring-white/60' : ''}`}
                        >
                          <PortSymbol type={inp.type} className="h-3 w-3" />
                        </button>
                        <span className="text-[11px] font-medium">
                          {inp.label || inp.name}
                        </span>
                      </div>
                    )
                  })}

                  {/* Output ports (right edge) */}
                  {(tool?.outputs ?? []).map((out, idx) => {
                    const y = getPortY(idx)
                    const meta = PORT_META[out.type]
                    const isSelectedSource =
                      pendingWire?.fromNode === node.id &&
                      pendingWire?.fromPort === out.name

                    return (
                      <div
                        key={out.name}
                        style={{ top: `${y - 10}px` }}
                        className="absolute right-0 flex items-center gap-1.5"
                      >
                        <span className="text-[11px] font-medium">
                          {out.label || out.name}
                        </span>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation()
                            handleOutputPortClick(node.id, out.name, out.type)
                          }}
                          style={{
                            backgroundColor: meta.solid,
                            color: meta.ink,
                          }}
                          title={`Output ${out.name} (${out.type}) — click to start wire`}
                          className={`-mr-2.5 flex h-5 w-5 cursor-pointer items-center justify-center rounded-full shadow-md transition-transform hover:scale-125 ${
                            isSelectedSource ? 'ring-2 ring-white scale-125' : ''
                          }`}
                        >
                          <PortSymbol type={out.type} className="h-3 w-3" />
                        </button>
                      </div>
                    )
                  })}
                </div>
              )
            })}
          </div>
        </section>

        {/* Right Inspector */}
        <aside
          style={{
            backgroundColor: 'var(--bg-surface)',
            borderColor: 'var(--border-subtle)',
          }}
          className="dither-glass space-y-5 overflow-y-auto border-t p-4 lg:border-t-0 lg:border-l"
        >
          <div className="space-y-2">
            <h2 className="text-xs font-bold uppercase tracking-widest">Workflow Details</h2>
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Describe what this workflow automates..."
              style={{
                backgroundColor: 'var(--bg-input)',
                borderColor: 'var(--border-strong)',
                color: 'var(--text-primary)',
              }}
              className="w-full rounded-lg border px-2.5 py-1.5 text-xs focus:outline-none"
            />
            <label className="flex cursor-pointer items-center gap-2 text-xs">
              <input
                type="checkbox"
                checked={isPublic}
                onChange={(e) => setIsPublic(e.target.checked)}
              />
              <span>Public workflow</span>
            </label>
          </div>

          <div style={{ borderColor: 'var(--border-subtle)' }} className="border-t pt-4">
            {!selectedNode || !selectedTool ? (
              <p style={{ color: 'var(--text-secondary)' }} className="text-xs">
                Select a node on the canvas to configure its inputs and inspect its outputs.
              </p>
            ) : (
              <div className="space-y-4">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-bold">{selectedTool.name}</h3>
                    <p style={{ color: 'var(--text-secondary)' }} className="text-[11px]">
                      {selectedTool.description}
                    </p>
                  </div>
                  <Link
                    href={`/tools/${selectedTool.slug}`}
                    style={{ color: 'var(--purple-muted)' }}
                    className="shrink-0 text-[11px] font-semibold hover:underline"
                  >
                    Open
                  </Link>
                </div>

                <div className="space-y-3">
                  <h4 className="text-[11px] font-bold uppercase tracking-wider">Inputs</h4>
                  {selectedTool.inputs.length === 0 ? (
                    <p style={{ color: 'var(--text-secondary)' }} className="text-xs">
                      No inputs.
                    </p>
                  ) : (
                    selectedTool.inputs.map((port) => {
                      const incoming = edges.find(
                        (e) => e.toNode === selectedNode.id && e.toPort === port.name
                      )
                      if (incoming) {
                        const srcNode = nodes.find((n) => n.id === incoming.fromNode)
                        const srcTool = srcNode ? toolsBySlug[srcNode.toolSlug] : null
                        return (
                          <div
                            key={port.name}
                            style={{
                              backgroundColor: 'var(--bg-input)',
                              borderColor: 'var(--border-subtle)',
                            }}
                            className="flex items-center justify-between rounded-lg border px-3 py-2 text-xs"
                          >
                            <span>
                              <strong>{port.label || port.name}</strong> &larr;{' '}
                              {srcTool?.name ?? incoming.fromNode}.{incoming.fromPort}
                            </span>
                            <button
                              type="button"
                              onClick={() => removeEdge(incoming.id)}
                              className="cursor-pointer text-[11px] text-rose-400 hover:underline"
                            >
                              Unwire
                            </button>
                          </div>
                        )
                      }
                      return (
                        <PortInputControl
                          key={port.name}
                          port={port}
                          compact
                          value={selectedNode.constInputs[port.name]}
                          onChange={(next) =>
                            setNodes((prev) =>
                              prev.map((n) =>
                                n.id === selectedNode.id
                                  ? {
                                      ...n,
                                      constInputs: {
                                        ...n.constInputs,
                                        [port.name]: next,
                                      },
                                    }
                                  : n
                              )
                            )
                          }
                        />
                      )
                    })
                  )}
                </div>

                <div className="space-y-2.5">
                  <div className="flex items-center justify-between">
                    <h4 className="text-[11px] font-bold uppercase tracking-wider">Outputs</h4>
                    {nodeRuns[selectedNode.id] && (
                      <span style={{ color: 'var(--text-secondary)' }} className="text-[10px]">
                        {nodeRuns[selectedNode.id].durationMs} ms
                      </span>
                    )}
                  </div>
                  {nodeRuns[selectedNode.id]?.error && (
                    <p className="rounded-lg border border-rose-500/40 bg-rose-500/15 px-3 py-2 text-xs text-rose-300">
                      {nodeRuns[selectedNode.id].error}
                    </p>
                  )}
                  {selectedTool.outputs.map((port) => (
                    <PortOutputPreview
                      key={port.name}
                      port={port}
                      compact
                      value={nodeRuns[selectedNode.id]?.outputs[port.name]}
                    />
                  ))}
                </div>
              </div>
            )}
          </div>
        </aside>
      </div>
    </div>
  )
}
