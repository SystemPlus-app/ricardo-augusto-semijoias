'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { cn } from '@/lib/utils'
import { useAuth } from '@/lib/auth-context'
import {
  LayoutDashboard,
  Users,
  ShoppingBag,
  Wallet,
  Wrench,
  TrendingUp,
  FileText,
  Receipt,
  UserCheck,
  Package,
  Target,
  Settings,
  LogOut,
  Search,
  Truck,
} from 'lucide-react'

const navItems = [
  { href: '/', label: 'Painel', icon: LayoutDashboard },
  { href: '/clientes', label: 'Clientes', icon: Users },
  { href: '/vendas', label: 'Vendas', icon: ShoppingBag },
  { href: '/caixa', label: 'Caixa', icon: Wallet },
  { href: '/consertos', label: 'Consertos', icon: Wrench },
  { href: '/estoque', label: 'Estoque', icon: Package },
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

export function Sidebar() {
  const pathname = usePathname()
  const { profile, logout } = useAuth()

  return (
    <aside className="hidden w-68 shrink-0 border-r border-sidebar-border bg-sidebar text-sidebar-foreground lg:flex lg:h-full lg:flex-col">

      {/* ── Brand ── */}
      <div className="border-b border-sidebar-border">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/logo.jpg"
          alt="Ricardo Augusto Semijóias"
          className="w-full block object-cover"
        />
      </div>

      {/* ── Busca ── */}
      <div className="px-3 pt-3 pb-2">
        <button
          onClick={() => window.dispatchEvent(new Event('busca-global-open'))}
          className="w-full flex items-center gap-2.5 rounded-xl border border-white/10 bg-white/[0.06] px-3 py-2 text-sm text-white/50 hover:bg-white/[0.10] hover:text-white/70 transition-colors"
        >
          <Search style={{ width: '0.9rem', height: '0.9rem' }} />
          <span className="flex-1 text-left text-xs">Buscar...</span>
          <kbd className="inline-flex items-center rounded border border-white/10 bg-white/[0.06] px-1.5 py-0.5 text-[9px] font-mono text-white/30">⌘K</kbd>
        </button>
      </div>

      {/* ── Navegação ── */}
      <nav className="flex-1 px-3 py-3 space-y-0.5">
        <p className="mb-3 px-3 text-[0.62rem] font-semibold uppercase tracking-[0.28em] text-white/36">
          Menu
        </p>
        {navItems.map(({ href, label, icon: Icon }) => {
          const active = pathname === href || (href !== '/' && pathname.startsWith(href))
          return (
            <Link
              key={href}
              href={href}
              className={cn(
                'flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-all duration-150',
                active
                  ? 'bg-[oklch(0.72_0.11_38_/_0.18)] text-[oklch(0.88_0.10_38)] shadow-[inset_0_0_0_1px_oklch(0.72_0.11_38_/_0.25)]'
                  : 'text-white/68 hover:bg-white/[0.07] hover:text-white/90'
              )}
            >
              <Icon
                className={cn(
                  'h-4.5 w-4.5 shrink-0',
                  active ? 'text-[oklch(0.78_0.11_38)]' : 'text-white/45'
                )}
                style={{ width: '1.1rem', height: '1.1rem' }}
              />
              {label}
            </Link>
          )
        })}
      </nav>

      {/* ── Rodapé / Usuário ── */}
      <div className="border-t border-sidebar-border px-4 py-4 space-y-3">
        {profile && (
          <div className="flex items-center gap-2.5">
            <div className="w-7 h-7 rounded-full bg-[oklch(0.62_0.13_38_/_0.5)] flex items-center justify-center text-xs font-bold text-white shrink-0">
              {profile.nome.charAt(0).toUpperCase()}
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-xs font-semibold text-white/80 truncate">{profile.nome}</p>
              <p className="text-[0.6rem] text-white/36 uppercase tracking-wider">
                {ROLE_LABEL[profile.role] ?? profile.role}
              </p>
            </div>
            <button
              onClick={() => logout()}
              title="Sair"
              className="p-1.5 rounded-lg text-white/36 hover:text-white/70 hover:bg-white/[0.07] transition"
            >
              <LogOut style={{ width: '0.9rem', height: '0.9rem' }} />
            </button>
          </div>
        )}
        <p className="text-[0.6rem] uppercase tracking-[0.22em] text-white/20">
          Sistema v2.0
        </p>
      </div>
    </aside>
  )
}
