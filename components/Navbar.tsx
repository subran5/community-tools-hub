'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useEffect, useState } from 'react'
import type { User } from '@supabase/supabase-js'
import { Wrench, GitBranch, LogOut, LogIn } from 'lucide-react'
import { createClient } from '@/lib/supabase/client'

export default function Navbar() {
  const router = useRouter()
  const [supabase] = useState(() => createClient())
  const [user, setUser] = useState<User | null>(null)

  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => {
      setUser(data.user ?? null)
    })

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null)
      router.refresh()
    })

    return () => subscription.unsubscribe()
  }, [supabase, router])

  async function handleSignOut() {
    await supabase.auth.signOut()
    router.push('/login')
    router.refresh()
  }

  return (
    <header className="border-b border-slate-800 bg-slate-950/90 text-slate-100">
      <div className="max-w-6xl mx-auto px-4 h-14 flex items-center justify-between gap-4">
        <div className="flex items-center gap-6">
          <Link href="/" className="font-semibold tracking-tight text-white">
            ToolHub
          </Link>
          <nav className="flex items-center gap-4 text-sm text-slate-300">
            <Link href="/tools" className="hover:text-white flex items-center gap-1.5">
              <Wrench className="w-4 h-4" />
              <span>Tools</span>
            </Link>
            <Link href="/workflows" className="hover:text-white flex items-center gap-1.5">
              <GitBranch className="w-4 h-4" />
              <span>Workflows</span>
            </Link>
          </nav>
        </div>

        <div className="flex items-center gap-3 text-sm">
          {user ? (
            <>
              <Link href="/account" className="text-slate-300 hover:text-white hidden sm:inline truncate max-w-48">
                {user.email}
              </Link>
              <button
                type="button"
                onClick={handleSignOut}
                className="px-3 py-1.5 rounded-md bg-slate-800 hover:bg-slate-700 text-slate-100 flex items-center gap-1.5 cursor-pointer"
              >
                <LogOut className="w-4 h-4" />
                <span>Sign out</span>
              </button>
            </>
          ) : (
            <Link
              href="/login"
              className="px-3 py-1.5 rounded-md bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-medium flex items-center gap-1.5"
            >
              <LogIn className="w-4 h-4" />
              <span>Log in</span>
            </Link>
          )}
        </div>
      </div>
    </header>
  )
}