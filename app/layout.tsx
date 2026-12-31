import type { Metadata } from 'next'
import { Suspense } from 'react'
import './globals.css'
import Navbar from '@/components/Navbar'

export const metadata: Metadata = {
  title: 'Community Tool Hub',
  description: 'Community-created tools and chained workflows',
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html lang="en">
      <body className="min-h-screen antialiased">
        <Suspense fallback={<div className="fixed inset-x-0 top-0 h-14 border-b border-[var(--border-subtle)] bg-[var(--bg-nav)]" />}>
          <Navbar />
        </Suspense>
        {children}
      </body>
    </html>
  )
}