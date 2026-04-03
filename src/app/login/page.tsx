'use client'

import { useState } from 'react'
import { Loader2, Eye, EyeOff, AlertCircle } from 'lucide-react'
import { useAuth } from '@/lib/auth-context'

export default function LoginPage() {
  const { login } = useAuth()

  const [email, setEmail] = useState('')
  const [senha, setSenha] = useState('')
  const [mostrarSenha, setMostrarSenha] = useState(false)
  const [erro, setErro] = useState('')
  const [entrando, setEntrando] = useState(false)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!email.trim() || !senha) return
    setErro('')
    setEntrando(true)
    try {
      await login(email.trim(), senha)
      // AppShell will redirect to / on auth state change
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code
      if (code === 'auth/invalid-credential' || code === 'auth/wrong-password' || code === 'auth/user-not-found') {
        setErro('E-mail ou senha incorretos')
      } else if (code === 'auth/too-many-requests') {
        setErro('Muitas tentativas. Aguarde alguns minutos e tente novamente.')
      } else {
        setErro('Erro ao entrar. Verifique sua conexão e tente novamente.')
      }
    } finally {
      setEntrando(false)
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-[oklch(0.18_0.04_32)] px-4">
      <div className="w-full max-w-sm space-y-8">
        {/* Logo / brand */}
        <div className="text-center space-y-2">
          <img
            src="/logo.jpg"
            alt="Ricardo Augusto Semijóias"
            className="w-48 mx-auto rounded-xl shadow-lg"
          />
          <p className="text-[oklch(0.75_0.09_38)] text-sm tracking-wide">
            Sistema de Gestão
          </p>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <label className="block text-sm font-medium text-white/70" htmlFor="email">
              E-mail
            </label>
            <input
              id="email"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full rounded-xl border border-white/12 bg-white/8 px-4 py-2.5 text-sm text-white placeholder:text-white/30 focus:outline-none focus:ring-2 focus:ring-[oklch(0.72_0.11_38_/_0.6)] transition"
              placeholder="seu@email.com"
            />
          </div>

          <div className="space-y-1.5">
            <label className="block text-sm font-medium text-white/70" htmlFor="senha">
              Senha
            </label>
            <div className="relative">
              <input
                id="senha"
                type={mostrarSenha ? 'text' : 'password'}
                autoComplete="current-password"
                required
                value={senha}
                onChange={(e) => setSenha(e.target.value)}
                className="w-full rounded-xl border border-white/12 bg-white/8 px-4 py-2.5 pr-11 text-sm text-white placeholder:text-white/30 focus:outline-none focus:ring-2 focus:ring-[oklch(0.72_0.11_38_/_0.6)] transition"
                placeholder="••••••••"
              />
              <button
                type="button"
                onClick={() => setMostrarSenha((v) => !v)}
                className="absolute inset-y-0 right-3 flex items-center text-white/40 hover:text-white/70 transition"
                tabIndex={-1}
              >
                {mostrarSenha ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          {erro && (
            <div className="flex items-center gap-2 rounded-lg bg-red-500/10 border border-red-500/20 px-3 py-2.5">
              <AlertCircle className="w-4 h-4 text-red-400 shrink-0" />
              <p className="text-sm text-red-300">{erro}</p>
            </div>
          )}

          <button
            type="submit"
            disabled={entrando || !email || !senha}
            className="w-full rounded-xl bg-[oklch(0.62_0.13_38)] py-2.5 text-sm font-semibold text-white shadow transition hover:bg-[oklch(0.67_0.13_38)] disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2 mt-2"
          >
            {entrando && <Loader2 className="w-4 h-4 animate-spin" />}
            {entrando ? 'Entrando...' : 'Entrar'}
          </button>
        </form>

        <p className="text-center text-xs text-white/20">
          Ricardo Augusto Semijóias © {new Date().getFullYear()}
        </p>
      </div>
    </div>
  )
}
