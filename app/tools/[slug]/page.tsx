import { Suspense } from 'react'
import { notFound } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { mapToolRow, TOOL_COLUMNS } from '@/lib/data'
import ToolWorkbench from '@/components/ToolWorkbench'

async function ToolDetailLoader({
  params,
}: {
  params: Promise<{ slug: string }>
}) {
  const { slug } = await params
  const supabase = await createClient()

  const [{ data: row }, { data: authData }] = await Promise.all([
    supabase.from('tools').select(TOOL_COLUMNS).eq('slug', slug).maybeSingle(),
    supabase.auth.getUser(),
  ])

  if (!row) {
    notFound()
  }

  const tool = mapToolRow(row as Record<string, unknown>)

  let forkedFrom: { slug: string; name: string; author_handle: string } | null = null
  if (tool.forked_from_id) {
    const { data: parent } = await supabase
      .from('tools')
      .select('slug, name, author_handle')
      .eq('id', tool.forked_from_id)
      .maybeSingle()
    if (parent) {
      forkedFrom = {
        slug: String(parent.slug),
        name: String(parent.name),
        author_handle: String(parent.author_handle ?? '@toolhub'),
      }
    }
  }

  const currentUserId = authData.user?.id ?? null
  const isOwner = Boolean(currentUserId && tool.author_id === currentUserId)

  return (
    <ToolWorkbench
      tool={tool}
      forkedFrom={forkedFrom}
      isOwner={isOwner}
      currentUserId={currentUserId}
    />
  )
}

export default function ToolDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>
}) {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-[60vh] w-full items-center justify-center text-sm text-[var(--ink-muted)]">
          Loading tool...
        </div>
      }
    >
      <ToolDetailLoader params={params} />
    </Suspense>
  )
}
