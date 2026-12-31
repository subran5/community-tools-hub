import type { PortDef, ToolRecord, WorkflowGraph } from './types'

export type ToolRunResult = {
  ok: boolean
  outputs: Record<string, unknown>
  error?: string
  durationMs: number
}

const SANDBOX_SRCDOC = `<!doctype html>
<html>
<head>
<meta charset="utf-8" />
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline' 'unsafe-eval'; img-src data: blob:; media-src data: blob:; style-src 'unsafe-inline';" />
</head>
<body>
<script>
const AsyncFunction = Object.getPrototypeOf(async function () {}).constructor;

window.addEventListener('message', async (event) => {
  const data = event.data;
  if (!data || data.channel !== 'toolhub-sandbox') return;
  const { runId, code, inputs, outputNames } = data;
  const started = performance.now();
  try {
    const fn = new AsyncFunction('inputs', code);
    const raw = await fn(inputs || {});
    let outputs = {};
    if (raw && typeof raw === 'object' && !Array.isArray(raw)) {
      outputs = raw;
    } else if (Array.isArray(outputNames) && outputNames.length > 0) {
      outputs = { [outputNames[0]]: raw };
    } else {
      outputs = { result: raw };
    }
    parent.postMessage({
      channel: 'toolhub-sandbox-result',
      runId,
      ok: true,
      outputs,
      durationMs: Math.round(performance.now() - started),
    }, '*');
  } catch (err) {
    parent.postMessage({
      channel: 'toolhub-sandbox-result',
      runId,
      ok: false,
      outputs: {},
      error: err instanceof Error ? err.message : String(err),
      durationMs: Math.round(performance.now() - started),
    }, '*');
  }
});

parent.postMessage({ channel: 'toolhub-sandbox-ready' }, '*');
</script>
</body>
</html>`

export function coerceInputValue(raw: unknown, port: PortDef): unknown {
  if (raw === undefined || raw === null || raw === '') {
    return port.defaultValue ?? (port.type === 'number' ? 0 : '')
  }
  switch (port.type) {
    case 'number': {
      const n = Number(raw)
      return Number.isFinite(n) ? n : 0
    }
    case 'json': {
      if (typeof raw === 'string') {
        try {
          return JSON.parse(raw)
        } catch {
          return raw
        }
      }
      return raw
    }
    default:
      return raw
  }
}

export async function runToolInSandbox(params: {
  code: string
  inputs: Record<string, unknown>
  inputPorts?: PortDef[]
  outputPorts?: PortDef[]
  timeoutMs?: number
}): Promise<ToolRunResult> {
  if (typeof window === 'undefined') {
    return {
      ok: false,
      outputs: {},
      error: 'Tool sandbox only runs in the browser.',
      durationMs: 0,
    }
  }

  const timeoutMs = params.timeoutMs ?? 12000
  const runId = `${Date.now()}-${Math.random().toString(36).slice(2)}`
  const started = performance.now()

  const preparedInputs: Record<string, unknown> = { ...params.inputs }
  if (params.inputPorts) {
    for (const p of params.inputPorts) {
      preparedInputs[p.name] = coerceInputValue(preparedInputs[p.name], p)
    }
  }

  return new Promise<ToolRunResult>((resolve) => {
    const iframe = document.createElement('iframe')
    // Opaque null origin: allow-scripts ONLY (never allow-same-origin)
    iframe.setAttribute('sandbox', 'allow-scripts')
    iframe.style.position = 'fixed'
    iframe.style.width = '0'
    iframe.style.height = '0'
    iframe.style.border = '0'
    iframe.style.opacity = '0'
    iframe.style.pointerEvents = 'none'
    iframe.srcdoc = SANDBOX_SRCDOC

    let settled = false
    let sent = false

    const cleanup = () => {
      window.clearTimeout(timer)
      window.removeEventListener('message', onMessage)
      iframe.remove()
    }

    const finish = (result: ToolRunResult) => {
      if (settled) return
      settled = true
      cleanup()
      resolve(result)
    }

    const timer = window.setTimeout(() => {
      finish({
        ok: false,
        outputs: {},
        error: `Execution timed out after ${Math.round(timeoutMs / 1000)}s.`,
        durationMs: Math.round(performance.now() - started),
      })
    }, timeoutMs)

    const onMessage = (event: MessageEvent) => {
      if (event.source !== iframe.contentWindow) return
      const data = event.data
      if (!data || typeof data !== 'object') return

      if (data.channel === 'toolhub-sandbox-ready' && !sent) {
        sent = true
        iframe.contentWindow?.postMessage(
          {
            channel: 'toolhub-sandbox',
            runId,
            code: params.code,
            inputs: preparedInputs,
            outputNames: (params.outputPorts ?? []).map((p) => p.name),
          },
          '*'
        )
        return
      }

      if (data.channel === 'toolhub-sandbox-result' && data.runId === runId) {
        finish({
          ok: Boolean(data.ok),
          outputs:
            data.outputs && typeof data.outputs === 'object' && !Array.isArray(data.outputs)
              ? (data.outputs as Record<string, unknown>)
              : {},
          error: typeof data.error === 'string' ? data.error : undefined,
          durationMs:
            typeof data.durationMs === 'number'
              ? data.durationMs
              : Math.round(performance.now() - started),
        })
      }
    }

    window.addEventListener('message', onMessage)
    document.body.appendChild(iframe)
  })
}

export type WorkflowNodeRun = {
  nodeId: string
  status: 'ok' | 'error' | 'skipped'
  outputs: Record<string, unknown>
  error?: string
  durationMs: number
}

export function topologicalSort(graph: WorkflowGraph): {
  order: string[]
  hasCycle: boolean
} {
  const inDegree = new Map<string, number>()
  const adj = new Map<string, string[]>()

  for (const node of graph.nodes) {
    inDegree.set(node.id, 0)
    adj.set(node.id, [])
  }

  for (const edge of graph.edges) {
    if (!inDegree.has(edge.fromNode) || !inDegree.has(edge.toNode)) continue
    adj.get(edge.fromNode)!.push(edge.toNode)
    inDegree.set(edge.toNode, (inDegree.get(edge.toNode) ?? 0) + 1)
  }

  const queue: string[] = []
  for (const [id, deg] of inDegree.entries()) {
    if (deg === 0) queue.push(id)
  }

  const order: string[] = []
  while (queue.length > 0) {
    const id = queue.shift()!
    order.push(id)
    for (const next of adj.get(id) ?? []) {
      const updated = (inDegree.get(next) ?? 1) - 1
      inDegree.set(next, updated)
      if (updated === 0) queue.push(next)
    }
  }

  return { order, hasCycle: order.length !== graph.nodes.length }
}

export async function executeWorkflowGraph(
  graph: WorkflowGraph,
  toolsBySlug: Record<string, ToolRecord>,
  onNodeUpdate?: (run: WorkflowNodeRun) => void
): Promise<{
  ok: boolean
  error?: string
  results: Record<string, WorkflowNodeRun>
}> {
  const { order, hasCycle } = topologicalSort(graph)
  if (hasCycle) {
    return {
      ok: false,
      error: 'Workflow contains a cycle. Remove the loop wire and run again.',
      results: {},
    }
  }

  const nodeMap = new Map(graph.nodes.map((n) => [n.id, n]))
  const results: Record<string, WorkflowNodeRun> = {}
  let allOk = true

  for (const nodeId of order) {
    const node = nodeMap.get(nodeId)
    if (!node) continue

    const tool = toolsBySlug[node.toolSlug]
    if (!tool) {
      const run: WorkflowNodeRun = {
        nodeId,
        status: 'error',
        outputs: {},
        error: `Tool "${node.toolSlug}" not found.`,
        durationMs: 0,
      }
      results[nodeId] = run
      onNodeUpdate?.(run)
      allOk = false
      continue
    }

    const incomingEdges = graph.edges.filter((e) => e.toNode === nodeId)
    const inputs: Record<string, unknown> = { ...(node.constInputs ?? {}) }

    let upstreamFailed = false
    for (const edge of incomingEdges) {
      const src = results[edge.fromNode]
      if (!src || src.status !== 'ok') {
        upstreamFailed = true
        break
      }
      if (edge.fromPort in src.outputs) {
        inputs[edge.toPort] = src.outputs[edge.fromPort]
      }
    }

    if (upstreamFailed) {
      const run: WorkflowNodeRun = {
        nodeId,
        status: 'skipped',
        outputs: {},
        error: 'Skipped because an upstream step failed.',
        durationMs: 0,
      }
      results[nodeId] = run
      onNodeUpdate?.(run)
      allOk = false
      continue
    }

    const res = await runToolInSandbox({
      code: tool.code,
      inputs,
      inputPorts: tool.inputs,
      outputPorts: tool.outputs,
    })

    const run: WorkflowNodeRun = {
      nodeId,
      status: res.ok ? 'ok' : 'error',
      outputs: res.outputs,
      error: res.error,
      durationMs: res.durationMs,
    }
    results[nodeId] = run
    onNodeUpdate?.(run)
    if (!res.ok) allOk = false
  }

  return { ok: allOk, results }
}
