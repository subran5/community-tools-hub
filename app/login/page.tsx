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
    <div className="flex min-h-screen w-full flex-col pt-16">
      <div aria-hidden="true" className="ambient-bg pointer-events-none fixed inset-0 -z-10" />
      <main className="mx-auto w-full max-w-md px-6 py-16">
        <Suspense
          fallback={
            <div style={{ color: 'var(--text-secondary)' }} className="text-sm">
              Loading...
            </div>
          }
        >
          <LoginGate />
        </Suspense>
      </main>
    </div>
  )
}
