import { Suspense } from 'react'
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import LoginForm from '@/components/LoginForm'

async function LoginGate() {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (user) {
    redirect('/account')
  }

  return <LoginForm />
}

export default function LoginPage() {
  return (
    <main className="mx-auto w-full max-w-md px-4 py-16">
      <Suspense
        fallback={
          <div className="text-center text-sm text-[var(--ink-muted)]">Loading...</div>
        }
      >
        <LoginGate />
      </Suspense>
    </main>
  )
}
