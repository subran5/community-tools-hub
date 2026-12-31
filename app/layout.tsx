import type { Metadata } from 'next'
import { Suspense } from 'react'
import { Plus_Jakarta_Sans, Newsreader, JetBrains_Mono } from 'next/font/google'
import './globals.css'
import Navbar from '@/components/Navbar'

const sans = Plus_Jakarta_Sans({
  subsets: ['latin'],
  variable: '--font-sans',
  display: 'swap',
})

const serif = Newsreader({
  subsets: ['latin'],
  variable: '--font-serif',
  display: 'swap',
})

const mono = JetBrains_Mono({
  subsets: ['latin'],
  variable: '--font-mono',
  display: 'swap',
})

export const metadata: Metadata = {
  title: 'ToolHub — Simple tools & Shortcuts for everyone',
  description:
    'Easy-to-use tools you can run right on your device, or stack together into simple Shortcuts.',
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html lang="en" className={`${sans.variable} ${serif.variable} ${mono.variable}`}>
      <body className="min-h-screen font-sans antialiased">
        <Suspense
          fallback={
            <div className="sticky top-0 z-40 h-16 border-b border-[var(--border)] bg-[var(--surface)]" />
          }
        >
          <Navbar />
        </Suspense>
        {children}
      </body>
    </html>
  )
}
