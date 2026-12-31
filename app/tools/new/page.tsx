import { Suspense } from 'react'
import { createClient } from '@/lib/supabase/server'
import { mapToolRow, TOOL_COLUMNS } from '@/lib/data'
import ToolEditor from '@/components/ToolEditor'
import type { ToolRecord } from '@/lib/types'

async function ToolEditorLoader({
  searchParams,
}: {
  searchParams: Promise<{ fork?: string; edit?: string }>
}) {
  const params = await searchParams
  const forkSlug = params.fork ?? null
  const editSlug = params.edit ?? null

  const supabase = await createClient()
  const { data: authData } = await supabase.auth.getUser()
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

  let sourceTool: ToolRecord | null = null
  let mode: 'create' | 'fork' | 'edit' = 'create'

  if (editSlug) {
    const { data } = await supabase
      .from('tools')
      .select(TOOL_COLUMNS)
      .eq('slug', editSlug)
      .maybeSingle()
    if (data) {
      const candidate = mapToolRow(data as Record<string, unknown>)
      sourceTool = candidate
      mode = user && candidate.author_id === user.id ? 'edit' : 'fork'
    }
  } else if (forkSlug) {
    const { data } = await supabase
      .from('tools')
      .select(TOOL_COLUMNS)
      .eq('slug', forkSlug)
      .maybeSingle()
    if (data) {
      sourceTool = mapToolRow(data as Record<string, unknown>)
      mode = 'fork'
    }
  }

  const suggestedSlug =
    mode === 'fork' && sourceTool
      ? `${sourceTool.slug}-remix-${crypto.randomUUID().slice(0, 6)}`
      : undefined

  return (
    <ToolEditor
      mode={mode}
      sourceTool={sourceTool}
      suggestedSlug={suggestedSlug}
      currentUserId={user?.id ?? null}
      authorHandle={authorHandle}
    />
  )
}

export default function NewToolPage({
  searchParams,
}: {
  searchParams: Promise<{ fork?: string; edit?: string }>
}) {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-[60vh] w-full items-center justify-center text-sm text-[var(--ink-muted)]">
          Loading creator studio...
        </div>
      }
    >
      <ToolEditorLoader searchParams={searchParams} />
    </Suspense>
  )
}
