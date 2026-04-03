'use client'

import { useState, useEffect, useRef, useCallback } from 'react'
import { useRouter } from 'next/navigation'
import { Search, Users, ShoppingBag, Wrench, X, ArrowRight } from 'lucide-react'
import { buscarClientes } from '@/lib/services/clientes'
import { buscarVendas } from '@/lib/services/vendas'
import { buscarOS } from '@/lib/services/os'
import { formatarMoeda } from '@/lib/utils'
import type { Cliente, Venda, OrdemServico } from '@/types'

interface ResultadoCliente { tipo: 'cliente'; item: Cliente }
interface ResultadoVenda   { tipo: 'venda';   item: Venda }
interface ResultadoOS      { tipo: 'os';       item: OrdemServico }
type Resultado = ResultadoCliente | ResultadoVenda | ResultadoOS

function normalize(s: string) {
  return s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
}

function match(texto: string, query: string): boolean {
  return normalize(texto).includes(normalize(query))
}

export function BuscaGlobal() {
  const router = useRouter()
  const [aberto, setAberto] = useState(false)
  const [query, setQuery] = useState('')
  const [resultados, setResultados] = useState<Resultado[]>([])
  const [carregando, setCarregando] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)

  // Dados cacheados
  const clientes = useRef<Cliente[]>([])
  const vendas = useRef<Venda[]>([])
  const ordens = useRef<OrdemServico[]>([])
  const dadosCarregados = useRef(false)

  async function carregarDados() {
    if (dadosCarregados.current) return
    setCarregando(true)
    try {
      const [c, v, o] = await Promise.all([
        buscarClientes(),
        buscarVendas(100),
        buscarOS(100),
      ])
      clientes.current = c
      vendas.current = v
      ordens.current = o
      dadosCarregados.current = true
    } finally {
      setCarregando(false)
    }
  }

  // Abre com ⌘K / Ctrl+K
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault()
        setAberto(prev => !prev)
      }
      if (e.key === 'Escape') setAberto(false)
    }
    window.addEventListener('keydown', onKeyDown)
    // Abre por evento customizado (botão da sidebar)
    function onOpen() { setAberto(true) }
    window.addEventListener('busca-global-open', onOpen)
    return () => {
      window.removeEventListener('keydown', onKeyDown)
      window.removeEventListener('busca-global-open', onOpen)
    }
  }, [])

  // Foca input ao abrir
  useEffect(() => {
    if (aberto) {
      carregarDados()
      setTimeout(() => inputRef.current?.focus(), 50)
    } else {
      setQuery('')
      setResultados([])
    }
  }, [aberto])

  // Filtra resultados ao digitar
  useEffect(() => {
    if (!query.trim()) { setResultados([]); return }
    const q = query.trim()
    const res: Resultado[] = []

    for (const c of clientes.current) {
      if (res.filter(r => r.tipo === 'cliente').length >= 4) break
      if (match(c.nome, q) || (c.telefone && match(c.telefone, q))) {
        res.push({ tipo: 'cliente', item: c })
      }
    }
    for (const v of vendas.current) {
      if (v.status !== 'ativa') continue
      if (res.filter(r => r.tipo === 'venda').length >= 4) break
      if (
        (v.clienteNome && match(v.clienteNome, q)) ||
        (v.descricao && match(v.descricao, q))
      ) {
        res.push({ tipo: 'venda', item: v })
      }
    }
    for (const o of ordens.current) {
      if (o.status === 'cancelada') continue
      if (res.filter(r => r.tipo === 'os').length >= 4) break
      if (match(o.clienteNome, q) || match(o.descricao, q)) {
        res.push({ tipo: 'os', item: o })
      }
    }
    setResultados(res)
  }, [query])

  function navegar(href: string) {
    setAberto(false)
    router.push(href)
  }

  if (!aberto) return null

  const clientesRes = resultados.filter((r): r is ResultadoCliente => r.tipo === 'cliente')
  const vendasRes   = resultados.filter((r): r is ResultadoVenda   => r.tipo === 'venda')
  const osRes       = resultados.filter((r): r is ResultadoOS      => r.tipo === 'os')

  return (
    <div
      className="fixed inset-0 z-[100] flex items-start justify-center pt-[10vh] px-4"
      style={{ background: 'rgba(0,0,0,0.4)', backdropFilter: 'blur(2px)' }}
      onClick={() => setAberto(false)}
    >
      <div
        className="w-full max-w-xl bg-white rounded-2xl shadow-2xl overflow-hidden"
        onClick={e => e.stopPropagation()}
      >
        {/* Input */}
        <div className="flex items-center gap-3 px-4 py-3 border-b">
          <Search className="w-5 h-5 text-gray-400 shrink-0" />
          <input
            ref={inputRef}
            value={query}
            onChange={e => setQuery(e.target.value)}
            placeholder="Buscar clientes, vendas, consertos..."
            className="flex-1 bg-transparent text-sm text-gray-900 placeholder-gray-400 outline-none"
          />
          {query && (
            <button onClick={() => setQuery('')} className="text-gray-400 hover:text-gray-600">
              <X className="w-4 h-4" />
            </button>
          )}
          <kbd className="hidden sm:inline-flex items-center gap-1 rounded border border-gray-200 bg-gray-50 px-1.5 py-0.5 text-[10px] text-gray-400 font-mono shrink-0">
            ESC
          </kbd>
        </div>

        {/* Resultados */}
        <div className="max-h-[420px] overflow-y-auto">
          {carregando && !dadosCarregados.current && (
            <div className="py-8 text-center text-sm text-gray-400">Carregando...</div>
          )}

          {!carregando && query && resultados.length === 0 && (
            <div className="py-8 text-center text-sm text-gray-400">Nenhum resultado para "{query}"</div>
          )}

          {!query && !carregando && (
            <div className="py-8 text-center text-sm text-gray-400">
              Digite para buscar clientes, vendas ou consertos
            </div>
          )}

          {clientesRes.length > 0 && (
            <div>
              <p className="px-4 pt-3 pb-1 text-[10px] font-semibold uppercase tracking-widest text-gray-400 flex items-center gap-1.5">
                <Users className="w-3 h-3" /> Clientes
              </p>
              {clientesRes.map(({ item: c }) => (
                <button
                  key={c.id}
                  onClick={() => navegar(`/clientes/${c.id}`)}
                  className="w-full flex items-center justify-between px-4 py-2.5 hover:bg-gray-50 text-left group"
                >
                  <div>
                    <p className="text-sm font-medium text-gray-900">{c.nome}</p>
                    <p className="text-xs text-gray-400">{c.telefone || 'Sem telefone'}{c.saldo > 0 ? ` · Fiado: ${formatarMoeda(c.saldo)}` : ''}</p>
                  </div>
                  <ArrowRight className="w-4 h-4 text-gray-300 group-hover:text-gray-500" />
                </button>
              ))}
            </div>
          )}

          {vendasRes.length > 0 && (
            <div>
              <p className="px-4 pt-3 pb-1 text-[10px] font-semibold uppercase tracking-widest text-gray-400 flex items-center gap-1.5">
                <ShoppingBag className="w-3 h-3" /> Vendas
              </p>
              {vendasRes.map(({ item: v }) => (
                <button
                  key={v.id}
                  onClick={() => navegar(`/vendas/${v.id}`)}
                  className="w-full flex items-center justify-between px-4 py-2.5 hover:bg-gray-50 text-left group"
                >
                  <div>
                    <p className="text-sm font-medium text-gray-900">{v.clienteNome ?? 'Balcão'}</p>
                    <p className="text-xs text-gray-400 truncate max-w-xs">{v.descricao || '—'} · {formatarMoeda(v.total)}</p>
                  </div>
                  <ArrowRight className="w-4 h-4 text-gray-300 group-hover:text-gray-500" />
                </button>
              ))}
            </div>
          )}

          {osRes.length > 0 && (
            <div>
              <p className="px-4 pt-3 pb-1 text-[10px] font-semibold uppercase tracking-widest text-gray-400 flex items-center gap-1.5">
                <Wrench className="w-3 h-3" /> Consertos
              </p>
              {osRes.map(({ item: o }) => (
                <button
                  key={o.id}
                  onClick={() => navegar(`/consertos/${o.id}`)}
                  className="w-full flex items-center justify-between px-4 py-2.5 hover:bg-gray-50 text-left group"
                >
                  <div>
                    <p className="text-sm font-medium text-gray-900">{o.clienteNome}</p>
                    <p className="text-xs text-gray-400 truncate max-w-xs">{o.descricao} · {formatarMoeda(o.valorTotal)}</p>
                  </div>
                  <ArrowRight className="w-4 h-4 text-gray-300 group-hover:text-gray-500" />
                </button>
              ))}
            </div>
          )}

          {resultados.length > 0 && <div className="h-2" />}
        </div>

        {/* Footer */}
        <div className="border-t px-4 py-2 flex items-center justify-between text-[10px] text-gray-300">
          <span>⌘K para abrir/fechar · ESC para fechar</span>
          <span>{resultados.length > 0 ? `${resultados.length} resultado${resultados.length !== 1 ? 's' : ''}` : ''}</span>
        </div>
      </div>
    </div>
  )
}
