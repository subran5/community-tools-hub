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
  'text',
  'number',
  'audio',
  'video',
  'json',
  'tuple',
  'code',
]

export const PORT_META: Record<
  PortType,
  {
    label: string
    plural: string
    dot: string
    bg: string
    text: string
    /** Legacy fields kept for any code references */
    solid: string
    ink: string
  }
> = {
  image: {
    label: 'Photo',
    plural: 'Photos',
    dot: '#d97706',
    bg: '#fef3c7',
    text: '#92400e',
    solid: '#f59e0b',
    ink: '#1c1917',
  },
  text: {
    label: 'Text',
    plural: 'Text',
    dot: '#0284c7',
    bg: '#e0f2fe',
    text: '#075985',
    solid: '#0ea5e9',
    ink: '#ffffff',
  },
  number: {
    label: 'Number',
    plural: 'Numbers',
    dot: '#ea580c',
    bg: '#ffedd5',
    text: '#9a3412',
    solid: '#f97316',
    ink: '#ffffff',
  },
  audio: {
    label: 'Sound',
    plural: 'Sounds',
    dot: '#db2777',
    bg: '#fce7f3',
    text: '#9d174d',
    solid: '#ec4899',
    ink: '#ffffff',
  },
  video: {
    label: 'Video',
    plural: 'Videos',
    dot: '#059669',
    bg: '#d1fae5',
    text: '#065f46',
    solid: '#10b981',
    ink: '#ffffff',
  },
  json: {
    label: 'Data',
    plural: 'Data',
    dot: '#7c3aed',
    bg: '#f3e8ff',
    text: '#5b21b6',
    solid: '#8b5cf6',
    ink: '#ffffff',
  },
  tuple: {
    label: 'Size',
    plural: 'Sizes',
    dot: '#e11d48',
    bg: '#ffe4e6',
    text: '#9f1239',
    solid: '#f43f5e',
    ink: '#ffffff',
  },
  code: {
    label: 'Code',
    plural: 'Code',
    dot: '#4f46e5',
    bg: '#e0e7ff',
    text: '#3730a3',
    solid: '#6366f1',
    ink: '#ffffff',
  },
}

export function friendlySummary(tool: ToolRecord): string {
  const ins = Array.from(new Set(tool.inputs.map((p) => PORT_META[p.type].label)))
  const outs = Array.from(new Set(tool.outputs.map((p) => PORT_META[p.type].label)))
  if (ins.length === 0 && outs.length === 0) return 'Ready to run'
  if (ins.length === 0) return `Creates ${outs.join(' & ')}`
  if (outs.length === 0) return `Uses ${ins.join(' & ')}`
  return `${ins.join(' + ')} → ${outs.join(' + ')}`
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
  if (count >= 1_000) return `${(count / 1_000).toFixed(1)}k`
  return String(count)
}
