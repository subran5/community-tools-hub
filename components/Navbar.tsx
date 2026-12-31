'use client'

import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { useEffect, useState } from 'react'
import { Layers, Plus, User as UserIcon, Wrench } from 'lucide-react'
import { createClient } from '@/lib/supabase/client'

export default function Navbar() {
  const pathname = usePathname()
  const router = useRouter()
  const [supabase] = useState(() => createClient())
  const [accountLabel, setAccountLabel] = useState<string | null>(null)

  useEffect(() => {
    let active = true

    async function syncUser() {
      const {
        data: { user },
      } = await supabase.auth.getUser()
      if (!active) return

      if (!user) {
        setAccountLabel(null)
        return
      }

      const { data: profile } = await supabase
        .from('profiles')
        .select('username, display_name')
        .eq('id', user.id)
        .maybeSingle()

      if (!active) return

      const name =
        profile?.display_name?.trim() ||
        profile?.username?.trim() ||
        user.email?.split('@')[0] ||
        'Account'

      setAccountLabel(name)
    }

    syncUser()

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(() => {
      syncUser()
      router.refresh()
    })

    return () => {
      active = false
      subscription.unsubscribe()
    }
  }, [supabase, router])

  const onHome = pathname === '/'
  const onTools = pathname?.startsWith('/tools') && !pathname?.startsWith('/tools/new')
  const onWorkflows = pathname?.startsWith('/workflows')
  const onAccount = pathname?.startsWith('/account') || pathname?.startsWith('/login')

  function navLinkStyle(active: boolean): React.CSSProperties {
    return {
      color: active ? 'var(--accent)' : 'var(--ink-soft)',
      backgroundColor: active ? 'var(--accent-soft)' : 'transparent',
    }
  }

  return (
    <header
      style={{
        backgroundColor: 'rgba(255, 255, 255, 0.9)',
        borderColor: 'var(--border)',
      }}
      className="sticky top-0 z-40 h-16 w-full border-b backdrop-blur-md"
    >
      <div className="mx-auto flex h-full w-full max-w-6xl items-center justify-between gap-3 px-4 sm:px-6">
        <div className="flex items-center gap-2 sm:gap-6">
          <Link
            href="/"
            className="flex shrink-0 items-center gap-2.5 text-base font-bold tracking-tight"
          >
            <span
              style={{ backgroundColor: 'var(--accent)' }}
              className="flex h-8 w-8 items-center justify-center rounded-xl text-white shadow-xs"
            >
              <Wrench className="h-4 w-4" />
            </span>
            <span className="hidden sm:inline">ToolHub</span>
          </Link>

          <nav className="flex items-center gap-1">
            <Link
              href="/"
              style={navLinkStyle(onHome)}
              className="rounded-xl px-3 py-2 text-sm font-medium transition-colors hover:bg-[var(--surface-subtle)]"
            >
              Home
            </Link>
            <Link
              href="/tools"
              style={navLinkStyle(Boolean(onTools))}
              className="rounded-xl px-3 py-2 text-sm font-medium transition-colors hover:bg-[var(--surface-subtle)]"
            >
              All Tools
            </Link>
            <Link
              href="/workflows"
              style={navLinkStyle(Boolean(onWorkflows))}
              className="inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-sm font-medium transition-colors hover:bg-[var(--surface-subtle)]"
            >
              <Layers className="h-4 w-4" />
              <span>Shortcuts</span>
            </Link>
          </nav>
        </div>

        <div className="flex items-center gap-2">
          <Link
            href="/tools/new"
            style={{
              backgroundColor: 'var(--surface-subtle)',
              borderColor: 'var(--border)',
              color: 'var(--ink)',
            }}
            className="hidden items-center gap-1.5 rounded-xl border px-3 py-2 text-sm font-medium transition-colors hover:border-[var(--border-strong)] sm:inline-flex"
          >
            <Plus className="h-4 w-4" />
            <span>Make a tool</span>
          </Link>

          <Link
            href={accountLabel ? '/account' : '/login'}
            style={{
              backgroundColor: onAccount ? 'var(--accent-soft)' : 'var(--surface)',
              borderColor: onAccount ? 'var(--accent-border)' : 'var(--border)',
              color: onAccount ? 'var(--accent)' : 'var(--ink)',
            }}
            className="flex max-w-44 items-center gap-2 rounded-xl border px-3 py-2 text-sm font-medium transition-colors hover:border-[var(--border-strong)]"
          >
            <UserIcon className="h-4 w-4 shrink-0" />
            <span className="truncate">{accountLabel ?? 'Sign in'}</span>
          </Link>
        </div>
      </div>
    </header>
  )
}
