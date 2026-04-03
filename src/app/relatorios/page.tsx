'use client'

import { useEffect, useState } from 'react'
import { Printer, FileText, TrendingUp, TrendingDown, Upload, CheckCircle } from 'lucide-react'
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from 'recharts'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Button } from '@/components/ui/button'
import { buscarVendas } from '@/lib/services/vendas'
import { buscarClientes } from '@/lib/services/clientes'
import { buscarDespesasPorPeriodo } from '@/lib/services/despesas'
import { buscarFaturamentoHistorico, salvarFaturamentoHistorico, type FaturamentoHistorico } from '@/lib/services/faturamento_historico'
import {
  formatarMoeda,
  formatarData,
  labelFormaPagamento,
} from '@/lib/utils'
import type { Venda, Cliente } from '@/types'

const MESES = [
  { valor: 1, label: 'Jan' },
  { valor: 2, label: 'Fev' },
  { valor: 3, label: 'Mar' },
  { valor: 4, label: 'Abr' },
  { valor: 5, label: 'Mai' },
  { valor: 6, label: 'Jun' },
  { valor: 7, label: 'Jul' },
  { valor: 8, label: 'Ago' },
  { valor: 9, label: 'Set' },
  { valor: 10, label: 'Out' },
  { valor: 11, label: 'Nov' },
  { valor: 12, label: 'Dez' },
]

const MESES_FULL = [
  'Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho',
  'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro',
]

const anoAtual = new Date().getFullYear()
const ANOS = [anoAtual - 2, anoAtual - 1, anoAtual]
const FORMAS = ['dinheiro', 'getnet', 'rede', 'pix', 'marcado']

// Dados extraídos das planilhas de controle (2019–2025)
const DADOS_HISTORICOS = [
  { ano: 2019, meses: [31489.46, 29956.92, 28736.55, 29435.75, 38130.07, 22559.26, 23171.53, 23287.81, 31201.30, 34224.51, 35479.20, 62533.02] },
  { ano: 2020, meses: [34357.89, 30627.97, 17817.47, 4095.71, 5902.10, 15164.63, 21202.83, 28850.48, 27921.62, 34885.12, 35752.72, 61793.03] },
  { ano: 2021, meses: [33444.38, 31578.00, 7729.00, 22194.09, 36128.03, 29159.05, 31507.57, 33366.00, 35341.24, 34875.43, 36883.02, 67544.00] },
  { ano: 2022, meses: [21844.04, 32505.53, 41935.00, 41369.56, 48109.97, 42380.15, 45695.76, 50832.52, 37845.52, 37834.96, 44072.27, 65178.63] },
  { ano: 2023, meses: [36520.07, 30117.29, 44018.28, 32100.00, 51936.84, 40238.37, 52411.29, 48900.00, 42271.05, 46069.54, 50882.90, 82333.40] },
  { ano: 2024, meses: [45896.34, 42670.87, 45629.25, 56404.43, 60608.47, 54797.73, 49289.00, 49647.81, 39779.00, 46547.78, 69849.51, 82551.51] },
  { ano: 2025, meses: [41832.18, 40812.95, 57811.72, 42572.36, 67068.17, 51297.42, 50140.00, 36974.00, 46084.00, 48422.67, 70803.14, 90761.61] },
  { ano: 2026, meses: [40989.52, 38171.33, 59515.88, 0, 0, 0, 0, 0, 0, 0, 0, 0] },
]
const TOTAL_REGISTROS = DADOS_HISTORICOS.reduce((s, d) => s + d.meses.filter(v => v > 0).length, 0)

type Aba = 'resumo' | 'vendas' | 'devedores' | 'comparativo' | 'historico'

function somaVendasMes(vendas: Venda[], ano: number, mes: number): number {
  return vendas
    .filter((v) => {
      const d = v.criadaEm.toDate()
      return d.getFullYear() === ano && d.getMonth() + 1 === mes && v.status === 'ativa'
    })
    .reduce((s, v) => s + v.total, 0)
}

export default function RelatoriosPage() {
  const [todasVendas, setTodasVendas] = useState<Venda[]>([])
  const [clientes, setClientes] = useState<Cliente[]>([])
  const [carregando, setCarregando] = useState(true)
  const [aba, setAba] = useState<Aba>('resumo')
  const [mes, setMes] = useState(new Date().getMonth() + 1)
  const [ano, setAno] = useState(anoAtual)
  const [totalDespesas, setTotalDespesas] = useState(0)
  const [carregandoDespesas, setCarregandoDespesas] = useState(false)
  const [historicoData, setHistoricoData] = useState<FaturamentoHistorico[]>([])
  const [carregandoHistorico, setCarregandoHistorico] = useState(false)
  const [statusImport, setStatusImport] = useState<'idle' | 'importando' | 'concluido'>('idle')
  const [progressoImport, setProgressoImport] = useState(0)

  useEffect(() => {
    Promise.all([buscarVendas(1000), buscarClientes()]).then(([vendas, cli]) => {
      setTodasVendas(vendas)
      setClientes(cli)
      setCarregando(false)
    })
  }, [])

  // Carrega histórico ao entrar na aba
  useEffect(() => {
    if (aba !== 'historico') return
    if (historicoData.length > 0) return
    setCarregandoHistorico(true)
    buscarFaturamentoHistorico()
      .then(setHistoricoData)
      .catch(() => setHistoricoData([]))
      .finally(() => setCarregandoHistorico(false))
  }, [aba]) // eslint-disable-line react-hooks/exhaustive-deps

  // Carrega despesas do mês ao mudar período
  useEffect(() => {
    if (aba !== 'resumo') return
    setCarregandoDespesas(true)
    const anoMes = `${ano}-${String(mes).padStart(2, '0')}`
    buscarDespesasPorPeriodo(anoMes)
      .then((list) => setTotalDespesas(list.reduce((s, d) => s + d.valor, 0)))
      .catch(() => setTotalDespesas(0))
      .finally(() => setCarregandoDespesas(false))
  }, [mes, ano, aba])

  const vendasMes = todasVendas.filter((v) => {
    const d = v.criadaEm.toDate()
    return d.getFullYear() === ano && d.getMonth() + 1 === mes && v.status === 'ativa'
  })

  const nomeMes = MESES_FULL[mes - 1]
  const devedores = [...clientes].filter((c) => c.saldo > 0).sort((a, b) => b.saldo - a.saldo)
  const totalDevedores = devedores.reduce((s, c) => s + c.saldo, 0)
  const totalFaturado = vendasMes.reduce((s, v) => s + v.total, 0)
  const nVendas = vendasMes.length
  const ticketMedio = nVendas > 0 ? totalFaturado / nVendas : 0
  const lucroLiquido = totalFaturado - totalDespesas
  const totalFiado = vendasMes.reduce((s, v) => {
    return s + v.formasPagamento.filter((fp) => fp.tipo === 'marcado').reduce((a, fp) => a + fp.valor, 0)
  }, 0)

  const porForma = FORMAS.map((tipo) => ({
    tipo,
    total: vendasMes.reduce(
      (s, v) => s + v.formasPagamento.filter((fp) => fp.tipo === tipo).reduce((a, fp) => a + fp.valor, 0),
      0
    ),
  })).filter((f) => f.total > 0)

  // Dados para comparativo anual
  const comparativoData = MESES.map((m) => ({
    mes: m.label,
    [anoAtual - 2]: somaVendasMes(todasVendas, anoAtual - 2, m.valor),
    [anoAtual - 1]: somaVendasMes(todasVendas, anoAtual - 1, m.valor),
    [anoAtual]: somaVendasMes(todasVendas, anoAtual, m.valor),
  }))

  const totalPorAno = ANOS.map((a) => ({
    ano: a,
    total: MESES.reduce((s, m) => s + somaVendasMes(todasVendas, a, m.valor), 0),
  }))

  // Ranking de vendedores do mês
  const porVendedor = vendasMes.reduce(
    (acc, v) => {
      const nome = v.vendedor || 'N/D'
      if (!acc[nome]) acc[nome] = { vendas: 0, total: 0 }
      acc[nome].vendas++
      acc[nome].total += v.total
      return acc
    },
    {} as Record<string, { vendas: number; total: number }>
  )
  const rankingVendedores = Object.entries(porVendedor).sort(([, a], [, b]) => b.total - a.total)

  async function importarHistorico() {
    setStatusImport('importando')
    setProgressoImport(0)
    let count = 0
    for (const { ano, meses } of DADOS_HISTORICOS) {
      for (let i = 0; i < meses.length; i++) {
        if (meses[i] > 0) {
          await salvarFaturamentoHistorico(ano, i + 1, meses[i])
          count++
          setProgressoImport(Math.round((count / TOTAL_REGISTROS) * 100))
        }
      }
    }
    setStatusImport('concluido')
    // Recarrega os dados após importação
    const dados = await buscarFaturamentoHistorico()
    setHistoricoData(dados)
  }

  const tabStyle = (t: Aba) =>
    `px-4 py-2 rounded-lg text-sm font-medium transition-colors no-print cursor-pointer ${
      aba === t
        ? 'bg-primary text-primary-foreground'
        : 'bg-muted text-muted-foreground hover:bg-accent hover:text-accent-foreground'
    }`

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between flex-wrap gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Relatórios</h1>
          <p className="text-sm text-gray-500 mt-1">
            Visualize dados de vendas, despesas, devedores e comparativos
          </p>
        </div>
        <Button variant="outline" className="gap-2 no-print" onClick={() => window.print()}>
          <Printer className="w-4 h-4" />
          Imprimir
        </Button>
      </div>

      {/* Tabs */}
      <div className="flex gap-2 flex-wrap no-print">
        <button className={tabStyle('resumo')} onClick={() => setAba('resumo')}>
          Resumo do Mês
        </button>
        <button className={tabStyle('vendas')} onClick={() => setAba('vendas')}>
          Vendas por Período
        </button>
        <button className={tabStyle('devedores')} onClick={() => setAba('devedores')}>
          Clientes Devedores
        </button>
        <button className={tabStyle('comparativo')} onClick={() => setAba('comparativo')}>
          Comparativo Anual
        </button>
        <button className={tabStyle('historico')} onClick={() => setAba('historico')}>
          Histórico (2019–2025)
        </button>
      </div>

      {carregando ? (
        <Card>
          <CardContent className="pt-6">
            <div className="space-y-3">
              {Array.from({ length: 6 }).map((_, i) => (
                <div key={i} className="h-10 bg-gray-100 rounded animate-pulse" />
              ))}
            </div>
          </CardContent>
        </Card>
      ) : (
        <>
          {/* ── ABA: Resumo do Mês ── */}
          {aba === 'resumo' && (
            <div className="space-y-4">
              {/* Filtro */}
              <Card className="no-print">
                <CardContent className="pt-4">
                  <div className="flex gap-3 flex-wrap">
                    <div className="w-44">
                      <Select value={String(mes)} onValueChange={(v) => setMes(Number(v))}>
                        <SelectTrigger><SelectValue /></SelectTrigger>
                        <SelectContent>
                          {MESES_FULL.map((label, i) => (
                            <SelectItem key={i + 1} value={String(i + 1)}>{label}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="w-28">
                      <Select value={String(ano)} onValueChange={(v) => setAno(Number(v))}>
                        <SelectTrigger><SelectValue /></SelectTrigger>
                        <SelectContent>
                          {ANOS.map((a) => <SelectItem key={a} value={String(a)}>{a}</SelectItem>)}
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                </CardContent>
              </Card>

              <p className="text-lg font-semibold text-gray-700">Resumo — {nomeMes} {ano}</p>

              {/* Cards principais */}
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <Card>
                  <CardContent className="pt-4">
                    <p className="text-sm text-gray-500">Faturamento</p>
                    <p className="text-2xl font-bold text-gray-900 mt-1">{formatarMoeda(totalFaturado)}</p>
                    <p className="text-xs text-gray-400 mt-0.5">{nVendas} vendas ativas</p>
                  </CardContent>
                </Card>
                <Card>
                  <CardContent className="pt-4">
                    <p className="text-sm text-gray-500">Despesas</p>
                    <p className="text-2xl font-bold text-red-700 mt-1">
                      {carregandoDespesas ? '...' : formatarMoeda(totalDespesas)}
                    </p>
                  </CardContent>
                </Card>
                <Card className={lucroLiquido >= 0 ? 'border-green-200' : 'border-red-200'}>
                  <CardContent className="pt-4">
                    <p className="text-sm text-gray-500 flex items-center gap-1">
                      {lucroLiquido >= 0
                        ? <TrendingUp className="w-3.5 h-3.5 text-green-600" />
                        : <TrendingDown className="w-3.5 h-3.5 text-red-600" />}
                      Lucro Líquido
                    </p>
                    <p className={`text-2xl font-bold mt-1 ${lucroLiquido >= 0 ? 'text-green-700' : 'text-red-700'}`}>
                      {formatarMoeda(lucroLiquido)}
                    </p>
                  </CardContent>
                </Card>
                <Card>
                  <CardContent className="pt-4">
                    <p className="text-sm text-gray-500">Ticket Médio</p>
                    <p className="text-2xl font-bold text-gray-900 mt-1">{formatarMoeda(ticketMedio)}</p>
                    {totalFiado > 0 && (
                      <p className="text-xs text-orange-600 mt-0.5">Marcado: {formatarMoeda(totalFiado)}</p>
                    )}
                  </CardContent>
                </Card>
              </div>

              {/* Por forma de pagamento */}
              {porForma.length > 0 && (
                <Card>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-base">Por Forma de Pagamento</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Forma</TableHead>
                          <TableHead className="text-right">Total</TableHead>
                          <TableHead className="text-right">%</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {porForma.map(({ tipo, total }) => (
                          <TableRow key={tipo}>
                            <TableCell>{labelFormaPagamento(tipo)}</TableCell>
                            <TableCell className="text-right font-semibold">{formatarMoeda(total)}</TableCell>
                            <TableCell className="text-right text-gray-500">
                              {totalFaturado > 0 ? ((total / totalFaturado) * 100).toFixed(1) : '0'}%
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </CardContent>
                </Card>
              )}

              {/* Ranking vendedores */}
              {rankingVendedores.length > 0 && (
                <Card>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-base">Ranking de Vendedoras</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>#</TableHead>
                          <TableHead>Vendedora</TableHead>
                          <TableHead className="text-center">Vendas</TableHead>
                          <TableHead className="text-right">Total</TableHead>
                          <TableHead className="text-right">Comissão (5%)</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {rankingVendedores.map(([nome, dados], i) => (
                          <TableRow key={nome}>
                            <TableCell className="text-gray-500 font-medium">{i + 1}º</TableCell>
                            <TableCell className="font-medium">{nome}</TableCell>
                            <TableCell className="text-center">{dados.vendas}</TableCell>
                            <TableCell className="text-right font-semibold">{formatarMoeda(dados.total)}</TableCell>
                            <TableCell className="text-right text-green-700 font-semibold">
                              {formatarMoeda(dados.total * 0.05)}
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </CardContent>
                </Card>
              )}
            </div>
          )}

          {/* ── ABA: Vendas por Período ── */}
          {aba === 'vendas' && (
            <div className="space-y-4">
              <Card className="no-print">
                <CardContent className="pt-4">
                  <div className="flex gap-3 flex-wrap">
                    <div className="w-44">
                      <Select value={String(mes)} onValueChange={(v) => setMes(Number(v))}>
                        <SelectTrigger><SelectValue /></SelectTrigger>
                        <SelectContent>
                          {MESES_FULL.map((label, i) => (
                            <SelectItem key={i + 1} value={String(i + 1)}>{label}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="w-28">
                      <Select value={String(ano)} onValueChange={(v) => setAno(Number(v))}>
                        <SelectTrigger><SelectValue /></SelectTrigger>
                        <SelectContent>
                          {ANOS.map((a) => <SelectItem key={a} value={String(a)}>{a}</SelectItem>)}
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle className="text-base">Vendas — {nomeMes} {ano}</CardTitle>
                </CardHeader>
                <CardContent>
                  {vendasMes.length === 0 ? (
                    <div className="text-center py-12 text-gray-400">
                      <FileText className="w-12 h-12 mx-auto mb-3 opacity-25" />
                      <p className="text-sm">Nenhuma venda ativa neste período.</p>
                    </div>
                  ) : (
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Data</TableHead>
                          <TableHead>Cliente</TableHead>
                          <TableHead>Vendedora</TableHead>
                          <TableHead className="text-right">Total</TableHead>
                          <TableHead>Pagamento</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {vendasMes.map((v) => (
                          <TableRow key={v.id}>
                            <TableCell className="whitespace-nowrap text-sm">
                              {formatarData(v.criadaEm.toDate())}
                            </TableCell>
                            <TableCell>{v.clienteNome ?? <span className="text-gray-400 italic">Balcão</span>}</TableCell>
                            <TableCell>{v.vendedor}</TableCell>
                            <TableCell className="text-right font-semibold">{formatarMoeda(v.total)}</TableCell>
                            <TableCell>
                              <div className="flex flex-wrap gap-1">
                                {v.formasPagamento.map((fp, idx) => (
                                  <span key={idx} className="text-xs bg-gray-100 text-gray-700 rounded-full px-2 py-0.5">
                                    {labelFormaPagamento(fp.tipo)}
                                  </span>
                                ))}
                              </div>
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                      <tfoot>
                        <TableRow className="bg-gray-50 font-bold border-t-2">
                          <TableCell colSpan={3} className="font-bold">
                            Total ({vendasMes.length} vendas)
                          </TableCell>
                          <TableCell className="text-right font-bold">{formatarMoeda(totalFaturado)}</TableCell>
                          <TableCell />
                        </TableRow>
                      </tfoot>
                    </Table>
                  )}
                </CardContent>
              </Card>
            </div>
          )}

          {/* ── ABA: Clientes Devedores ── */}
          {aba === 'devedores' && (
            <Card>
              <CardHeader>
                <CardTitle className="text-base">
                  Clientes Devedores — {devedores.length} cliente{devedores.length !== 1 ? 's' : ''}
                </CardTitle>
              </CardHeader>
              <CardContent>
                {devedores.length === 0 ? (
                  <div className="text-center py-12 text-gray-400">
                    <FileText className="w-12 h-12 mx-auto mb-3 opacity-25" />
                    <p className="text-sm">Nenhum cliente com saldo devedor.</p>
                  </div>
                ) : (
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Cliente</TableHead>
                        <TableHead>Telefone</TableHead>
                        <TableHead className="text-right">Saldo Devedor</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {devedores.map((c) => (
                        <TableRow key={c.id}>
                          <TableCell className="font-medium">{c.nome}</TableCell>
                          <TableCell className="text-sm text-gray-600">{c.telefone}</TableCell>
                          <TableCell className="text-right font-semibold text-orange-600">
                            {formatarMoeda(c.saldo)}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                    <tfoot>
                      <TableRow className="bg-gray-50 font-bold border-t-2">
                        <TableCell colSpan={2} className="font-bold">Total em Aberto</TableCell>
                        <TableCell className="text-right font-bold text-orange-600">
                          {formatarMoeda(totalDevedores)}
                        </TableCell>
                      </TableRow>
                    </tfoot>
                  </Table>
                )}
              </CardContent>
            </Card>
          )}

          {/* ── ABA: Comparativo Anual ── */}
          {aba === 'comparativo' && (
            <div className="space-y-6">
              {/* Cards totais por ano */}
              <div className="grid grid-cols-3 gap-4">
                {totalPorAno.map(({ ano: a, total }) => (
                  <Card key={a} className={a === anoAtual ? 'border-primary/30' : ''}>
                    <CardContent className="pt-4">
                      <p className="text-sm text-gray-500">{a}</p>
                      <p className={`text-2xl font-bold mt-1 ${a === anoAtual ? 'text-primary' : 'text-gray-900'}`}>
                        {formatarMoeda(total)}
                      </p>
                      {a > anoAtual - 2 && (() => {
                        const anterior = totalPorAno.find(t => t.ano === a - 1)?.total ?? 0
                        const diff = anterior > 0 ? ((total - anterior) / anterior) * 100 : null
                        return diff !== null ? (
                          <p className={`text-xs mt-0.5 flex items-center gap-1 ${diff >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                            {diff >= 0 ? <TrendingUp className="w-3 h-3" /> : <TrendingDown className="w-3 h-3" />}
                            {diff >= 0 ? '+' : ''}{diff.toFixed(1)}% vs {a - 1}
                          </p>
                        ) : null
                      })()}
                    </CardContent>
                  </Card>
                ))}
              </div>

              {/* Gráfico */}
              <Card>
                <CardHeader>
                  <CardTitle className="text-base">Faturamento Mensal por Ano</CardTitle>
                </CardHeader>
                <CardContent>
                  <ResponsiveContainer width="100%" height={320}>
                    <BarChart data={comparativoData} margin={{ top: 5, right: 10, left: 10, bottom: 5 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                      <XAxis dataKey="mes" tick={{ fontSize: 12 }} />
                      <YAxis
                        tick={{ fontSize: 11 }}
                        tickFormatter={(v) => `R$${(v / 1000).toFixed(0)}k`}
                        width={60}
                      />
                      <Tooltip
                        formatter={(value) => [typeof value === 'number' ? formatarMoeda(value) : String(value ?? ''), '']}
                        labelFormatter={(label) => `Mês: ${label}`}
                      />
                      <Legend />
                      <Bar dataKey={anoAtual - 2} fill="#d1a89a" radius={[4, 4, 0, 0]} />
                      <Bar dataKey={anoAtual - 1} fill="#b8614a" radius={[4, 4, 0, 0]} />
                      <Bar dataKey={anoAtual} fill="#7c2d18" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </CardContent>
              </Card>

              {/* Tabela detalhada */}
              <Card>
                <CardHeader>
                  <CardTitle className="text-base">Detalhamento por Mês</CardTitle>
                </CardHeader>
                <CardContent>
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Mês</TableHead>
                        <TableHead className="text-right">{anoAtual - 2}</TableHead>
                        <TableHead className="text-right">{anoAtual - 1}</TableHead>
                        <TableHead className="text-right">{anoAtual}</TableHead>
                        <TableHead className="text-right">Var. ({anoAtual - 1}→{anoAtual})</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {MESES.map((m, i) => {
                        const v2 = somaVendasMes(todasVendas, anoAtual - 2, m.valor)
                        const v1 = somaVendasMes(todasVendas, anoAtual - 1, m.valor)
                        const v0 = somaVendasMes(todasVendas, anoAtual, m.valor)
                        const variacao = v1 > 0 ? ((v0 - v1) / v1) * 100 : null
                        return (
                          <TableRow key={m.valor}>
                            <TableCell className="font-medium">{MESES_FULL[i]}</TableCell>
                            <TableCell className="text-right text-gray-500">{v2 > 0 ? formatarMoeda(v2) : '—'}</TableCell>
                            <TableCell className="text-right text-gray-700">{v1 > 0 ? formatarMoeda(v1) : '—'}</TableCell>
                            <TableCell className="text-right font-semibold">{v0 > 0 ? formatarMoeda(v0) : '—'}</TableCell>
                            <TableCell className={`text-right text-sm font-medium ${
                              variacao === null ? 'text-gray-400' : variacao >= 0 ? 'text-green-700' : 'text-red-600'
                            }`}>
                              {variacao === null ? '—' : `${variacao >= 0 ? '+' : ''}${variacao.toFixed(1)}%`}
                            </TableCell>
                          </TableRow>
                        )
                      })}
                    </TableBody>
                    <tfoot>
                      <TableRow className="bg-gray-50 font-bold border-t-2">
                        <TableCell className="font-bold">Total Anual</TableCell>
                        {totalPorAno.map(({ ano: a, total }) => (
                          <TableCell key={a} className="text-right font-bold">{formatarMoeda(total)}</TableCell>
                        ))}
                        <TableCell className={`text-right font-bold text-sm ${
                          totalPorAno[1].total > 0 && ((totalPorAno[2].total - totalPorAno[1].total) / totalPorAno[1].total) >= 0
                            ? 'text-green-700' : 'text-red-600'
                        }`}>
                          {totalPorAno[1].total > 0
                            ? `${((totalPorAno[2].total - totalPorAno[1].total) / totalPorAno[1].total * 100) >= 0 ? '+' : ''}${((totalPorAno[2].total - totalPorAno[1].total) / totalPorAno[1].total * 100).toFixed(1)}%`
                            : '—'}
                        </TableCell>
                      </TableRow>
                    </tfoot>
                  </Table>
                </CardContent>
              </Card>
            </div>
          )}
          {/* ── ABA: Histórico ── */}
          {aba === 'historico' && (() => {
            if (carregandoHistorico) {
              return (
                <Card>
                  <CardContent className="pt-6">
                    <div className="space-y-3">
                      {Array.from({ length: 4 }).map((_, i) => (
                        <div key={i} className="h-10 bg-gray-100 rounded animate-pulse" />
                      ))}
                    </div>
                  </CardContent>
                </Card>
              )
            }

            if (historicoData.length === 0) {
              return (
                <Card>
                  <CardContent className="pt-8 pb-8 flex flex-col items-center gap-4 text-center">
                    <FileText className="w-12 h-12 text-gray-200" />
                    <div>
                      <p className="text-sm font-medium text-gray-700">Dados históricos não importados ainda</p>
                      <p className="text-xs text-gray-400 mt-1">Clique para importar faturamento mensal de 2019 a 2026 das planilhas de controle.</p>
                    </div>
                    {statusImport === 'idle' && (
                      <Button onClick={importarHistorico} className="gap-2">
                        <Upload className="w-4 h-4" />
                        Importar histórico (2019–2025)
                      </Button>
                    )}
                    {statusImport === 'importando' && (
                      <div className="w-full max-w-xs space-y-2">
                        <p className="text-sm text-gray-500">Importando... {progressoImport}%</p>
                        <div className="w-full bg-gray-100 rounded-full h-2">
                          <div className="bg-primary h-2 rounded-full transition-all" style={{ width: `${progressoImport}%` }} />
                        </div>
                      </div>
                    )}
                    {statusImport === 'concluido' && (
                      <div className="flex items-center gap-2 text-green-700">
                        <CheckCircle className="w-5 h-5" />
                        <span className="text-sm font-medium">Importado com sucesso!</span>
                      </div>
                    )}
                  </CardContent>
                </Card>
              )
            }

            const anos = [...new Set(historicoData.map((d) => d.ano))].sort()
            const totalPorAnoHist = anos.map((a) => ({
              ano: a,
              total: historicoData.filter((d) => d.ano === a).reduce((s, d) => s + d.total, 0),
            }))

            const graficoDados = MESES.map((m) => {
              const entry: Record<string, number | string> = { mes: m.label }
              anos.forEach((a) => {
                const reg = historicoData.find((d) => d.ano === a && d.mes === m.valor)
                entry[String(a)] = reg ? reg.total : 0
              })
              return entry
            })

            const CORES = ['#e8c9c0', '#d4a090', '#c07860', '#a85a40', '#8c3e28', '#701e10', '#4a0e04']

            return (
              <div className="space-y-6">
                {/* Cards totais por ano */}
                <div className="grid grid-cols-3 md:grid-cols-4 gap-3">
                  {totalPorAnoHist.map(({ ano: a, total }, idx) => {
                    const anterior = totalPorAnoHist[idx - 1]?.total ?? 0
                    const diff = anterior > 0 ? ((total - anterior) / anterior) * 100 : null
                    return (
                      <Card key={a}>
                        <CardContent className="pt-4">
                          <p className="text-sm text-gray-500">{a}</p>
                          <p className="text-xl font-bold text-gray-900 mt-1">{formatarMoeda(total)}</p>
                          {diff !== null && (
                            <p className={`text-xs mt-0.5 flex items-center gap-1 ${diff >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                              {diff >= 0 ? <TrendingUp className="w-3 h-3" /> : <TrendingDown className="w-3 h-3" />}
                              {diff >= 0 ? '+' : ''}{diff.toFixed(1)}% vs {a - 1}
                            </p>
                          )}
                        </CardContent>
                      </Card>
                    )
                  })}
                </div>

                {/* Gráfico */}
                <Card>
                  <CardHeader>
                    <CardTitle className="text-base">Faturamento Mensal por Ano</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <ResponsiveContainer width="100%" height={320}>
                      <BarChart data={graficoDados} margin={{ top: 5, right: 10, left: 10, bottom: 5 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                        <XAxis dataKey="mes" tick={{ fontSize: 12 }} />
                        <YAxis
                          tick={{ fontSize: 11 }}
                          tickFormatter={(v) => `R$${(v / 1000).toFixed(0)}k`}
                          width={60}
                        />
                        <Tooltip
                          formatter={(value) => [typeof value === 'number' ? formatarMoeda(value) : String(value ?? ''), '']}
                          labelFormatter={(label) => `Mês: ${label}`}
                        />
                        <Legend />
                        {anos.map((a, idx) => (
                          <Bar key={a} dataKey={String(a)} fill={CORES[idx % CORES.length]} radius={[3, 3, 0, 0]} />
                        ))}
                      </BarChart>
                    </ResponsiveContainer>
                  </CardContent>
                </Card>

                {/* Tabela detalhada */}
                <Card>
                  <CardHeader>
                    <CardTitle className="text-base">Detalhamento por Mês</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="overflow-x-auto">
                      <Table>
                        <TableHeader>
                          <TableRow>
                            <TableHead>Mês</TableHead>
                            {anos.map((a) => (
                              <TableHead key={a} className="text-right">{a}</TableHead>
                            ))}
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {MESES.map((m, i) => (
                            <TableRow key={m.valor}>
                              <TableCell className="font-medium">{MESES_FULL[i]}</TableCell>
                              {anos.map((a) => {
                                const reg = historicoData.find((d) => d.ano === a && d.mes === m.valor)
                                return (
                                  <TableCell key={a} className="text-right text-sm">
                                    {reg && reg.total > 0 ? formatarMoeda(reg.total) : <span className="text-gray-300">—</span>}
                                  </TableCell>
                                )
                              })}
                            </TableRow>
                          ))}
                        </TableBody>
                        <tfoot>
                          <TableRow className="bg-gray-50 border-t-2 font-bold">
                            <TableCell className="font-bold">Total Anual</TableCell>
                            {totalPorAnoHist.map(({ ano: a, total }) => (
                              <TableCell key={a} className="text-right font-bold">{formatarMoeda(total)}</TableCell>
                            ))}
                          </TableRow>
                        </tfoot>
                      </Table>
                    </div>
                  </CardContent>
                </Card>
              </div>
            )
          })()}
        </>
      )}
    </div>
  )
}
