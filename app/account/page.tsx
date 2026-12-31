'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useEffect, useState } from 'react'
import { Layers, LogOut, Plus, Wrench } from 'lucide-react'
import { createClient } from '@/lib/supabase/client'

type OwnItem = {
  id: string
  slug: string
  name: string
  is_public: boolean
}

export default function AccountPage() {
  const router = useRouter()
  const [supabase] = useState(() => createClient())

  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [signingOut, setSigningOut] = useState(false)
  const [userId, setUserId] = useState<string | null>(null)
  const [email, setEmail] = useState('')
  const [username, setUsername] = useState('')
  const [displayName, setDisplayName] = useState('')
  const [bio, setBio] = useState('')
  const [myTools, setMyTools] = useState<OwnItem[]>([])
  const [myWorkflows, setMyWorkflows] = useState<OwnItem[]>([])
  const [status, setStatus] = useState<{ type: 'ok' | 'err'; text: string } | null>(null)

  useEffect(() => {
    async function loadProfile() {
      const {
        data: { user },
      } = await supabase.auth.getUser()
      if (!user) {
        router.replace('/login')
        return
      }

      setUserId(user.id)
      setEmail(user.email ?? '')

      const [{ data: profile }, { data: tools }, { data: workflows }] = await Promise.all([
        supabase
          .from('profiles')
          .select('username, display_name, bio')
          .eq('id', user.id)
          .maybeSingle(),
        supabase
          .from('tools')
          .select('id, slug, name, is_public')
          .eq('author_id', user.id)
          .order('updated_at', { ascending: false }),
        supabase
          .from('workflows')
          .select('id, slug, name, is_public')
          .eq('author_id', user.id)
          .order('updated_at', { ascending: false }),
      ])

      if (profile) {
        setUsername(profile.username ?? '')
        setDisplayName(profile.display_name ?? '')
        setBio(profile.bio ?? '')
      }
      setMyTools((tools ?? []) as OwnItem[])
      setMyWorkflows((workflows ?? []) as OwnItem[])
      setLoading(false)
    }

    loadProfile()
  }, [supabase, router])

  async function handleSave(e: React.FormEvent) {
    e.preventDefault()
    if (!userId) return
    setSaving(true)
    setStatus(null)

    const cleanUsername = username.trim().toLowerCase().replace(/[^a-z0-9_-]/g, '')

    const { error } = await supabase.from('profiles').upsert({
      id: userId,
      username: cleanUsername || null,
      display_name: displayName.trim() || null,
      bio: bio.trim() || null,
    })

    setSaving(false)
    if (error) {
      setStatus({ type: 'err', text: error.message })
    } else {
      setUsername(cleanUsername)
      setStatus({ type: 'ok', text: 'Your settings have been saved.' })
    }
  }

  async function handleSignOut() {
    setSigningOut(true)
    try {
      const { error } = await supabase.auth.signOut()
      if (error) {
        setStatus({ type: 'err', text: error.message })
        setSigningOut(false)
        return
      }
      router.replace('/login')
      router.refresh()
    } catch {
      setSigningOut(false)
    }
  }

  if (loading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center text-sm text-[var(--ink-muted)]">
        Loading your account...
      </div>
    )
  }

  return (
    <main className="mx-auto w-full max-w-4xl space-y-8 px-4 py-10 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-semibold tracking-tight text-[var(--ink)]">
            Your Account
          </h1>
          <p className="text-sm text-[var(--ink-soft)]">
            Update how your name appears and find everything you&apos;ve created.
          </p>
        </div>
        <button
          type="button"
          onClick={handleSignOut}
          disabled={signingOut}
          className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-[var(--border)] bg-white px-4 py-2 text-sm font-semibold text-[var(--ink)] hover:border-[var(--border-strong)] disabled:opacity-50"
        >
          <LogOut className="h-4 w-4" />
          <span>{signingOut ? 'Signing out...' : 'Sign out'}</span>
        </button>
      </div>

      <form onSubmit={handleSave} className="card-surface space-y-5 rounded-3xl p-6 sm:p-8">
        <div className="space-y-1.5">
          <label className="block text-sm font-semibold text-[var(--ink-soft)]">
            Email address
          </label>
          <input
            type="text"
            disabled
            value={email}
            className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface-subtle)] px-3.5 py-2.5 text-sm text-[var(--ink-muted)]"
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <label htmlFor="displayName" className="block text-sm font-semibold text-[var(--ink)]">
              Display name
            </label>
            <input
              id="displayName"
              type="text"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              placeholder="Your name"
              className="w-full rounded-xl border border-[var(--border-strong)] bg-white px-3.5 py-2.5 text-sm text-[var(--ink)] focus:border-[var(--accent)] focus:outline-none focus:ring-3 focus:ring-[var(--accent-soft)]"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="username" className="block text-sm font-semibold text-[var(--ink)]">
              Username
            </label>
            <input
              id="username"
              type="text"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="your_name"
              className="w-full rounded-xl border border-[var(--border-strong)] bg-white px-3.5 py-2.5 text-sm text-[var(--ink)] focus:border-[var(--accent)] focus:outline-none focus:ring-3 focus:ring-[var(--accent-soft)]"
            />
          </div>
        </div>

        <div className="space-y-1.5">
          <label htmlFor="bio" className="block text-sm font-semibold text-[var(--ink)]">
            Short bio
          </label>
          <textarea
            id="bio"
            rows={3}
            value={bio}
            onChange={(e) => setBio(e.target.value)}
            placeholder="Say a little bit about yourself (optional)..."
            className="w-full rounded-xl border border-[var(--border-strong)] bg-white px-3.5 py-2.5 text-sm text-[var(--ink)] focus:border-[var(--accent)] focus:outline-none focus:ring-3 focus:ring-[var(--accent-soft)]"
          />
        </div>

        {status && (
          <p
            className={`rounded-xl border px-4 py-2.5 text-sm ${
              status.type === 'ok'
                ? 'border-[var(--accent-border)] bg-[var(--accent-soft)] text-[var(--accent)]'
                : 'border-[var(--danger-border)] bg-[var(--danger-soft)] text-[var(--danger)]'
            }`}
          >
            {status.text}
          </p>
        )}

        <button
          type="submit"
          disabled={saving}
          style={{ backgroundColor: 'var(--accent)' }}
          className="cursor-pointer rounded-xl px-5 py-2.5 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-[var(--accent-hover)] disabled:opacity-50"
        >
          {saving ? 'Saving...' : 'Save changes'}
        </button>
      </form>

      <div className="grid gap-5 sm:grid-cols-2">
        <section className="card-surface space-y-4 rounded-2xl p-6">
          <div className="flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-base font-bold text-[var(--ink)]">
              <Wrench className="h-4 w-4 text-[var(--accent)]" />
              <span>Your tools ({myTools.length})</span>
            </h2>
            <Link
              href="/tools/new"
              className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--accent)] hover:underline"
            >
              <Plus className="h-3.5 w-3.5" />
              New
            </Link>
          </div>
          {myTools.length === 0 ? (
            <p className="text-sm text-[var(--ink-soft)]">
              You haven&apos;t created any tools yet.
            </p>
          ) : (
            <ul className="space-y-2.5">
              {myTools.map((t) => (
                <li key={t.id} className="flex items-center justify-between text-sm">
                  <Link href={`/tools/${t.slug}`} className="font-medium text-[var(--ink)] hover:text-[var(--accent)] hover:underline">
                    {t.name}
                  </Link>
                  <span className="text-xs text-[var(--ink-muted)]">
                    {t.is_public ? 'Shared' : 'Private'}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="card-surface space-y-4 rounded-2xl p-6">
          <div className="flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-base font-bold text-[var(--ink)]">
              <Layers className="h-4 w-4 text-[var(--accent)]" />
              <span>Your Shortcuts ({myWorkflows.length})</span>
            </h2>
            <Link
              href="/workflows"
              className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--accent)] hover:underline"
            >
              <Plus className="h-3.5 w-3.5" />
              New
            </Link>
          </div>
          {myWorkflows.length === 0 ? (
            <p className="text-sm text-[var(--ink-soft)]">
              You haven&apos;t saved any Shortcuts yet.
            </p>
          ) : (
            <ul className="space-y-2.5">
              {myWorkflows.map((w) => (
                <li key={w.id} className="flex items-center justify-between text-sm">
                  <Link href={`/workflows?wf=${w.slug}`} className="font-medium text-[var(--ink)] hover:text-[var(--accent)] hover:underline">
                    {w.name}
                  </Link>
                  <span className="text-xs text-[var(--ink-muted)]">
                    {w.is_public ? 'Shared' : 'Private'}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </main>
  )
}
