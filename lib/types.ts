export type PortType =
  | 'image'
  | 'tuple'
  | 'text'
  | 'json'
  | 'audio'
  | 'video'
  | 'number'
  | 'code'

export type PortDef = {
  name: string
  type: PortType
  label?: string
  required?: boolean
  defaultValue?: string | number | boolean | null
}

export type ToolRecord = {
  id: string
  slug: string
  name: string
  description: string
  details: string
  author_id: string | null
  author_handle: string
  forked_from_id: string | null
  inputs: PortDef[]
  outputs: PortDef[]
  code: string
  is_public: boolean
  runs_count: number
  created_at: string
  updated_at: string
}

export type WorkflowNode = {
  id: string
  toolSlug: string
  x: number
  y: number
  constInputs: Record<string, unknown>
}

export type WorkflowEdge = {
  id: string
  fromNode: string
  fromPort: string
  toNode: string
  toPort: string
}

export type WorkflowGraph = {
  nodes: WorkflowNode[]
  edges: WorkflowEdge[]
}

export type WorkflowRecord = {
  id: string
  slug: string
  name: string
  description: string
  author_id: string | null
  author_handle: string
  forked_from_id: string | null
  graph: WorkflowGraph
  is_public: boolean
  runs_count: number
  created_at: string
  updated_at: string
}

export const PORT_TYPES: PortType[] = [
  'image',
  'tuple',
  'text',
  'json',
  'audio',
  'video',
  'number',
  'code',
]

export const PORT_META: Record<PortType, { label: string; solid: string; ink: string }> = {
  image: { label: 'image', solid: '#facc15', ink: '#181304' },
  tuple: { label: 'tuple', solid: '#991b1b', ink: '#ffffff' },
  text: { label: 'text', solid: '#38bdf8', ink: '#071924' },
  json: { label: 'json', solid: '#a855f7', ink: '#ffffff' },
  audio: { label: 'audio', solid: '#f43f5e', ink: '#ffffff' },
  video: { label: 'video', solid: '#10b981', ink: '#051b14' },
  number: { label: 'number', solid: '#fb923c', ink: '#1d0d03' },
  code: { label: 'code', solid: '#6366f1', ink: '#ffffff' },
}

export function slugify(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64)
}

export function normalizePorts(raw: unknown): PortDef[] {
  if (!Array.isArray(raw)) return []
  return raw
    .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
    .map((item, idx) => {
      const type = PORT_TYPES.includes(item.type as PortType)
        ? (item.type as PortType)
        : 'text'
      const name =
        typeof item.name === 'string' && item.name.trim()
          ? item.name.trim().replace(/[^a-zA-Z0-9_]/g, '_')
          : `port_${idx + 1}`
      return {
        name,
        type,
        label: typeof item.label === 'string' && item.label.trim() ? item.label.trim() : name,
        required: Boolean(item.required),
        defaultValue:
          typeof item.defaultValue === 'string' ||
          typeof item.defaultValue === 'number' ||
          typeof item.defaultValue === 'boolean'
            ? item.defaultValue
            : null,
      }
    })
}

export function normalizeGraph(raw: unknown): WorkflowGraph {
  if (!raw || typeof raw !== 'object') return { nodes: [], edges: [] }
  const obj = raw as Record<string, unknown>
  const nodes = Array.isArray(obj.nodes)
    ? obj.nodes
        .filter((n): n is Record<string, unknown> => Boolean(n && typeof n === 'object'))
        .map((n, idx) => ({
          id: typeof n.id === 'string' ? n.id : `n${idx + 1}`,
          toolSlug: typeof n.toolSlug === 'string' ? n.toolSlug : '',
          x: typeof n.x === 'number' && Number.isFinite(n.x) ? n.x : 80 + idx * 320,
          y: typeof n.y === 'number' && Number.isFinite(n.y) ? n.y : 120,
          constInputs:
            n.constInputs && typeof n.constInputs === 'object' && !Array.isArray(n.constInputs)
              ? (n.constInputs as Record<string, unknown>)
              : {},
        }))
        .filter((n) => n.toolSlug.length > 0)
    : []

  const edges = Array.isArray(obj.edges)
    ? obj.edges
        .filter((e): e is Record<string, unknown> => Boolean(e && typeof e === 'object'))
        .map((e, idx) => ({
          id: typeof e.id === 'string' ? e.id : `e${idx + 1}`,
          fromNode: typeof e.fromNode === 'string' ? e.fromNode : '',
          fromPort: typeof e.fromPort === 'string' ? e.fromPort : '',
          toNode: typeof e.toNode === 'string' ? e.toNode : '',
          toPort: typeof e.toPort === 'string' ? e.toPort : '',
        }))
        .filter((e) => e.fromNode && e.fromPort && e.toNode && e.toPort)
    : []

  return { nodes, edges }
}

export function formatRuns(count: number): string {
  if (count >= 1_000_000) return `${(count / 1_000_000).toFixed(1)}M`
  if (count >= 10_000) return `${(count / 1_000).toFixed(1)}k`
  return String(count)
}
