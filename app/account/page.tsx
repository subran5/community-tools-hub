'use client'

import { useRouter } from 'next/navigation'
import { useEffect, useState } from 'react'
import { LogOut } from 'lucide-react'
import { createClient } from '@/lib/supabase/client'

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
  const [status, setStatus] = useState<{ type: 'ok' | 'err'; text: string } | null>(null)

  useEffect(() => {
    setSigningOut(false)

    async function loadProfile() {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) {
        router.replace('/login')
        return
      }

      setUserId(user.id)
      setEmail(user.email ?? '')

      const { data: profile } = await supabase
        .from('profiles')
        .select('username, display_name, bio')
        .eq('id', user.id)
        .single()

      if (profile) {
        setUsername(profile.username ?? '')
        setDisplayName(profile.display_name ?? '')
        setBio(profile.bio ?? '')
      }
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

    const { error } = await supabase
      .from('profiles')
      .upsert({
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
    return <main className="max-w-2xl mx-auto px-4 py-12 text-slate-400">Loading account...</main>
  }

  return (
    <main className="max-w-2xl mx-auto px-4 py-10 space-y-8">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">Account Settings</h1>
          <p className="text-sm text-slate-400">Manage your public creator profile and session.</p>
        </div>
        <button
          type="button"
          onClick={handleSignOut}
          disabled={signingOut}
          className="px-3.5 py-2 rounded-md bg-slate-800 hover:bg-slate-700 disabled:opacity-50 text-slate-100 text-sm flex items-center gap-1.5 cursor-pointer"
        >
          <LogOut className="w-4 h-4" />
          <span>{signingOut ? 'Signing out...' : 'Sign out'}</span>
        </button>
      </div>

      <form onSubmit={handleSave} className="rounded-xl border border-slate-800 bg-slate-900/60 p-6 space-y-5">
        <div className="space-y-1.5">
          <label className="block text-sm text-slate-400">Email (read-only)</label>
          <input
            type="text"
            disabled
            value={email}
            className="w-full rounded-md border border-slate-800 bg-slate-950/60 px-3 py-2 text-sm text-slate-400"
          />
        </div>

        <div className="space-y-1.5">
          <label htmlFor="username" className="block text-sm text-slate-300">Username / Handle</label>
          <input
            id="username"
            type="text"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            placeholder="your_handle"
            className="w-full rounded-md border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus:border-emerald-400 focus:outline-none"
          />
        </div>

        <div className="space-y-1.5">
          <label htmlFor="displayName" className="block text-sm text-slate-300">Display Name</label>
          <input
            id="displayName"
            type="text"
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
            placeholder="Your Name"
            className="w-full rounded-md border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus:border-emerald-400 focus:outline-none"
          />
        </div>

        <div className="space-y-1.5">
          <label htmlFor="bio" className="block text-sm text-slate-300">Bio</label>
          <textarea
            id="bio"
            rows={3}
            value={bio}
            onChange={(e) => setBio(e.target.value)}
            placeholder="Tell the community what tools you build..."
            className="w-full rounded-md border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus:border-emerald-400 focus:outline-none"
          />
        </div>

        {status && (
          <p
            className={`text-sm rounded-md px-3 py-2 border ${
              status.type === 'ok'
                ? 'text-emerald-300 bg-emerald-950/40 border-emerald-900'
                : 'text-rose-400 bg-rose-950/40 border-rose-900'
            }`}
          >
            {status.text}
          </p>
        )}

        <button
          type="submit"
          disabled={saving}
          className="rounded-md bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 px-4 py-2 text-sm font-medium text-slate-950 cursor-pointer"
        >
          {saving ? 'Saving...' : 'Save changes'}
        </button>
      </form>
    </main>
  )
}