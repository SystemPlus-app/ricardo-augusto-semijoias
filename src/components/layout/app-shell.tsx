'use client'

import { useEffect } from 'react'
import { usePathname, useRouter } from 'next/navigation'
import { Loader2 } from 'lucide-react'
import { useAuth } from '@/lib/auth-context'
import { Sidebar } from './sidebar'
import { MobileNav } from './mobile-nav'
import { BuscaGlobal } from '@/components/BuscaGlobal'

export function AppShell({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth()
  const router = useRouter()
  const pathname = usePathname()

  const isLoginPage = pathname === '/login'

  useEffect(() => {
    if (!loading && !user && !isLoginPage) {
      router.replace('/login')
    }
    if (!loading && user && isLoginPage) {
      router.replace('/')
    }
  }, [loading, user, isLoginPage, router])

  // Login page: render full-screen without sidebar
  if (isLoginPage) {
    return <>{children}</>
  }

  // Checking auth
  if (loading) {
    return (
      <div className="flex h-full items-center justify-center bg-white">
        <Loader2 className="w-8 h-8 animate-spin text-gray-300" />
      </div>
    )
  }

  // Not authenticated (redirect pending)
  if (!user) return null

  // Authenticated: full layout
  return (
    <div className="flex h-full">
      <BuscaGlobal />
      <Sidebar />
      <MobileNav />
      <main className="relative flex-1 overflow-auto">
        <div className="pointer-events-none absolute inset-x-0 top-0 h-48 bg-[linear-gradient(180deg,oklch(0.55_0.13_32_/_0.07),transparent)]" />
        <div className="relative p-6 pb-28 lg:p-8 lg:pb-8">
          {children}
        </div>
      </main>
    </div>
  )
}
