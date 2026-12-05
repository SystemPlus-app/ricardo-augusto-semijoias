'use client'

import { useEffect, useState, useCallback, Suspense } from 'react'
import { useSearchParams } from 'next/navigation'
import Link from 'next/link'
import { ShoppingBag, Plus, Eye, ChevronLeft, ChevronRight, Trash2, Download, Loader2 } from 'lucide-react'
import { toast } from 'sonner'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button, buttonVariants } from '@/components/ui/button'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { buscarVendasPorIntervalo, deletarVenda } from '@/lib/services/vendas'
import { formatarMoeda, formatarData, formatarDataHora, labelFormaPagamento } from '@/lib/utils'
import { exportToExcel, type ColumnConfig } from '@/lib/utils/exportExcel'
import type { Venda } from '@/types'

const MESES_FULL = [
  'Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho',
  'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro',
]

const anoAtual = new Date().getFullYear()
const ANOS = Array.from({ length: 10 }, (_, i) => anoAtual - i)

type ModoFiltro = 'dia' | 'mensal' | 'anual' | 'periodo'

function toDateStr(d: Date): string {
  return d.toISOString().slice(0, 10)
}

function parseLocalDate(s: string): Date {
  const [y, m, d] = s.split('-').map(Number)
  return new Date(y, m - 1, d)
}

function badgeFormaPagamento(tipo: string) {
  const estilos: Record<string, string> = {
    dinheiro:        'bg-gray-100 text-gray-700 border-gray-200',
    getnet:          'bg-blue-100 text-blue-700 border-blue-200',
    getnet_recebido: 'bg-blue-100 text-blue-700 border-blue-200',
    rede:            'bg-purple-100 text-purple-700 border-purple-200',
    rede_recebido:   'bg-purple-100 text-purple-700 border-purple-200',
    cartao:          'bg-blue-100 text-blue-700 border-blue-200',
    pix:             'bg-green-100 text-green-700 border-green-200',
    pixnet:          'bg-teal-100 text-teal-700 border-teal-200',
    cielo: 'bg-pink-100 text-pink-700 border-pink-200',
    pixnet_recebido: 'bg-teal-100 text-teal-700 border-teal-200',
    cielo_recebido: 'bg-pink-100 text-pink-700 border-pink-200',
    marcado:         'bg-orange-100 text-orange-700 border-orange-200',
  }
  return estilos[tipo] ?? 'bg-gray-100 text-gray-700'
}

function VendasPageInner() {
  const hoje = toDateStr(new Date())
  const searchParams = useSearchParams()

  const [modo, setModo] = useState<ModoFiltro>('dia')
  const [diaStr, setDiaStr] = useState(() => {
    const paramData = searchParams.get('data')
    return paramData && /^\d{4}-\d{2}-\d{2}$/.test(paramData) ? paramData : hoje
  })
  const [mesFiltro, setMesFiltro] = useState(new Date().getMonth() + 1)
  const [anoMesFiltro, setAnoMesFiltro] = useState(anoAtual)
  const [anoFiltro, setAnoFiltro] = useState(anoAtual)
  const [periodoInicio, setPeriodoInicio] = useState(() => {
    const d = new Date(); d.setDate(1); return toDateStr(d)
  })
  const [periodoFim, setPeriodoFim] = useState(hoje)

  const [vendas, setVendas] = useState<Venda[]>([])
  const [carregando, setCarregando] = useState(true)
  const [deletando, setDeletando] = useState<string | null>(null)
  const [exportando, setExportando] = useState(false)

  const COLUNAS_VENDAS: ColumnConfig[] = [
    { header: 'Data', key: 'data' },
    { header: 'Cliente', key: 'cliente' },
    { header: 'Descrição', key: 'descricao' },
    { header: 'Valor Bruto', key: 'subtotal' },
    { header: 'Desconto', key: 'desconto' },
    { header: 'Valor Líquido', key: 'total' },
    { header: 'Forma de Pagamento', key: 'formasPagamento' },
    { header: 'Status', key: 'status' },
  ]

  function handleExportarVendas() {
    setExportando(true)
    try {
      const dados = vendas.map(v => ({
        data: formatarData(v.criadaEm.toDate()),
        cliente: v.clienteNome ?? 'Balcão',
        descricao: v.descricao || '—',
        subtotal: formatarMoeda(v.subtotal),
        desconto: formatarMoeda(v.desconto),
        total: formatarMoeda(v.total),
        formasPagamento: v.formasPagamento.map(fp => labelFormaPagamento(fp.tipo)).join(', '),
        status: v.status === 'ativa' ? 'Ativa' : 'Cancelada',
      }))
      let nomeArquivo = 'vendas'
      if (modo === 'dia') nomeArquivo = `vendas-${diaStr}`
      else if (modo === 'mensal') nomeArquivo = `vendas-${MESES_FULL[mesFiltro - 1].toLowerCase()}-${anoMesFiltro}`
      else if (modo === 'anual') nomeArquivo = `vendas-${anoFiltro}`
      else nomeArquivo = `vendas-periodo`
      exportToExcel(dados, nomeArquivo, COLUNAS_VENDAS)
      toast.success('Excel exportado com sucesso!')
    } catch {
      toast.error('Erro ao exportar')
    } finally {
      setExportando(false)
    }
  }

  async function handleDeletar(id: string) {
    if (!confirm('Deletar esta venda permanentemente? Esta ação não pode ser desfeita.')) return
    setDeletando(id)
    try {
      await deletarVenda(id)
      setVendas(prev => prev.filter(v => v.id !== id))
      toast.success('Venda deletada')
    } catch {
      toast.error('Erro ao deletar venda')
    } finally {
      setDeletando(null)
    }
  }

  const buscar = useCallback(async () => {
    setCarregando(true)
    try {
      let inicio: Date, fim: Date
      if (modo === 'dia') {
        inicio = parseLocalDate(diaStr)
        fim = new Date(inicio)
        fim.setHours(23, 59, 59, 999)
      } else if (modo === 'mensal') {
        inicio = new Date(anoMesFiltro, mesFiltro - 1, 1)
        fim = new Date(anoMesFiltro, mesFiltro, 0, 23, 59, 59, 999)
      } else if (modo === 'anual') {
        inicio = new Date(anoFiltro, 0, 1)
        fim = new Date(anoFiltro, 11, 31, 23, 59, 59, 999)
      } else {
        inicio = parseLocalDate(periodoInicio)
        fim = parseLocalDate(periodoFim)
        fim.setHours(23, 59, 59, 999)
      }
      const result = await buscarVendasPorIntervalo(inicio, fim)
      setVendas(result)
    } catch {
      toast.error('Erro ao carregar vendas')
    } finally {
      setCarregando(false)
    }
  }, [modo, diaStr, mesFiltro, anoMesFiltro, anoFiltro, periodoInicio, periodoFim])

  useEffect(() => { buscar() }, [buscar])

  function avancarDia(delta: number) {
    const d = parseLocalDate(diaStr)
    d.setDate(d.getDate() + delta)
    setDiaStr(toDateStr(d))
  }

  const vendasAtivas = vendas.filter(v => v.status === 'ativa')
  const totalGeral = vendasAtivas.reduce((s, v) => s + v.total, 0)

  const FORMAS_CONTROLE = ['getnet', 'rede', 'pixnet', 'cielo'] as const
  type FormaControle = typeof FORMAS_CONTROLE[number]

  function somaControle(vs: Venda[], tipo: FormaControle): number {
    return vs
      .filter(v => v.status === 'ativa')
      .reduce((s, v) => {
        const fp = v.formasPagamento.find(f => f.tipo === tipo)
        return s + (fp?.valor ?? 0)
      }, 0)
  }

  const totaisControleGeral: Record<FormaControle, number> = {
    getnet: somaControle(vendasAtivas, 'getnet'),
    rede: somaControle(vendasAtivas, 'rede'),
    pixnet: somaControle(vendasAtivas, 'pixnet'),
    cielo: somaControle(vendasAtivas, 'cielo'),
  }

  // Agrupamento por dia para modos mensal/anual/periodo
  const vendasPorDia: [string, Venda[]][] = (() => {
    if (modo === 'dia') return []
    const map = new Map<string, Venda[]>()
    for (const v of vendasAtivas) {
      const key = toDateStr(v.criadaEm.toDate())
      const arr = map.get(key) ?? []
      arr.push(v)
      map.set(key, arr)
    }
    return [...map.entries()].sort((a, b) => a[0].localeCompare(b[0]))
  })()

  const modoTab = (m: ModoFiltro) =>
    `px-4 py-2 rounded-lg text-sm font-medium transition-colors cursor-pointer ${
      modo === m
        ? 'bg-primary text-primary-foreground'
        : 'bg-muted text-muted-foreground hover:bg-accent hover:text-accent-foreground'
    }`

  function tituloFiltro() {
    if (modo === 'dia') {
      return parseLocalDate(diaStr).toLocaleDateString('pt-BR', { weekday: 'long', day: '2-digit', month: 'long', year: 'numeric' })
    }
    if (modo === 'mensal') return `${MESES_FULL[mesFiltro - 1]} ${anoMesFiltro}`
    if (modo === 'anual') return `Ano ${anoFiltro}`
    return `${parseLocalDate(periodoInicio).toLocaleDateString('pt-BR')} → ${parseLocalDate(periodoFim).toLocaleDateString('pt-BR')}`
  }

  return (
    <div className="space-y-6">
      {/* Cabeçalho */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Vendas</h1>
          <p className="text-sm text-gray-500 mt-1">Histórico de vendas</p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            className="gap-2"
            onClick={handleExportarVendas}
            disabled={exportando || vendas.length === 0}
          >
            {exportando ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
            Exportar Excel
          </Button>
          <Link href="/vendas/nova" className={buttonVariants({ variant: 'default' }) + ' gap-2'}>
            <Plus className="w-4 h-4" />
            Nova Venda
          </Link>
        </div>
      </div>

      {/* Abas de modo */}
      <div className="flex gap-2 flex-wrap">
        <button className={modoTab('dia')}     onClick={() => setModo('dia')}>Diário</button>
        <button className={modoTab('mensal')}  onClick={() => setModo('mensal')}>Mensal</button>
        <button className={modoTab('anual')}   onClick={() => setModo('anual')}>Anual</button>
        <button className={modoTab('periodo')} onClick={() => setModo('periodo')}>Período</button>
      </div>

      {/* Seletor de data */}
      <Card>
        <CardContent className="pt-4 pb-4">
          {modo === 'dia' && (
            <div className="flex items-center gap-3 flex-wrap">
              <button
                onClick={() => avancarDia(-1)}
                className="p-1.5 rounded-lg border hover:bg-accent transition-colors"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <input
                type="date"
                value={diaStr}
                max={hoje}
                onChange={e => setDiaStr(e.target.value)}
                className="border border-input rounded-lg px-3 py-1.5 text-sm bg-transparent focus:outline-none focus:ring-2 focus:ring-ring"
              />
              <button
                onClick={() => avancarDia(1)}
                disabled={diaStr >= hoje}
                className="p-1.5 rounded-lg border hover:bg-accent transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
              {diaStr !== hoje && (
                <button
                  onClick={() => setDiaStr(hoje)}
                  className="text-sm text-primary underline underline-offset-2"
                >
                  Hoje
                </button>
              )}
            </div>
          )}

          {modo === 'mensal' && (
            <div className="flex gap-3 flex-wrap items-center">
              <div className="w-44">
                <Select value={String(mesFiltro)} onValueChange={v => setMesFiltro(Number(v))}>
                  <SelectTrigger>
                    <SelectValue>{MESES_FULL[mesFiltro - 1]}</SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    {MESES_FULL.map((label, i) => (
                      <SelectItem key={i + 1} value={String(i + 1)}>{label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="w-28">
                <Select value={String(anoMesFiltro)} onValueChange={v => setAnoMesFiltro(Number(v))}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {ANOS.map(a => <SelectItem key={a} value={String(a)}>{a}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
            </div>
          )}

          {modo === 'anual' && (
            <div className="w-28">
              <Select value={String(anoFiltro)} onValueChange={v => setAnoFiltro(Number(v))}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {ANOS.map(a => <SelectItem key={a} value={String(a)}>{a}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
          )}

          {modo === 'periodo' && (
            <div className="flex items-center gap-3 flex-wrap">
              <div className="flex items-center gap-2">
                <span className="text-sm text-gray-600">De</span>
                <input
                  type="date"
                  value={periodoInicio}
                  max={periodoFim}
                  onChange={e => setPeriodoInicio(e.target.value)}
                  className="border border-input rounded-lg px-3 py-1.5 text-sm bg-transparent focus:outline-none focus:ring-2 focus:ring-ring"
                />
              </div>
              <div className="flex items-center gap-2">
                <span className="text-sm text-gray-600">até</span>
                <input
                  type="date"
                  value={periodoFim}
                  min={periodoInicio}
                  max={hoje}
                  onChange={e => setPeriodoFim(e.target.value)}
                  className="border border-input rounded-lg px-3 py-1.5 text-sm bg-transparent focus:outline-none focus:ring-2 focus:ring-ring"
                />
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Tabela */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between pb-3">
          <CardTitle className="text-base capitalize">{tituloFiltro()}</CardTitle>
          {!carregando && (
            <span className="text-sm font-semibold text-primary">
              {formatarMoeda(totalGeral)}
              <span className="text-xs text-gray-400 font-normal ml-1">
                ({vendasAtivas.length} {vendasAtivas.length === 1 ? 'venda' : 'vendas'})
              </span>
            </span>
          )}
        </CardHeader>
        <CardContent>
          {carregando ? (
            <div className="space-y-3">
              {Array.from({ length: 5 }).map((_, i) => (
                <div key={i} className="h-10 bg-gray-100 rounded animate-pulse" />
              ))}
            </div>
          ) : modo === 'dia' ? (
            /* ── Modo diário: cada venda ── */
            vendas.length === 0 ? (
              <div className="text-center py-16 text-gray-400">
                <ShoppingBag className="w-14 h-14 mx-auto mb-4 opacity-25" />
                <p className="text-base font-medium text-gray-500">Nenhuma venda neste dia</p>
              </div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Hora</TableHead>
                    <TableHead>Cliente</TableHead>
                    <TableHead>Descrição</TableHead>
                    <TableHead>Total</TableHead>
                    <TableHead>Pagamento(s)</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Ações</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {vendas.map((venda) => (
                    <TableRow key={venda.id}>
                      <TableCell className="text-sm text-gray-600 whitespace-nowrap">
                        {formatarDataHora(venda.criadaEm.toDate())}
                      </TableCell>
                      <TableCell className="font-medium">
                        {venda.clienteNome ?? <span className="text-gray-400 italic">Balcão</span>}
                      </TableCell>
                      <TableCell className="max-w-[180px]">
                        <span className="truncate block text-sm text-gray-600">
                          {venda.descricao || '—'}
                        </span>
                      </TableCell>
                      <TableCell className="font-semibold whitespace-nowrap">
                        <span className={venda.status === 'cancelada' ? 'line-through text-gray-400' : ''}>
                          {formatarMoeda(venda.total)}
                        </span>
                      </TableCell>
                      <TableCell>
                        <div className="flex flex-wrap gap-1">
                          {venda.formasPagamento.map((fp, idx) => (
                            <span
                              key={idx}
                              className={`inline-flex items-center rounded-full border px-2 py-0.5 text-xs font-medium ${badgeFormaPagamento(fp.tipo)}`}
                            >
                              {labelFormaPagamento(fp.tipo)}
                            </span>
                          ))}
                        </div>
                      </TableCell>
                      <TableCell>
                        {venda.status === 'ativa' ? (
                          <span className="inline-flex items-center rounded-full bg-green-100 text-green-800 border border-green-200 px-2 py-0.5 text-xs font-medium">
                            Ativa
                          </span>
                        ) : (
                          <span className="inline-flex items-center rounded-full bg-red-100 text-red-700 border border-red-200 px-2 py-0.5 text-xs font-medium">
                            Cancelada
                          </span>
                        )}
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex items-center justify-end gap-2">
                          <Link href={`/vendas/${venda.id}`}>
                            <Button variant="outline" size="sm" className="gap-1">
                              <Eye className="w-3.5 h-3.5" />
                              Ver
                            </Button>
                          </Link>
                          {venda.status === 'cancelada' && (
                            <Button
                              variant="outline"
                              size="sm"
                              className="gap-1 text-red-600 border-red-200 hover:bg-red-50"
                              onClick={() => handleDeletar(venda.id)}
                              disabled={deletando === venda.id}
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </Button>
                          )}
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
                <tfoot>
                  <TableRow className="bg-gray-50 border-t-2">
                    <TableCell colSpan={3} className="font-bold">Total do dia</TableCell>
                    <TableCell className="font-bold">{formatarMoeda(totalGeral)}</TableCell>
                    <TableCell colSpan={3} />
                  </TableRow>
                </tfoot>
              </Table>
            )
          ) : (
            /* ── Modo mensal / anual / período: totais por dia ── */
            vendasPorDia.length === 0 ? (
              <div className="text-center py-16 text-gray-400">
                <ShoppingBag className="w-14 h-14 mx-auto mb-4 opacity-25" />
                <p className="text-base font-medium text-gray-500">Nenhuma venda no período</p>
              </div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Data</TableHead>
                    <TableHead className="text-center">N° Vendas</TableHead>
                    <TableHead className="text-right">Total do dia</TableHead>
                    {FORMAS_CONTROLE.filter(t => totaisControleGeral[t] > 0).map(t => (
                      <TableHead key={t} className="text-right text-gray-400 text-xs">{labelFormaPagamento(t)}</TableHead>
                    ))}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {vendasPorDia.map(([dateStr, vs]) => {
                    const totalDia = vs.reduce((s, v) => s + v.total, 0)
                    const d = parseLocalDate(dateStr)
                    return (
                      <TableRow key={dateStr}>
                        <TableCell className="font-medium capitalize">
                          {d.toLocaleDateString('pt-BR', { weekday: 'short', day: '2-digit', month: '2-digit', year: 'numeric' })}
                        </TableCell>
                        <TableCell className="text-center text-gray-600">{vs.length}</TableCell>
                        <TableCell className="text-right font-semibold">{formatarMoeda(totalDia)}</TableCell>
                        {FORMAS_CONTROLE.filter(t => totaisControleGeral[t] > 0).map(t => {
                          const soma = somaControle(vs, t)
                          return (
                            <TableCell key={t} className="text-right text-sm text-gray-500">
                              {soma > 0 ? formatarMoeda(soma) : '—'}
                            </TableCell>
                          )
                        })}
                      </TableRow>
                    )
                  })}
                </TableBody>
                <tfoot>
                  <TableRow className="bg-gray-50 border-t-2">
                    <TableCell className="font-bold">
                      Total do {modo === 'anual' ? 'ano' : modo === 'mensal' ? 'mês' : 'período'}
                    </TableCell>
                    <TableCell className="text-center font-bold">{vendasAtivas.length}</TableCell>
                    <TableCell className="text-right font-bold">{formatarMoeda(totalGeral)}</TableCell>
                    {FORMAS_CONTROLE.filter(t => totaisControleGeral[t] > 0).map(t => (
                      <TableCell key={t} className="text-right font-semibold text-gray-600">
                        {formatarMoeda(totaisControleGeral[t])}
                      </TableCell>
                    ))}
                  </TableRow>
                </tfoot>
              </Table>
            )
          )}
        </CardContent>
      </Card>

      {/* Card separado para totais de controle (Getnet, Rede, Pixnet cobrado) */}
      {!carregando && FORMAS_CONTROLE.some(t => somaControle(vendasAtivas, t) > 0) && (
        <Card className="border-gray-200">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-semibold text-gray-500 uppercase tracking-wide">
              Cobrado do cliente (controle de maquininha)
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              {FORMAS_CONTROLE.map(tipo => {
                const soma = somaControle(vendasAtivas, tipo)
                if (soma <= 0) return null
                return (
                  <div key={tipo} className="flex items-center justify-between py-1">
                    <span className="text-sm text-gray-600">{labelFormaPagamento(tipo)}</span>
                    <span className="text-sm font-semibold text-gray-800">{formatarMoeda(soma)}</span>
                  </div>
                )
              })}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  )
}

export default function VendasPage() {
  return (
    <Suspense fallback={<div className="py-10 text-center text-gray-400">Carregando...</div>}>
      <VendasPageInner />
    </Suspense>
  )
}
