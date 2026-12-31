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
          setMessage('Account created! Please check your email for a confirmation link.')
        }
      }
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="card-surface space-y-6 rounded-3xl p-8">
      <div className="space-y-1.5 text-center">
        <h1 className="font-display text-3xl font-semibold tracking-tight text-[var(--ink)]">
          {mode === 'login' ? 'Welcome back' : 'Create your account'}
        </h1>
        <p className="text-sm text-[var(--ink-soft)]">
          {mode === 'login'
            ? 'Sign in to save your tools and Shortcuts.'
            : 'Free forever — build, customize, and save your own tools.'}
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="space-y-1.5">
          <label htmlFor="email" className="block text-sm font-semibold text-[var(--ink)]">
            Email address
          </label>
          <input
            id="email"
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
            className="w-full rounded-xl border border-[var(--border-strong)] bg-white px-3.5 py-2.5 text-sm text-[var(--ink)] focus:border-[var(--accent)] focus:outline-none focus:ring-3 focus:ring-[var(--accent-soft)]"
          />
        </div>

        <div className="space-y-1.5">
          <label htmlFor="password" className="block text-sm font-semibold text-[var(--ink)]">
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
            className="w-full rounded-xl border border-[var(--border-strong)] bg-white px-3.5 py-2.5 text-sm text-[var(--ink)] focus:border-[var(--accent)] focus:outline-none focus:ring-3 focus:ring-[var(--accent-soft)]"
          />
        </div>

        {error && (
          <p
            style={{
              backgroundColor: 'var(--danger-soft)',
              borderColor: 'var(--danger-border)',
              color: 'var(--danger)',
            }}
            className="rounded-xl border px-3.5 py-2.5 text-sm"
          >
            {error}
          </p>
        )}

        {message && (
          <p
            style={{
              backgroundColor: 'var(--accent-soft)',
              borderColor: 'var(--accent-border)',
              color: 'var(--accent)',
            }}
            className="rounded-xl border px-3.5 py-2.5 text-sm"
          >
            {message}
          </p>
        )}

        <button
          type="submit"
          disabled={loading}
          style={{ backgroundColor: 'var(--accent)' }}
          className="w-full cursor-pointer rounded-xl px-4 py-3 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-[var(--accent-hover)] disabled:opacity-50"
        >
          {loading
            ? 'Please wait...'
            : mode === 'login'
              ? 'Sign in'
              : 'Create account'}
        </button>
      </form>

      <div className="flex items-center justify-between border-t border-[var(--border)] pt-4 text-sm text-[var(--ink-soft)]">
        <span>{mode === 'login' ? 'New here?' : 'Already have an account?'}</span>
        <button
          type="button"
          onClick={() => {
            setError(null)
            setMessage(null)
            setMode(mode === 'login' ? 'signup' : 'login')
          }}
          className="cursor-pointer font-semibold text-[var(--accent)] hover:underline"
        >
          {mode === 'login' ? 'Create an account' : 'Sign in'}
        </button>
      </div>
    </div>
  )
}
