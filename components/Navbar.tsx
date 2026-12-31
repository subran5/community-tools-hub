'use client'

import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { useEffect, useState, useSyncExternalStore } from 'react'
import { createPortal } from 'react-dom'
import { GitBranch, User as UserIcon, Wrench } from 'lucide-react'
import { createClient } from '@/lib/supabase/client'

export default function Navbar() {
  const pathname = usePathname()
  const router = useRouter()
  const [supabase] = useState(() => createClient())
  const [accountLabel, setAccountLabel] = useState<string | null>(null)
  const mounted = useSyncExternalStore(
    () => () => {},
    () => true,
    () => false
  )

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
        .single()

      if (!active) return

      const handle =
        profile?.username?.trim() ||
        profile?.display_name?.trim() ||
        user.email?.split('@')[0] ||
        'Account'

      setAccountLabel(handle.startsWith('@') ? handle : `@${handle}`)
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

  if (!mounted) return null

  const onTools = pathname?.startsWith('/tools')
  const onWorkflows = pathname?.startsWith('/workflows')
  const onAccount = pathname?.startsWith('/account') || pathname?.startsWith('/login')

  return createPortal(
    <header
      style={{
        position: 'fixed',
        top: 0,
        left: 0,
        right: 0,
        zIndex: 9999,
        backgroundColor: 'var(--bg-nav)',
        borderColor: 'var(--border-subtle)',
        backdropFilter: 'blur(12px) saturate(135%)',
        WebkitBackdropFilter: 'blur(12px) saturate(135%)',
      }}
      className="h-14 w-full border-b"
    >
      <div className="relative flex h-full w-full items-center justify-between px-4 sm:px-8 lg:px-12">
        <div className="flex items-center gap-3 sm:gap-6">
          <Link
            href="/"
            className="flex items-center gap-2.5 text-sm font-semibold tracking-[0.18em] uppercase sm:text-base"
          >
            <span
              style={{ backgroundColor: 'var(--purple-muted)' }}
              className="h-2 w-2 rounded-xs"
            />
            <span>TOOLHUB</span>
          </Link>

          <Link
            href="/tools"
            style={{
              color: onTools ? 'var(--text-primary)' : 'var(--text-secondary)',
              backgroundColor: onTools ? 'var(--purple-soft)' : 'transparent',
              borderColor: onTools ? 'var(--border-strong)' : 'transparent',
            }}
            className="flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-sm font-medium transition-colors hover:opacity-90"
          >
            <Wrench style={{ color: 'var(--purple-muted)' }} className="h-4 w-4" />
            <span>Tools</span>
          </Link>

          <Link
            href="/workflows"
            style={{
              color: onWorkflows ? 'var(--text-primary)' : 'var(--text-secondary)',
              backgroundColor: onWorkflows ? 'var(--purple-soft)' : 'transparent',
              borderColor: onWorkflows ? 'var(--border-strong)' : 'transparent',
            }}
            className="flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-sm font-medium transition-colors hover:opacity-90"
          >
            <GitBranch style={{ color: 'var(--purple-muted)' }} className="h-4 w-4" />
            <span>Workflows</span>
          </Link>
        </div>

        <Link
          href={accountLabel ? '/account' : '/login'}
          style={{
            backgroundColor: onAccount ? 'var(--accent-orange-soft)' : 'var(--bg-surface)',
            borderColor: onAccount ? 'var(--accent-orange)' : 'var(--border-strong)',
            color: 'var(--text-primary)',
          }}
          className="flex max-w-48 items-center gap-2 rounded-lg border px-3.5 py-1.5 text-sm font-medium backdrop-blur-md transition-colors hover:opacity-95"
        >
          <UserIcon
            style={{ color: onAccount ? 'var(--accent-orange)' : 'var(--purple-muted)' }}
            className="h-3.5 w-3.5 shrink-0"
          />
          <span className="truncate">{accountLabel ?? 'Account'}</span>
        </Link>
      </div>
    </header>,
    document.body
  )
}
