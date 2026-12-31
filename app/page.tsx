import { Suspense } from 'react'
import { createClient } from '@/lib/supabase/server'
import {
  mapToolRow,
  mapWorkflowRow,
  TOOL_COLUMNS,
  WORKFLOW_COLUMNS,
} from '@/lib/data'
import ToolDiscovery from '@/components/ToolDiscovery'

async function HomeLoader() {
  const supabase = await createClient()
  const [{ data: toolRows }, { data: wfRows }] = await Promise.all([
    supabase.from('tools').select(TOOL_COLUMNS).order('runs_count', { ascending: false }),
    supabase
      .from('workflows')
      .select(WORKFLOW_COLUMNS)
      .order('runs_count', { ascending: false })
      .limit(3),
  ])

  const tools = (toolRows ?? []).map((row) => mapToolRow(row as Record<string, unknown>))
  const workflows = (wfRows ?? []).map((row) =>
    mapWorkflowRow(row as Record<string, unknown>)
  )

  return <ToolDiscovery tools={tools} workflows={workflows} />
}

export default function HomePage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto flex min-h-[60vh] max-w-6xl items-center justify-center px-6 text-sm text-[var(--ink-muted)]">
          Loading tools...
        </div>
      }
    >
      <HomeLoader />
    </Suspense>
  )
}
