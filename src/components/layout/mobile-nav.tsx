'use client'

import { useState } from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { cn } from '@/lib/utils'
import { useAuth } from '@/lib/auth-context'
import {
  LayoutDashboard,
  Users,
  ShoppingBag,
  Wrench,
  Receipt,
  Truck,
  UserCheck,
  Target,
  TrendingUp,
  FileText,
  Settings,
  LogOut,
  X,
  Menu,
  Search,
} from 'lucide-react'

const bottomItems = [
  { href: '/', label: 'Painel', icon: LayoutDashboard },
  { href: '/vendas', label: 'Vendas', icon: ShoppingBag },
  { href: '/clientes', label: 'Clientes', icon: Users },
  { href: '/consertos', label: 'Consertos', icon: Wrench },
]

const allNavItems = [
  { href: '/', label: 'Painel', icon: LayoutDashboard },
  { href: '/clientes', label: 'Clientes', icon: Users },
  { href: '/vendas', label: 'Vendas', icon: ShoppingBag },
  { href: '/consertos', label: 'Consertos', icon: Wrench },
  { href: '/despesas', label: 'Despesas', icon: Receipt },
  { href: '/fornecedores', label: 'Fornecedores', icon: Truck },
  { href: '/vendedoras', label: 'Vendedoras', icon: UserCheck },
  { href: '/metas', label: 'Metas', icon: Target },
  { href: '/comissoes', label: 'Comissões', icon: TrendingUp },
  { href: '/relatorios', label: 'Relatórios', icon: FileText },
  { href: '/configuracoes', label: 'Configurações', icon: Settings },
]

const ROLE_LABEL: Record<string, string> = {
  admin: 'Admin',
  gerente: 'Gerente',
  vendedora: 'Vendedora',
}

export function MobileNav() {
  const [open, setOpen] = useState(false)
  const pathname = usePathname()
  const { profile, logout } = useAuth()

  return (
    <>
      {/* ── Bottom Tab Bar ── */}
      <nav
        className="lg:hidden fixed bottom-0 inset-x-0 z-40 bg-sidebar border-t border-sidebar-border flex items-stretch no-print"
        style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}
      >
        {bottomItems.map(({ href, label, icon: Icon }) => {
          const active = pathname === href || (href !== '/' && pathname.startsWith(href))
          return (
            <Link
              key={href}
              href={href}
              className={cn(
                'flex-1 flex flex-col items-center justify-center pt-2.5 pb-2 gap-1',
                'text-[0.58rem] font-semibold uppercase tracking-wide transition-colors',
                active ? 'text-[oklch(0.88_0.10_38)]' : 'text-white/45 active:text-white/70'
              )}
            >
              <Icon
                style={{ width: '1.3rem', height: '1.3rem' }}
                className={active ? 'text-[oklch(0.78_0.11_38)]' : ''}
              />
              {label}
            </Link>
          )
        })}

        {/* Menu button */}
        <button
          onClick={() => setOpen(true)}
          className="flex-1 flex flex-col items-center justify-center pt-2.5 pb-2 gap-1 text-[0.58rem] font-semibold uppercase tracking-wide text-white/45 active:text-white/70 transition-colors"
        >
          <Menu style={{ width: '1.3rem', height: '1.3rem' }} />
          Menu
        </button>
      </nav>

      {/* ── Backdrop ── */}
      <div
        className={cn(
          'lg:hidden fixed inset-0 z-50 bg-black/60 backdrop-blur-sm transition-opacity duration-300 no-print',
          open ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
        )}
        onClick={() => setOpen(false)}
      />

      {/* ── Slide-in Drawer ── */}
      <aside
        className={cn(
          'lg:hidden fixed inset-y-0 left-0 z-50 w-[18rem] bg-sidebar text-sidebar-foreground flex flex-col',
          'transition-transform duration-300 ease-in-out no-print',
          open ? 'translate-x-0' : '-translate-x-full'
        )}
        style={{
          paddingTop: 'env(safe-area-inset-top)',
          paddingBottom: 'env(safe-area-inset-bottom)',
        }}
      >
        {/* Header */}
        <div className="flex items-center border-b border-sidebar-border">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/logo.jpg"
            alt="Ricardo Augusto Semijóias"
            className="flex-1 block object-cover max-h-20"
          />
          <button
            onClick={() => setOpen(false)}
            className="mx-3 p-2 rounded-xl text-white/50 hover:text-white hover:bg-white/[0.07] transition shrink-0"
          >
            <X style={{ width: '1.2rem', height: '1.2rem' }} />
          </button>
        </div>

        {/* Search */}
        <div className="px-3 pt-3 pb-2">
          <button
            onClick={() => {
              setOpen(false)
              window.dispatchEvent(new Event('busca-global-open'))
            }}
            className="w-full flex items-center gap-2.5 rounded-xl border border-white/10 bg-white/[0.06] px-3 py-2.5 text-sm text-white/50 hover:bg-white/[0.10] hover:text-white/70 transition-colors"
          >
            <Search style={{ width: '0.9rem', height: '0.9rem' }} />
            <span className="flex-1 text-left text-xs">Buscar...</span>
          </button>
        </div>

        {/* Nav */}
        <nav className="flex-1 px-3 py-2 space-y-0.5 overflow-y-auto">
          <p className="mb-2 px-3 text-[0.62rem] font-semibold uppercase tracking-[0.28em] text-white/36">
            Menu
          </p>
          {allNavItems.map(({ href, label, icon: Icon }) => {
            const active = pathname === href || (href !== '/' && pathname.startsWith(href))
            return (
              <Link
                key={href}
                href={href}
                onClick={() => setOpen(false)}
                className={cn(
                  'flex items-center gap-3 rounded-xl px-3.5 py-3 text-sm font-medium transition-all duration-150',
                  active
                    ? 'bg-[oklch(0.72_0.11_38_/_0.18)] text-[oklch(0.88_0.10_38)] shadow-[inset_0_0_0_1px_oklch(0.72_0.11_38_/_0.25)]'
                    : 'text-white/68 hover:bg-white/[0.07] hover:text-white/90'
                )}
              >
                <Icon
                  className={cn('shrink-0', active ? 'text-[oklch(0.78_0.11_38)]' : 'text-white/45')}
                  style={{ width: '1.1rem', height: '1.1rem' }}
                />
                {label}
              </Link>
            )
          })}
        </nav>

        {/* Footer */}
        <div className="border-t border-sidebar-border px-4 py-4">
          {profile && (
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-full bg-[oklch(0.62_0.13_38_/_0.5)] flex items-center justify-center text-sm font-bold text-white shrink-0">
                {profile.nome.charAt(0).toUpperCase()}
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-semibold text-white/80 truncate">{profile.nome}</p>
                <p className="text-[0.6rem] text-white/36 uppercase tracking-wider">
                  {ROLE_LABEL[profile.role] ?? profile.role}
                </p>
              </div>
              <button
                onClick={() => { setOpen(false); logout() }}
                title="Sair"
                className="p-2 rounded-lg text-white/36 hover:text-white/70 hover:bg-white/[0.07] transition"
              >
                <LogOut style={{ width: '1rem', height: '1rem' }} />
              </button>
            </div>
          )}
        </div>
      </aside>
    </>
  )
}
