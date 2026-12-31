'use client'

import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { createClient } from '@/lib/supabase/client'

export default function LoginForm() {
  const router = useRouter()
  const [supabase] = useState(() => createClient())

  const [mode, setMode] = useState<'login' | 'signup'>('login')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [message, setMessage] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    setMessage(null)
    setLoading(true)

    try {
      if (mode === 'login') {
        const { error: signInError } = await supabase.auth.signInWithPassword({
          email,
          password,
        })
        if (signInError) {
          setError(signInError.message)
          return
        }
        router.replace('/account')
        router.refresh()
      } else {
        const { data, error: signUpError } = await supabase.auth.signUp({
          email,
          password,
        })
        if (signUpError) {
          setError(signUpError.message)
          return
        }
        if (data.session) {
          router.replace('/account')
          router.refresh()
        } else {
          setMessage('Account created. Check your email to confirm if email confirmation is enabled.')
        }
      }
    } finally {
      setLoading(false)
    }
  }

  return (
    <div
      style={{
        backgroundColor: 'var(--bg-surface-expanded)',
        borderColor: 'var(--border-strong)',
        color: 'var(--text-primary)',
      }}
      className="module-chamfer module-3d dither-glass space-y-6 border p-7"
    >
      <div className="space-y-1">
        <h1 className="text-2xl font-bold tracking-tight">
          {mode === 'login' ? 'Log in to ToolHub' : 'Create an account'}
        </h1>
        <p style={{ color: 'var(--text-secondary)' }} className="text-sm">
          {mode === 'login'
            ? 'Sign in to publish, fork, and save workflows.'
            : 'Sign up to start building and chaining community tools.'}
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="space-y-1.5">
          <label htmlFor="email" className="block text-xs font-semibold tracking-wider uppercase">
            Email
          </label>
          <input
            id="email"
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
            style={{
              backgroundColor: 'var(--bg-input)',
              borderColor: 'var(--border-strong)',
              color: 'var(--text-primary)',
            }}
            className="w-full rounded-lg border px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[var(--purple-muted)]"
          />
        </div>

        <div className="space-y-1.5">
          <label htmlFor="password" className="block text-xs font-semibold tracking-wider uppercase">
            Password
          </label>
          <input
            id="password"
            type="password"
            required
            minLength={6}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="At least 6 characters"
            style={{
              backgroundColor: 'var(--bg-input)',
              borderColor: 'var(--border-strong)',
              color: 'var(--text-primary)',
            }}
            className="w-full rounded-lg border px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[var(--purple-muted)]"
          />
        </div>

        {error && (
          <p className="rounded-lg border border-rose-500/40 bg-rose-500/15 px-3 py-2 text-sm text-rose-300">
            {error}
          </p>
        )}

        {message && (
          <p
            style={{
              backgroundColor: 'var(--accent-orange-soft)',
              borderColor: 'var(--accent-orange)',
              color: 'var(--accent-orange)',
            }}
            className="rounded-lg border px-3 py-2 text-sm"
          >
            {message}
          </p>
        )}

        <button
          type="submit"
          disabled={loading}
          style={{ backgroundColor: 'var(--purple-solid)', color: '#ffffff' }}
          className="w-full cursor-pointer rounded-lg px-4 py-2.5 text-sm font-semibold transition-opacity hover:opacity-90 disabled:opacity-50"
        >
          {loading ? 'Please wait...' : mode === 'login' ? 'Log in' : 'Sign up'}
        </button>
      </form>

      <div
        style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-secondary)' }}
        className="flex items-center justify-between border-t pt-3 text-sm"
      >
        <span>{mode === 'login' ? 'Need an account?' : 'Already have an account?'}</span>
        <button
          type="button"
          onClick={() => {
            setError(null)
            setMessage(null)
            setMode(mode === 'login' ? 'signup' : 'login')
          }}
          style={{ color: 'var(--accent-orange)' }}
          className="cursor-pointer font-semibold hover:underline"
        >
          {mode === 'login' ? 'Sign up' : 'Log in'}
        </button>
      </div>
    </div>
  )
}
