'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useEffect, useState } from 'react'
import { GitBranch, LogOut, Plus, Wrench } from 'lucide-react'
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
          .single(),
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
      setStatus({ type: 'ok', text: 'Profile settings saved.' })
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
      <div className="flex min-h-screen w-full items-center justify-center pt-16 text-sm opacity-70">
        Loading account...
      </div>
    )
  }

  return (
    <div className="flex min-h-screen w-full flex-col pt-16">
      <div aria-hidden="true" className="ambient-bg pointer-events-none fixed inset-0 -z-10" />

      <main className="mx-auto w-full max-w-4xl space-y-8 px-6 py-10">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold tracking-tight">Account Settings</h1>
            <p style={{ color: 'var(--text-secondary)' }} className="text-sm">
              Manage your creator profile, tools, and saved workflows.
            </p>
          </div>
          <button
            type="button"
            onClick={handleSignOut}
            disabled={signingOut}
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-strong)',
              color: 'var(--text-primary)',
            }}
            className="dither-glass flex cursor-pointer items-center gap-1.5 rounded-lg border px-3.5 py-2 text-sm font-medium hover:opacity-90 disabled:opacity-50"
          >
            <LogOut className="h-4 w-4" />
            <span>{signingOut ? 'Signing out...' : 'Sign out'}</span>
          </button>
        </div>

        <form
          onSubmit={handleSave}
          style={{
            backgroundColor: 'var(--bg-surface-expanded)',
            borderColor: 'var(--border-strong)',
          }}
          className="module-chamfer module-3d dither-glass space-y-5 border p-6"
        >
          <div className="space-y-1.5">
            <label style={{ color: 'var(--text-secondary)' }} className="block text-xs font-semibold uppercase tracking-wider">
              Email (read-only)
            </label>
            <input
              type="text"
              disabled
              value={email}
              style={{
                backgroundColor: 'var(--bg-input)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-secondary)',
              }}
              className="w-full rounded-lg border px-3 py-2 text-sm"
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label htmlFor="username" className="block text-xs font-semibold uppercase tracking-wider">
                Username / Handle
              </label>
              <input
                id="username"
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="your_handle"
                style={{
                  backgroundColor: 'var(--bg-input)',
                  borderColor: 'var(--border-strong)',
                  color: 'var(--text-primary)',
                }}
                className="w-full rounded-lg border px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[var(--purple-muted)]"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="displayName" className="block text-xs font-semibold uppercase tracking-wider">
                Display Name
              </label>
              <input
                id="displayName"
                type="text"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder="Your Name"
                style={{
                  backgroundColor: 'var(--bg-input)',
                  borderColor: 'var(--border-strong)',
                  color: 'var(--text-primary)',
                }}
                className="w-full rounded-lg border px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[var(--purple-muted)]"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="bio" className="block text-xs font-semibold uppercase tracking-wider">
              Bio
            </label>
            <textarea
              id="bio"
              rows={3}
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              placeholder="Tell the community what tools you build..."
              style={{
                backgroundColor: 'var(--bg-input)',
                borderColor: 'var(--border-strong)',
                color: 'var(--text-primary)',
              }}
              className="w-full rounded-lg border px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[var(--purple-muted)]"
            />
          </div>

          {status && (
            <p
              className={`rounded-lg border px-3 py-2 text-sm ${
                status.type === 'ok'
                  ? 'border-[var(--border-strong)] bg-[var(--purple-soft)]'
                  : 'border-rose-500/40 bg-rose-500/15 text-rose-300'
              }`}
            >
              {status.text}
            </p>
          )}

          <button
            type="submit"
            disabled={saving}
            style={{ backgroundColor: 'var(--purple-solid)', color: '#ffffff' }}
            className="cursor-pointer rounded-lg px-5 py-2 text-sm font-semibold transition-opacity hover:opacity-90 disabled:opacity-50"
          >
            {saving ? 'Saving...' : 'Save changes'}
          </button>
        </form>

        <div className="grid gap-6 sm:grid-cols-2">
          <section
            style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-strong)' }}
            className="dither-glass space-y-3 rounded-xl border p-5"
          >
            <div className="flex items-center justify-between">
              <h2 className="flex items-center gap-2 text-sm font-bold uppercase tracking-wider">
                <Wrench style={{ color: 'var(--purple-muted)' }} className="h-4 w-4" />
                <span>My Tools ({myTools.length})</span>
              </h2>
              <Link
                href="/tools/new"
                style={{ color: 'var(--accent-orange)' }}
                className="inline-flex items-center gap-1 text-xs font-semibold hover:underline"
              >
                <Plus className="h-3.5 w-3.5" />
                New
              </Link>
            </div>
            {myTools.length === 0 ? (
              <p style={{ color: 'var(--text-secondary)' }} className="text-xs">
                No tools published yet. Create one or fork a community tool.
              </p>
            ) : (
              <ul className="space-y-2">
                {myTools.map((t) => (
                  <li key={t.id} className="flex items-center justify-between text-sm">
                    <Link href={`/tools/${t.slug}`} className="font-medium hover:underline">
                      {t.name}
                    </Link>
                    <span style={{ color: 'var(--text-secondary)' }} className="text-[11px]">
                      {t.is_public ? 'public' : 'private'}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section
            style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-strong)' }}
            className="dither-glass space-y-3 rounded-xl border p-5"
          >
            <div className="flex items-center justify-between">
              <h2 className="flex items-center gap-2 text-sm font-bold uppercase tracking-wider">
                <GitBranch style={{ color: 'var(--purple-muted)' }} className="h-4 w-4" />
                <span>My Workflows ({myWorkflows.length})</span>
              </h2>
              <Link
                href="/workflows"
                style={{ color: 'var(--accent-orange)' }}
                className="inline-flex items-center gap-1 text-xs font-semibold hover:underline"
              >
                <Plus className="h-3.5 w-3.5" />
                Build
              </Link>
            </div>
            {myWorkflows.length === 0 ? (
              <p style={{ color: 'var(--text-secondary)' }} className="text-xs">
                No saved workflows yet. Chain tools on the Workflows canvas.
              </p>
            ) : (
              <ul className="space-y-2">
                {myWorkflows.map((w) => (
                  <li key={w.id} className="flex items-center justify-between text-sm">
                    <Link href={`/workflows?wf=${w.slug}`} className="font-medium hover:underline">
                      {w.name}
                    </Link>
                    <span style={{ color: 'var(--text-secondary)' }} className="text-[11px]">
                      {w.is_public ? 'public' : 'private'}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </main>
    </div>
  )
}
