import {
  normalizeGraph,
  normalizePorts,
  type ToolRecord,
  type WorkflowRecord,
} from './types'

export function mapToolRow(row: Record<string, unknown>): ToolRecord {
  return {
    id: String(row.id),
    slug: String(row.slug),
    name: String(row.name),
    description: typeof row.description === 'string' ? row.description : '',
    details: typeof row.details === 'string' ? row.details : '',
    author_id: typeof row.author_id === 'string' ? row.author_id : null,
    author_handle:
      typeof row.author_handle === 'string' && row.author_handle.trim()
        ? row.author_handle
        : '@toolhub',
    forked_from_id: typeof row.forked_from_id === 'string' ? row.forked_from_id : null,
    inputs: normalizePorts(row.inputs),
    outputs: normalizePorts(row.outputs),
    code: typeof row.code === 'string' ? row.code : '',
    is_public: row.is_public !== false,
    runs_count: Number(row.runs_count ?? 0) || 0,
    created_at: String(row.created_at ?? ''),
    updated_at: String(row.updated_at ?? ''),
  }
}

export function mapWorkflowRow(row: Record<string, unknown>): WorkflowRecord {
  return {
    id: String(row.id),
    slug: String(row.slug),
    name: String(row.name),
    description: typeof row.description === 'string' ? row.description : '',
    author_id: typeof row.author_id === 'string' ? row.author_id : null,
    author_handle:
      typeof row.author_handle === 'string' && row.author_handle.trim()
        ? row.author_handle
        : '@toolhub',
    forked_from_id: typeof row.forked_from_id === 'string' ? row.forked_from_id : null,
    graph: normalizeGraph(row.graph),
    is_public: row.is_public !== false,
    runs_count: Number(row.runs_count ?? 0) || 0,
    created_at: String(row.created_at ?? ''),
    updated_at: String(row.updated_at ?? ''),
  }
}

export const TOOL_COLUMNS =
  'id, slug, name, description, details, author_id, author_handle, forked_from_id, inputs, outputs, code, is_public, runs_count, created_at, updated_at'

export const WORKFLOW_COLUMNS =
  'id, slug, name, description, author_id, author_handle, forked_from_id, graph, is_public, runs_count, created_at, updated_at'
