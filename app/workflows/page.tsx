import { Suspense } from 'react'
import { createClient } from '@/lib/supabase/server'
import {
  mapToolRow,
  mapWorkflowRow,
  TOOL_COLUMNS,
  WORKFLOW_COLUMNS,
} from '@/lib/data'
import WorkflowBuilder from '@/components/WorkflowBuilder'

async function WorkflowLoader({
  searchParams,
}: {
  searchParams: Promise<{ wf?: string; add?: string }>
}) {
  const params = await searchParams
  const wfSlug = params.wf ?? null
  const addSlug = params.add ?? null

  const supabase = await createClient()

  const [{ data: toolRows }, { data: wfRows }, { data: authData }] = await Promise.all([
    supabase.from('tools').select(TOOL_COLUMNS).order('runs_count', { ascending: false }),
    supabase
      .from('workflows')
      .select(WORKFLOW_COLUMNS)
      .order('updated_at', { ascending: false }),
    supabase.auth.getUser(),
  ])

  const tools = (toolRows ?? []).map((r) => mapToolRow(r as Record<string, unknown>))
  const savedWorkflows = (wfRows ?? []).map((r) =>
    mapWorkflowRow(r as Record<string, unknown>)
  )

  const initialWorkflow = wfSlug
    ? savedWorkflows.find((w) => w.slug === wfSlug) ?? null
    : !addSlug && savedWorkflows.length > 0
      ? savedWorkflows[0]
      : null

  const user = authData.user
  let authorHandle = '@creator'
  if (user) {
    const { data: profile } = await supabase
      .from('profiles')
      .select('username, display_name')
      .eq('id', user.id)
      .maybeSingle()
    const raw =
      profile?.username?.trim() ||
      profile?.display_name?.trim() ||
      user.email?.split('@')[0] ||
      'creator'
    authorHandle = raw.startsWith('@') ? raw : `@${raw}`
  }

  return (
    <WorkflowBuilder
      tools={tools}
      savedWorkflows={savedWorkflows}
      initialWorkflow={initialWorkflow}
      initialAddSlug={addSlug}
      currentUserId={user?.id ?? null}
      authorHandle={authorHandle}
    />
  )
}

export default function WorkflowsPage({
  searchParams,
}: {
  searchParams: Promise<{ wf?: string; add?: string }>
}) {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-[60vh] w-full items-center justify-center text-sm text-[var(--ink-muted)]">
          Loading Shortcuts...
        </div>
      }
    >
      <WorkflowLoader searchParams={searchParams} />
    </Suspense>
  )
}
