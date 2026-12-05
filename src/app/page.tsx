'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { buttonVariants } from '@/components/ui/button'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { buscarVendasHoje, buscarVendas } from '@/lib/services/vendas'
import { buscarClientes } from '@/lib/services/clientes'
import { escutarCaixaHoje } from '@/lib/services/caixa'
import { buscarOSPrazoProximo } from '@/lib/services/os'
import { buscarParcelasPendentes } from '@/lib/services/parcelas'
import { formatarMoeda, formatarDataHora, labelFormaPagamento, diasParaAniversario } from '@/lib/utils'
import type { Venda, Cliente, CaixaDiario, OrdemServico, ParcelaFiado } from '@/types'
import { ShoppingBag, TrendingUp, Users, Store, Plus, Banknote, CreditCard, QrCode, BookOpen, PartyPopper, CalendarClock, Crown, AlertTriangle, Wrench } from 'lucide-react'

interface BreakdownPagamento {
  dinheiro: number
  getnetRecebido: number  // novo tipo getnet_recebido + legado getnet com valorLiquido
  redeRecebido: number
  pixnetRecebido: number
  cieloRecebido: number
  pix: number
  marcado: number
}

interface Aniversariante {
  id: string
  nome: string
  telefone: string
  diasRestantes: number
  vip?: boolean
}

function SkeletonCard() {
  return (
    <Card className="border-border bg-white">
      <CardHeader className="pb-2">
        <div className="h-4 w-32 animate-pulse rounded-full bg-muted" />
      </CardHeader>
      <CardContent>
        <div className="h-8 w-24 animate-pulse rounded-full bg-muted" />
      </CardContent>
    </Card>
  )
}

function StatusBadge({ status }: { status: string }) {
  if (status === 'ativa') {
    return <Badge className="border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-50">Ativa</Badge>
  }
  return <Badge variant="destructive">Cancelada</Badge>
}

function StatusCaixaBadge({ caixa }: { caixa: CaixaDiario | null | undefined }) {
  if (caixa === undefined) {
    return <span className="text-2xl font-bold">--</span>
  }
  if (caixa === null) {
    return (
      <span className="inline-block rounded-md border border-white/30 bg-white/20 px-2.5 py-1 text-[0.7rem] font-semibold text-white">
        Não aberto
      </span>
    )
  }
  if (caixa.status === 'aberto') {
    return (
      <span className="inline-block rounded-md border border-white/30 bg-white/20 px-2.5 py-1 text-[0.7rem] font-semibold text-white">
        Aberto
      </span>
    )
  }
  return (
    <span className="inline-block rounded-md border border-white/30 bg-white/20 px-2.5 py-1 text-[0.7rem] font-semibold text-white">
      Fechado
    </span>
  )
}

function calcularAniversariantes(clientes: Cliente[]): Aniversariante[] {
  return clientes
    .filter((c) => c.ativo && c.aniversario)
    .map((c) => ({ id: c.id, nome: c.nome, telefone: c.telefone, diasRestantes: diasParaAniversario(c.aniversario!), vip: c.vip }))
    .filter((a) => a.diasRestantes <= 10)
    .sort((a, b) => a.diasRestantes - b.diasRestantes)
}

export default function PainelPage() {
  const [carregando, setCarregando] = useState(true)
  const [vendasHoje, setVendasHoje] = useState<Venda[]>([])
  const [vendasRecentes, setVendasRecentes] = useState<Venda[]>([])
  const [clientes, setClientes] = useState<Cliente[]>([])
  const [caixa, setCaixa] = useState<CaixaDiario | null | undefined>(undefined)
  const [osPrazoProximo, setOsPrazoProximo] = useState<OrdemServico[]>([])
  const [parcelasVencidas, setParcelasVencidas] = useState<ParcelaFiado[]>([])
  const [parcelasHoje, setParcelasHoje] = useState<ParcelaFiado[]>([])

  useEffect(() => {
    async function carregarDados() {
      try {
        const [vendasDeHoje, ultimasVendas, todosClientes, osPrazo] = await Promise.all([
          buscarVendasHoje(),
          buscarVendas(10),
          buscarClientes(),
          buscarOSPrazoProximo(5),
        ])

        setVendasHoje(vendasDeHoje)
        setVendasRecentes(ultimasVendas)
        setClientes(todosClientes)
        setOsPrazoProximo(osPrazo)

        // Parcelas buscadas separadamente para não bloquear o resto
        buscarParcelasPendentes().then(pendentes => {
          const hoje = new Date().toISOString().slice(0, 10)
          setParcelasVencidas(pendentes.filter(p => p.dataVencimento < hoje))
          setParcelasHoje(pendentes.filter(p => p.dataVencimento === hoje))
        }).catch(() => {})
      } catch (erro) {
        console.error('Erro ao carregar dados do painel:', erro)
      } finally {
        setCarregando(false)
      }
    }

    carregarDados()

    const unsubscribe = escutarCaixaHoje((caixaAtual) => {
      setCaixa(caixaAtual)
    })

    return () => unsubscribe()
  }, [])

  // Métricas derivadas
  const vendasAtivasHoje = vendasHoje.filter((v) => v.status === 'ativa')
  const faturamentoHoje = vendasAtivasHoje.reduce((sum, v) => sum + v.total, 0)

  const clientesDevedores = clientes.filter((c) => c.ativo && c.saldo > 0)
  const totalFiado = clientesDevedores.reduce((sum, c) => sum + c.saldo, 0)
const breakdown: BreakdownPagamento = { dinheiro: 0, getnetRecebido: 0, redeRecebido: 0, pixnetRecebido: 0, cieloRecebido: 0, pix: 0, marcado: 0 }
  for (const venda of vendasAtivasHoje) {
    for (const fp of venda.formasPagamento) {
      if (fp.tipo === 'dinheiro') breakdown.dinheiro += fp.valor
      else if (fp.tipo === 'getnet_recebido') breakdown.getnetRecebido += fp.valor
      else if (fp.tipo === 'rede_recebido') breakdown.redeRecebido += fp.valor
      else if (fp.tipo === 'pixnet_recebido') breakdown.pixnetRecebido += fp.valor
        else if (fp.tipo === 'cielo_recebido') breakdown.cieloRecebido += fp.valor
      else if (fp.tipo === 'pix') breakdown.pix += fp.valor
      else if (fp.tipo === 'marcado') breakdown.marcado += fp.valor
      // legado: getnet/rede/pixnet com valorLiquido ainda contam como "recebido"
      else if (fp.tipo === 'getnet' && fp.valorLiquido) breakdown.getnetRecebido += fp.valorLiquido
      else if (fp.tipo === 'rede' && fp.valorLiquido) breakdown.redeRecebido += fp.valorLiquido
      else if (fp.tipo === 'pixnet' && fp.valorLiquido) breakdown.pixnetRecebido += fp.valorLiquido
      else if (fp.tipo === 'cielo' && fp.valorLiquido) breakdown.cieloRecebido += fp.valorLiquido
    }
  }

  const aniversariantes = carregando ? [] : calcularAniversariantes(clientes)

  const dataAtual = new Date().toLocaleDateString('pt-BR', {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  })

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="app-shell flex flex-col justify-between gap-5 px-6 py-6 sm:flex-row sm:items-center sm:px-8">
        <div className="space-y-2">
          <Badge className="w-fit border-primary/15 bg-primary/10 text-primary">Visão geral da loja</Badge>
          <div>
            <h1 className="text-4xl font-semibold leading-none text-foreground sm:text-5xl">Painel</h1>
            <p className="mt-2 text-sm capitalize text-muted-foreground">{dataAtual}</p>
          </div>
        </div>
        <Link
          href="/vendas/nova"
          className={buttonVariants({ variant: 'default', size: 'lg' }) + ' gap-2 self-start sm:self-auto'}
        >
          <Plus className="w-4 h-4" />
          Nova Venda
        </Link>
      </div>

      {/* 4 Cards superiores coloridos */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {carregando ? (
          <>
            <SkeletonCard />
            <SkeletonCard />
            <SkeletonCard />
            <SkeletonCard />
          </>
        ) : (
          <>
            {/* Vendas Hoje — cobre escuro */}
            <Card className="text-white border-0 shadow-lg" style={{ background: 'linear-gradient(135deg, #7c2d18 0%, #9a3a22 100%)' }}>
              <CardHeader className="pb-2 flex flex-row items-center justify-between space-y-0">
                <CardTitle className="text-sm font-semibold text-white/90">Vendas Hoje</CardTitle>
                <ShoppingBag className="w-5 h-5 text-white/70" />
              </CardHeader>
              <CardContent>
                <p className="text-3xl font-bold">{vendasAtivasHoje.length}</p>
                <p className="mt-1 text-xs font-medium text-white/80">vendas realizadas</p>
              </CardContent>
            </Card>

            {/* Faturamento Hoje — rose-copper principal */}
            <Card className="text-white border-0 shadow-lg" style={{ background: 'linear-gradient(135deg, #a84530 0%, #c45a3a 100%)' }}>
              <CardHeader className="pb-2 flex flex-row items-center justify-between space-y-0">
                <CardTitle className="text-sm font-semibold text-white/90">Faturamento Hoje</CardTitle>
                <TrendingUp className="w-5 h-5 text-white/70" />
              </CardHeader>
              <CardContent>
                <p className="text-2xl font-bold">{formatarMoeda(faturamentoHoje)}</p>
                <p className="mt-1 text-xs font-medium text-white/80">em vendas ativas</p>
              </CardContent>
            </Card>

            {/* Total em Fiado — terracota médio */}
            <Card className="text-white border-0 shadow-lg" style={{ background: 'linear-gradient(135deg, #c25a3c 0%, #d97050 100%)' }}>
              <CardHeader className="pb-2 flex flex-row items-center justify-between space-y-0">
                <CardTitle className="text-sm font-semibold text-white/90">Total Marcado</CardTitle>
                <Users className="w-5 h-5 text-white/70" />
              </CardHeader>
              <CardContent>
                <p className="text-2xl font-bold">{formatarMoeda(totalFiado)}</p>
                <p className="mt-1 text-xs font-medium text-white/80">{clientesDevedores.length} clientes com saldo</p>
              </CardContent>
            </Card>

            {/* Status do Caixa — rose-gold claro */}
            <Card className="text-white border-0 shadow-lg" style={{ background: 'linear-gradient(135deg, #c47858 0%, #dda070 100%)' }}>
              <CardHeader className="pb-2 flex flex-row items-center justify-between space-y-0">
                <CardTitle className="text-sm font-semibold text-white/90">Status do Caixa</CardTitle>
                <Store className="w-5 h-5 text-white/70" />
              </CardHeader>
              <CardContent>
                <StatusCaixaBadge caixa={caixa} />
                <p className="mt-2 text-xs text-white/70">
                  <Link href="/vendas/nova" className="underline underline-offset-2 hover:text-white">
                    Registrar venda →
                  </Link>
                </p>
              </CardContent>
            </Card>
          </>
        )}
      </div>

      {/* Alertas compactos — 3 tiles lado a lado */}
      {!carregando && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">

          {/* Tile 1 — Consertos com prazo */}
          <Card className={`app-shell border-l-4 ${osPrazoProximo.length > 0 ? 'border-l-orange-400' : 'border-l-gray-200'}`}>
            <CardContent className="pt-4 pb-3">
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-2">
                  <Wrench className="w-4 h-4 text-orange-500" />
                  <span className="text-sm font-semibold">Consertos</span>
                </div>
                {osPrazoProximo.length > 0 && (
                  <span className="inline-flex items-center justify-center w-5 h-5 rounded-full bg-orange-500 text-white text-[10px] font-bold">
                    {osPrazoProximo.length}
                  </span>
                )}
              </div>
              {osPrazoProximo.length === 0 ? (
                <p className="text-xs text-gray-400">Nenhum prazo próximo</p>
              ) : (
                <ul className="space-y-1.5">
                  {osPrazoProximo.slice(0, 7).map((os) => {
                    const prazo = os.prazo!.toDate()
                    const d = new Date(); d.setHours(0, 0, 0, 0)
                    const diff = Math.ceil((prazo.getTime() - d.getTime()) / 86400000)
                    return (
                      <li key={os.id} className="flex items-center justify-between gap-2">
                        <Link href={`/consertos/${os.id}`} className="text-xs font-medium text-gray-700 hover:underline truncate">
                          {os.clienteNome}
                        </Link>
                        <span className={`text-[10px] font-semibold px-1.5 py-0.5 rounded-full shrink-0 ${diff < 0 ? 'bg-red-100 text-red-700' : diff === 0 ? 'bg-orange-100 text-orange-700' : 'bg-amber-50 text-amber-700'}`}>
                          {diff < 0 ? `${Math.abs(diff)}d atrás` : diff === 0 ? 'Hoje' : `${diff}d`}
                        </span>
                      </li>
                    )
                  })}
                </ul>
              )}
              <Link href="/consertos" className="text-[11px] text-orange-500 hover:text-orange-700 mt-3 block">
                Ver consertos →
              </Link>
            </CardContent>
          </Card>

          {/* Tile 2 — Aniversários */}
          <Card className={`app-shell border-l-4 ${aniversariantes.length > 0 ? 'border-l-amber-400' : 'border-l-gray-200'}`}>
            <CardContent className="pt-4 pb-3">
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-2">
                  <PartyPopper className="w-4 h-4 text-amber-500" />
                  <span className="text-sm font-semibold">Aniversários</span>
                </div>
                {aniversariantes.length > 0 && (
                  <span className="inline-flex items-center justify-center w-5 h-5 rounded-full bg-amber-400 text-white text-[10px] font-bold">
                    {aniversariantes.length}
                  </span>
                )}
              </div>
              {aniversariantes.length === 0 ? (
                <p className="text-xs text-gray-400">Nenhum nos próximos 10 dias</p>
              ) : (
                <ul className="space-y-1.5">
                  {aniversariantes.slice(0, 7).map((a) => (
                    <li key={a.id} className="flex items-center justify-between gap-2">
                      <Link href={`/clientes/${a.id}`} className="text-xs font-medium text-gray-700 hover:underline truncate flex items-center gap-1">
                        {a.nome}
                        {a.vip && <Crown className="w-3 h-3 text-yellow-500 shrink-0" />}
                      </Link>
                      <span className={`text-[10px] font-semibold px-1.5 py-0.5 rounded-full shrink-0 ${a.diasRestantes === 0 ? 'bg-amber-500 text-white' : a.diasRestantes <= 3 ? 'bg-orange-100 text-orange-700' : 'bg-amber-50 text-amber-700'}`}>
                        {a.diasRestantes === 0 ? 'Hoje!' : `${a.diasRestantes}d`}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
              <Link href="/clientes" className="text-[11px] text-amber-500 hover:text-amber-700 mt-3 block">
                Ver clientes →
              </Link>
            </CardContent>
          </Card>

          {/* Tile 3 — Cobranças / Devedores */}
          <Card className={`app-shell border-l-4 ${parcelasVencidas.length > 0 ? 'border-l-red-500' : parcelasHoje.length > 0 || clientesDevedores.length > 0 ? 'border-l-orange-400' : 'border-l-gray-200'}`}>
            <CardContent className="pt-4 pb-3">
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-2">
                  <AlertTriangle className={`w-4 h-4 ${parcelasVencidas.length > 0 ? 'text-red-500' : 'text-orange-400'}`} />
                  <span className="text-sm font-semibold">Cobranças</span>
                </div>
                {(parcelasVencidas.length + parcelasHoje.length) > 0 ? (
                  <span className="inline-flex items-center justify-center w-5 h-5 rounded-full bg-red-500 text-white text-[10px] font-bold">
                    {parcelasVencidas.length + parcelasHoje.length}
                  </span>
                ) : clientesDevedores.length > 0 ? (
                  <span className="inline-flex items-center justify-center w-5 h-5 rounded-full bg-orange-400 text-white text-[10px] font-bold">
                    {clientesDevedores.length}
                  </span>
                ) : null}
              </div>
              {(parcelasVencidas.length + parcelasHoje.length) > 0 ? (
                <ul className="space-y-1.5">
                  {[...parcelasVencidas.slice(0, 2), ...parcelasHoje.slice(0, 2)].slice(0, 7).map((p) => {
                    const hoje = new Date().toISOString().slice(0, 10)
                    const vencida = p.dataVencimento < hoje
                    return (
                      <li key={p.id} className="flex items-center justify-between gap-2">
                        <Link href={`/clientes/${p.clienteId}`} className="text-xs font-medium text-gray-700 hover:underline truncate">
                          {p.clienteNome}
                        </Link>
                        <span className={`text-[10px] font-semibold px-1.5 py-0.5 rounded-full shrink-0 ${vencida ? 'bg-red-100 text-red-700' : 'bg-orange-100 text-orange-700'}`}>
                          {vencida ? 'Vencida' : 'Hoje'} · {formatarMoeda(p.valor)}
                        </span>
                      </li>
                    )
                  })}
                </ul>
              ) : clientesDevedores.length === 0 ? (
                <p className="text-xs text-gray-400">Nenhuma cobrança pendente</p>
              ) : (
                <ul className="space-y-1.5">
                  {clientesDevedores.slice(0, 7).map((c) => (
                    <li key={c.id} className="flex items-center justify-between gap-2">
                      <Link href={`/clientes/${c.id}`} className="text-xs font-medium text-gray-700 hover:underline truncate">
                        {c.nome}
                      </Link>
                      <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded-full shrink-0 bg-orange-50 text-orange-700">
                        {formatarMoeda(c.saldo)}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
              <Link href="/clientes" className="text-[11px] text-red-500 hover:text-red-700 mt-3 block">
                {clientesDevedores.length > 0 ? `${clientesDevedores.length} cliente${clientesDevedores.length !== 1 ? 's' : ''} com saldo →` : 'Ver clientes →'}
              </Link>
            </CardContent>
          </Card>

        </div>
      )}

      {/* Breakdown por forma de pagamento */}
      <Card className="app-shell">
        <CardHeader>
          <CardTitle className="text-base">Pagamentos de Hoje</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {carregando ? (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
              {Array.from({ length: 6 }).map((_, i) => (
                <div key={i} className="h-20 rounded-xl bg-muted animate-pulse" />
              ))}
            </div>
          ) : (
            <>
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
                {/* Dinheiro */}
                <Link href="/vendas/nova?forma=dinheiro"
                  className="flex items-start gap-3 rounded-xl border border-border bg-accent p-4 hover:bg-accent/70 hover:border-emerald-300 transition-colors group"
                >
                  <Banknote className="h-5 w-5 shrink-0 text-emerald-700 mt-0.5" />
                  <div>
                    <p className="text-xs text-muted-foreground group-hover:text-emerald-700 transition-colors">Dinheiro</p>
                    <p className="text-sm font-semibold text-foreground">{formatarMoeda(breakdown.dinheiro)}</p>
                  </div>
                </Link>

                {/* Getnet Recebido */}
                <Link href="/vendas/nova?forma=getnet_recebido"
                  className="flex items-start gap-3 rounded-xl border border-blue-200 bg-blue-50 p-4 hover:bg-blue-100 hover:border-blue-400 transition-colors group"
                >
                  <CreditCard className="h-5 w-5 shrink-0 text-blue-700 mt-0.5" />
                  <div className="min-w-0">
                    <p className="text-xs text-blue-600 font-medium">Getnet Recebido</p>
                    <p className="text-sm font-semibold text-blue-900">{formatarMoeda(breakdown.getnetRecebido)}</p>
                  </div>
                </Link>

                {/* Rede Recebido */}
                <Link href="/vendas/nova?forma=rede_recebido"
                  className="flex items-start gap-3 rounded-xl border border-purple-200 bg-purple-50 p-4 hover:bg-purple-100 hover:border-purple-400 transition-colors group"
                >
                  <CreditCard className="h-5 w-5 shrink-0 text-purple-700 mt-0.5" />
                  <div className="min-w-0">
                    <p className="text-xs text-purple-600 font-medium">Rede Recebido</p>
                    <p className="text-sm font-semibold text-purple-900">{formatarMoeda(breakdown.redeRecebido)}</p>
                  </div>
                </Link>

                {/* Pixnet Recebido */}
                <Link href="/vendas/nova?forma=pixnet_recebido"
                  className="flex items-start gap-3 rounded-xl border border-teal-200 bg-teal-50 p-4 hover:bg-teal-100 hover:border-teal-400 transition-colors group"
                >
                  <QrCode className="h-5 w-5 shrink-0 text-teal-700 mt-0.5" />
                  <div className="min-w-0">
                    <p className="text-xs text-teal-600 font-medium">Pixnet Recebido</p>
                    <p className="text-sm font-semibold text-teal-900">{formatarMoeda(breakdown.pixnetRecebido)}</p>
                  </div>
                </Link>
                {/* Cielo Recebido */}
                <Link href="/vendas/nova?forma=cielo_recebido"
                    className="flex items-start gap-3 rounded-xl border border-pink-200 bg-pink-50 p-4 hover:bg-pink-100 hover:border-pink-400 transition-colors group"
              >
                  <CreditCard className="h-5 w-5 shrink-0 text-pink-700 mt-0.5" />
                <div className="min-w-0">
                  <p className="text-xs text-pink-600 font-medium">Cielo Recebido</p>
                <p className="text-sm font-semibold text-pink-900">{formatarMoeda(breakdown.cieloRecebido)}</p>
            </div>
            </Link>

                {/* Pix */}
                <Link href="/vendas/nova?forma=pix"
                  className="flex items-start gap-3 rounded-xl border border-border bg-accent p-4 hover:bg-accent/70 hover:border-violet-300 transition-colors group"
                >
                  <QrCode className="h-5 w-5 shrink-0 text-violet-700 mt-0.5" />
                  <div>
                    <p className="text-xs text-muted-foreground group-hover:text-violet-700 transition-colors">Pix</p>
                    <p className="text-sm font-semibold text-foreground">{formatarMoeda(breakdown.pix)}</p>
                  </div>
                </Link>

                {/* Marcado — não entra no total */}
                <Link href="/vendas/nova?forma=marcado"
                  className="flex items-start gap-3 rounded-xl border border-border bg-accent p-4 hover:bg-accent/70 hover:border-amber-300 transition-colors group"
                >
                  <BookOpen className="h-5 w-5 shrink-0 text-amber-700 mt-0.5" />
                  <div>
                    <p className="text-xs text-muted-foreground group-hover:text-amber-700 transition-colors">Marcado</p>
                    <p className="text-sm font-semibold text-foreground">{formatarMoeda(breakdown.marcado)}</p>
                    <p className="text-[10px] text-amber-600 mt-0.5">não entra no total</p>
  </div>
                </Link>
              </div>

              {/* Total recebido */}
              <div className="flex items-center justify-between rounded-xl border border-border bg-muted/40 px-5 py-3">
                <p className="text-sm font-medium text-muted-foreground">Total recebido hoje</p>
                <p className="text-base font-bold text-foreground">
                  {formatarMoeda(breakdown.dinheiro + breakdown.getnetRecebido + breakdown.redeRecebido + breakdown.pixnetRecebido + breakdown.cieloRecebido + breakdown.pix)}
                </p>
              </div>
            </>
          )}
        </CardContent>
      </Card>

      {/* Tabela de vendas recentes */}
      <Card className="app-shell">
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle className="text-lg">Vendas Recentes</CardTitle>
          <Link href="/vendas" className={buttonVariants({ variant: 'outline', size: 'sm' })}>
            Ver todas
          </Link>
        </CardHeader>
        <CardContent>
          {carregando ? (
            <div className="space-y-3">
              {Array.from({ length: 5 }).map((_, i) => (
                <div key={i} className="h-10 rounded-xl bg-muted animate-pulse" />
              ))}
            </div>
          ) : vendasRecentes.length === 0 ? (
            <div className="py-12 text-center text-muted-foreground">
              <ShoppingBag className="mx-auto mb-3 h-12 w-12 opacity-30" />
              <p className="text-sm">Nenhuma venda registrada ainda.</p>
              <Link href="/vendas/nova" className={buttonVariants({ variant: 'outline' }) + ' mt-4'}>
                Registrar primeira venda
              </Link>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Data</TableHead>
                  <TableHead>Cliente / Balcão</TableHead>
                  <TableHead>Total</TableHead>
                  <TableHead>Pagamento</TableHead>
                  <TableHead>Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {vendasRecentes.map((venda) => (
                  <TableRow key={venda.id}>
                    <TableCell className="whitespace-nowrap text-sm text-muted-foreground">
                      {formatarDataHora(venda.criadaEm.toDate())}
                    </TableCell>
                    <TableCell className="font-medium">
                      {venda.clienteNome ?? (
                        <span className="italic text-muted-foreground">Balcão</span>
                      )}
                    </TableCell>
                    <TableCell className="font-semibold">{formatarMoeda(venda.total)}</TableCell>
                    <TableCell>
                      <div className="flex flex-wrap gap-1">
                        {venda.formasPagamento.map((fp, idx) => (
                          <Badge key={idx} variant="outline" className="text-xs">
                            {labelFormaPagamento(fp.tipo)}
                          </Badge>
                        ))}
                      </div>
                    </TableCell>
                    <TableCell>
                      <StatusBadge status={venda.status} />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
