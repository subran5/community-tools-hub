import { Suspense } from 'react'
import { createClient } from '@/lib/supabase/server'
import { mapToolRow, TOOL_COLUMNS } from '@/lib/data'
import ToolDiscovery from '@/components/ToolDiscovery'

async function ToolDiscoveryLoader() {
  const supabase = await createClient()
  const { data } = await supabase
    .from('tools')
    .select(TOOL_COLUMNS)
    .order('runs_count', { ascending: false })

  const tools = (data ?? []).map((row) => mapToolRow(row as Record<string, unknown>))
  return <ToolDiscovery tools={tools} />
}

export default function HomePage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen w-full items-center justify-center pt-16 text-sm opacity-70">
          Loading community tools...
        </div>
      }
    >
      <ToolDiscoveryLoader />
    </Suspense>
  )
}
