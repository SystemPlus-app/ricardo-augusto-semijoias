'use client'

import { useEffect, useState } from 'react'
import { Printer, FileText, TrendingUp, TrendingDown, Upload, CheckCircle, History, ChevronLeft, ChevronRight } from 'lucide-react'
import { toast } from 'sonner'
import { Timestamp } from 'firebase/firestore'
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer,
} from 'recharts'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Button } from '@/components/ui/button'
import { buscarVendas, buscarVendasPorIntervalo } from '@/lib/services/vendas'
import { buscarDespesasPorPeriodo } from '@/lib/services/despesas'
import { buscarFaturamentoHistorico, salvarFaturamentoHistorico, type FaturamentoHistorico } from '@/lib/services/faturamento_historico'
import { formatarMoeda, labelFormaPagamento } from '@/lib/utils'
import type { Venda } from '@/types'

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

// Dados extraídos das planilhas de controle (2019–2026)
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
const ANOS_HISTORICOS = DADOS_HISTORICOS.map(d => d.ano)

function getFaturamentoHistorico(ano: number, mes: number): number {
  const linha = DADOS_HISTORICOS.find(d => d.ano === ano)
  return linha ? (linha.meses[mes - 1] ?? 0) : 0
}

type Aba = 'dia' | 'resumo' | 'comparativo'

// Todos os tipos de pagamento que somam no faturamento (exceto controle)
const FORMAS_FATURAMENTO = [
  'dinheiro', 'getnet_recebido', 'rede_recebido', 'pixnet_recebido', 'cielo_recebido', 'pix', 'marcado',
  // legado
  'getnet', 'rede', 'pixnet', 'cielo',
]

function toDateStr(d: Date) { return d.toISOString().slice(0, 10) }
function parseLocalDate(s: string): Date { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d) }

export default function RelatoriosPage() {
  const hoje = toDateStr(new Date())
  const [todasVendas, setTodasVendas] = useState<Venda[]>([])
  const [carregando, setCarregando] = useState(true)
  const [aba, setAba] = useState<Aba>('resumo')
  const [mes, setMes] = useState(new Date().getMonth() + 1)
  const [ano, setAno] = useState(anoAtual)
  // Aba Dia
  const [diaStr, setDiaStr] = useState(hoje)
  const [vendasDia, setVendasDia] = useState<Venda[]>([])
  const [carregandoDia, setCarregandoDia] = useState(false)
  const [totalDespesas, setTotalDespesas] = useState(0)
  const [carregandoDespesas, setCarregandoDespesas] = useState(false)
  const [historicoData, setHistoricoData] = useState<FaturamentoHistorico[]>([])
  const [vendasAnoAtual, setVendasAnoAtual] = useState<Venda[]>([])
  const [carregandoHistorico, setCarregandoHistorico] = useState(false)
  const [statusImport, setStatusImport] = useState<'idle' | 'importando' | 'concluido'>('idle')
  const [progressoImport, setProgressoImport] = useState(0)

  useEffect(() => {
    buscarVendas(1000)
      .then(setTodasVendas)
      .catch(() => toast.error('Não foi possível carregar vendas.'))
      .finally(() => setCarregando(false))
  }, [])

  // Carrega histórico ao entrar na aba comparativo
  useEffect(() => {
    if (aba !== 'comparativo') return
    if (historicoData.length > 0 && vendasAnoAtual.length > 0) return
    setCarregandoHistorico(true)
    const inicioAno = new Date(anoAtual, 0, 1)
    const fimAno = new Date(anoAtual, 11, 31, 23, 59, 59, 999)
    Promise.all([
      buscarFaturamentoHistorico().catch(() => []),
      buscarVendasPorIntervalo(inicioAno, fimAno).catch(() => []),
    ])
      .then(([historico, vendas]) => {
        setHistoricoData(historico)
        setVendasAnoAtual(vendas)
      })
      .finally(() => setCarregandoHistorico(false))
  }, [aba, historicoData.length, vendasAnoAtual.length])

  // Carrega vendas do dia selecionado
  useEffect(() => {
    if (aba !== 'dia') return
    setCarregandoDia(true)
    const inicio = parseLocalDate(diaStr)
    const fim = new Date(inicio)
    fim.setHours(23, 59, 59, 999)
    buscarVendasPorIntervalo(inicio, fim)
      .then(setVendasDia)
      .catch(() => setVendasDia([]))
      .finally(() => setCarregandoDia(false))
  }, [aba, diaStr])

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

  // Faturamento: Firebase tem prioridade; se não tiver, usa planilha
  const totalFaturadoFirebase = vendasMes.reduce((s, v) => s + v.total, 0)
  const faturamentoPlanilha = getFaturamentoHistorico(ano, mes)
  const usandoPlanilha = totalFaturadoFirebase === 0 && faturamentoPlanilha > 0
  const totalFaturado = usandoPlanilha ? faturamentoPlanilha : totalFaturadoFirebase

  const nVendas = vendasMes.length
  const ticketMedio = nVendas > 0 ? totalFaturadoFirebase / nVendas : 0
  const lucroLiquido = totalFaturado - totalDespesas

  const porForma = FORMAS_FATURAMENTO
    .map((tipo) => ({
      tipo,
      total: vendasMes.reduce(
        (s, v) => s + v.formasPagamento.filter((fp) => fp.tipo === tipo).reduce((a, fp) => a + fp.valor, 0),
        0
      ),
    }))
    .filter((f) => f.total > 0)

  async function importarHistorico() {
    setStatusImport('importando')
    setProgressoImport(0)
    let count = 0
    for (const { ano: a, meses } of DADOS_HISTORICOS) {
      for (let i = 0; i < meses.length; i++) {
        if (meses[i] > 0) {
          await salvarFaturamentoHistorico(a, i + 1, meses[i])
          count++
          setProgressoImport(Math.round((count / TOTAL_REGISTROS) * 100))
        }
      }
    }
    setStatusImport('concluido')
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
          <p className="text-sm text-gray-500 mt-1">Resumo do mês e comparativo histórico de faturamento</p>
        </div>
        <Button variant="outline" className="gap-2 no-print" onClick={() => window.print()}>
          <Printer className="w-4 h-4" />
          Imprimir
        </Button>
      </div>

      {/* Tabs */}
      <div className="flex gap-2 flex-wrap no-print">
        <button className={tabStyle('dia')} onClick={() => setAba('dia')}>
          Resumo do Dia
        </button>
        <button className={tabStyle('resumo')} onClick={() => setAba('resumo')}>
          Resumo do Mês
        </button>
        <button className={tabStyle('comparativo')} onClick={() => setAba('comparativo')}>
          Comparativo Anual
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
          {/* ── ABA: Resumo do Dia ── */}
          {aba === 'dia' && (
            <div className="space-y-4">
              {/* Seletor do dia */}
              <Card className="no-print">
                <CardContent className="pt-4">
                  <div className="flex items-center gap-3 flex-wrap">
                    <button
                      onClick={() => { const d = parseLocalDate(diaStr); d.setDate(d.getDate() - 1); setDiaStr(toDateStr(d)) }}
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
                      onClick={() => { const d = parseLocalDate(diaStr); d.setDate(d.getDate() + 1); setDiaStr(toDateStr(d)) }}
                      disabled={diaStr >= hoje}
                      className="p-1.5 rounded-lg border hover:bg-accent transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
                    >
                      <ChevronRight className="w-4 h-4" />
                    </button>
                    {diaStr !== hoje && (
                      <button onClick={() => setDiaStr(hoje)} className="text-sm text-primary underline underline-offset-2">
                        Hoje
                      </button>
                    )}
                  </div>
                </CardContent>
              </Card>

              <p className="text-lg font-semibold text-gray-700">
                Resumo — {parseLocalDate(diaStr).toLocaleDateString('pt-BR', { weekday: 'long', day: '2-digit', month: 'long', year: 'numeric' })}
              </p>

              {carregandoDia ? (
                <div className="space-y-3">
                  {Array.from({ length: 3 }).map((_, i) => (
                    <div key={i} className="h-10 bg-gray-100 rounded animate-pulse" />
                  ))}
                </div>
              ) : (() => {
                const ativas = vendasDia.filter(v => v.status === 'ativa')
                const faturamentoDia = ativas.reduce((s, v) => s + v.total, 0)
                const ticketMedioDia = ativas.length > 0 ? faturamentoDia / ativas.length : 0
                return (
                  <div className="space-y-4">
                    {/* Cards */}
                    <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
                      <Card>
                        <CardContent className="pt-4">
                          <p className="text-sm text-gray-500">Faturamento</p>
                          <p className="text-2xl font-bold text-gray-900 mt-1">{formatarMoeda(faturamentoDia)}</p>
                          <p className="text-xs text-gray-400 mt-0.5">{ativas.length} vendas ativas</p>
                        </CardContent>
                      </Card>
                      <Card>
                        <CardContent className="pt-4">
                          <p className="text-sm text-gray-500">Ticket Médio</p>
                          <p className="text-2xl font-bold text-gray-900 mt-1">{formatarMoeda(ticketMedioDia)}</p>
                        </CardContent>
                      </Card>
                      <Card>
                        <CardContent className="pt-4">
                          <p className="text-sm text-gray-500">Canceladas</p>
                          <p className="text-2xl font-bold text-gray-900 mt-1">{vendasDia.length - ativas.length}</p>
                        </CardContent>
                      </Card>
                    </div>

                    {/* Lista de vendas */}
                    {vendasDia.length === 0 ? (
                      <Card>
                        <CardContent className="pt-8 pb-8 text-center text-gray-400">
                          <p className="text-sm">Nenhuma venda neste dia</p>
                        </CardContent>
                      </Card>
                    ) : (
                      <Card>
                        <CardHeader className="pb-2">
                          <CardTitle className="text-base">Vendas do dia</CardTitle>
                        </CardHeader>
                        <CardContent>
                          <Table>
                            <TableHeader>
                              <TableRow>
                                <TableHead>Hora</TableHead>
                                <TableHead>Cliente</TableHead>
                                <TableHead>Total</TableHead>
                                <TableHead>Pagamento(s)</TableHead>
                                <TableHead>Status</TableHead>
                              </TableRow>
                            </TableHeader>
                            <TableBody>
                              {vendasDia.map(v => (
                                <TableRow key={v.id}>
                                  <TableCell className="text-sm text-gray-600 whitespace-nowrap">
                                    {v.criadaEm.toDate().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}
                                  </TableCell>
                                  <TableCell className="font-medium">
                                    {v.clienteNome ?? <span className="text-gray-400 italic">Balcão</span>}
                                  </TableCell>
                                  <TableCell className="font-semibold">
                                    <span className={v.status === 'cancelada' ? 'line-through text-gray-400' : ''}>
                                      {formatarMoeda(v.total)}
                                    </span>
                                  </TableCell>
                                  <TableCell>
                                    <div className="flex flex-wrap gap-1">
                                      {v.formasPagamento.map((fp, idx) => (
                                        <span key={idx} className="text-xs text-gray-600">
                                          {labelFormaPagamento(fp.tipo)}
                                        </span>
                                      ))}
                                    </div>
                                  </TableCell>
                                  <TableCell>
                                    {v.status === 'ativa' ? (
                                      <span className="inline-flex items-center rounded-full bg-green-100 text-green-800 border border-green-200 px-2 py-0.5 text-xs font-medium">Ativa</span>
                                    ) : (
                                      <span className="inline-flex items-center rounded-full bg-red-100 text-red-700 border border-red-200 px-2 py-0.5 text-xs font-medium">Cancelada</span>
                                    )}
                                  </TableCell>
                                </TableRow>
                              ))}
                            </TableBody>
                            <tfoot>
                              <TableRow className="bg-gray-50 border-t-2 font-bold">
                                <TableCell colSpan={2}>Total</TableCell>
                                <TableCell className="font-bold">{formatarMoeda(faturamentoDia)}</TableCell>
                                <TableCell colSpan={2} />
                              </TableRow>
                            </tfoot>
                          </Table>
                        </CardContent>
                      </Card>
                    )}
                  </div>
                )
              })()}
            </div>
          )}

          {/* ── ABA: Resumo do Mês ── */}
          {aba === 'resumo' && (
            <div className="space-y-4">
              {/* Filtro — anos de 2019 até atual */}
              <Card className="no-print">
                <CardContent className="pt-4">
                  <div className="flex gap-3 flex-wrap items-center">
                    <div className="w-44">
                      <Select value={String(mes)} onValueChange={(v) => setMes(Number(v))}>
                        <SelectTrigger><SelectValue>{MESES_FULL[mes - 1]}</SelectValue></SelectTrigger>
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
                          {ANOS_HISTORICOS.map((a) => (
                            <SelectItem key={a} value={String(a)}>{a}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    {usandoPlanilha && (
                      <span className="flex items-center gap-1 text-xs text-amber-700 bg-amber-50 border border-amber-200 px-2.5 py-1 rounded-full">
                        <History className="w-3 h-3" />
                        Dados da planilha de controle
                      </span>
                    )}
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
                    {!usandoPlanilha && (
                      <p className="text-xs text-gray-400 mt-0.5">{nVendas} vendas ativas</p>
                    )}
                    {usandoPlanilha && (
                      <p className="text-xs text-amber-600 mt-0.5">planilha de controle</p>
                    )}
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
                    <p className="text-2xl font-bold text-gray-900 mt-1">
                      {usandoPlanilha ? '—' : formatarMoeda(ticketMedio)}
                    </p>
                    {usandoPlanilha && (
                      <p className="text-xs text-gray-400 mt-0.5">sem detalhe na planilha</p>
                    )}
                  </CardContent>
                </Card>
              </div>

              {/* Comparativo mês anterior */}
              {(() => {
                const mesAnterior = mes === 1 ? 12 : mes - 1
                const anoAnterior = mes === 1 ? ano - 1 : ano
                const fatAnteriorFirebase = todasVendas
                  .filter(v => {
                    const d = v.criadaEm.toDate()
                    return d.getFullYear() === anoAnterior && d.getMonth() + 1 === mesAnterior && v.status === 'ativa'
                  })
                  .reduce((s, v) => s + v.total, 0)
                const fatAnteriorPlanilha = getFaturamentoHistorico(anoAnterior, mesAnterior)
                const fatAnterior = fatAnteriorFirebase > 0 ? fatAnteriorFirebase : fatAnteriorPlanilha
                if (fatAnterior === 0 || totalFaturado === 0) return null
                const variacao = ((totalFaturado - fatAnterior) / fatAnterior) * 100
                const nomeMesAnterior = MESES_FULL[mesAnterior - 1]
                return (
                  <div className={`flex items-center gap-2 rounded-xl border px-4 py-3 text-sm ${variacao >= 0 ? 'border-green-200 bg-green-50' : 'border-red-200 bg-red-50'}`}>
                    {variacao >= 0
                      ? <TrendingUp className="w-4 h-4 text-green-600 shrink-0" />
                      : <TrendingDown className="w-4 h-4 text-red-600 shrink-0" />}
                    <span className={variacao >= 0 ? 'text-green-800' : 'text-red-800'}>
                      <span className="font-semibold">{variacao >= 0 ? '+' : ''}{variacao.toFixed(1)}%</span>
                      {' '}vs {nomeMesAnterior} ({formatarMoeda(fatAnterior)})
                    </span>
                  </div>
                )
              })()}

              {/* Por forma de pagamento — só quando há dados Firebase */}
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
                              {totalFaturadoFirebase > 0 ? ((total / totalFaturadoFirebase) * 100).toFixed(1) : '0'}%
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </CardContent>
                </Card>
              )}

              {/* Faturamento histórico do mesmo mês em anos anteriores */}
              {(() => {
                const historico = ANOS_HISTORICOS
                  .filter(a => a < ano)
                  .map(a => ({ ano: a, valor: getFaturamentoHistorico(a, mes) }))
                  .filter(r => r.valor > 0)
                  .reverse()
                  .slice(0, 5)
                if (historico.length === 0) return null
                return (
                  <Card>
                    <CardHeader className="pb-2">
                      <CardTitle className="text-base flex items-center gap-2">
                        <History className="w-4 h-4 text-gray-400" />
                        {nomeMes} em anos anteriores
                      </CardTitle>
                    </CardHeader>
                    <CardContent>
                      <Table>
                        <TableHeader>
                          <TableRow>
                            <TableHead>Ano</TableHead>
                            <TableHead className="text-right">Faturamento</TableHead>
                            <TableHead className="text-right">Var. vs ano seguinte</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {historico.map((r, idx) => {
                            const proximo = idx === 0 ? totalFaturado : historico[idx - 1].valor
                            const variacao = proximo > 0 && r.valor > 0
                              ? ((proximo - r.valor) / r.valor) * 100
                              : null
                            return (
                              <TableRow key={r.ano}>
                                <TableCell className="font-medium">{r.ano}</TableCell>
                                <TableCell className="text-right">{formatarMoeda(r.valor)}</TableCell>
                                <TableCell className={`text-right text-sm font-medium ${
                                  variacao === null ? 'text-gray-400' : variacao >= 0 ? 'text-green-700' : 'text-red-600'
                                }`}>
                                  {variacao === null ? '—' : `${variacao >= 0 ? '+' : ''}${variacao.toFixed(1)}%`}
                                </TableCell>
                              </TableRow>
                            )
                          })}
                        </TableBody>
                      </Table>
                    </CardContent>
                  </Card>
                )
              })()}
            </div>
          )}

          {/* ── ABA: Comparativo Anual (antigo Histórico 2019–2025) ── */}
          {aba === 'comparativo' && (() => {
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

            if (historicoData.length === 0 && vendasAnoAtual.length === 0) {
              return (
                <Card>
                  <CardContent className="pt-8 pb-8 flex flex-col items-center gap-4 text-center">
                    <FileText className="w-12 h-12 text-gray-200" />
                    <div>
                      <p className="text-sm font-medium text-gray-700">Dados históricos não importados ainda</p>
                      <p className="text-xs text-gray-400 mt-1">
                        Clique para importar faturamento mensal de 2019 a 2026 das planilhas de controle.
                      </p>
                    </div>
                    {statusImport === 'idle' && (
                      <Button onClick={importarHistorico} className="gap-2">
                        <Upload className="w-4 h-4" />
                        Importar histórico (2019–2026)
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

            const totaisAnoAtual = vendasAnoAtual
              .filter((v) => v.status === 'ativa')
              .reduce<Record<number, number>>((acc, v) => {
                const d = v.criadaEm.toDate()
                const mesVenda = d.getMonth() + 1
                acc[mesVenda] = (acc[mesVenda] ?? 0) + v.total
                return acc
              }, {})

            const historicoComAtual = historicoData.filter((d) => !(d.ano === anoAtual && (totaisAnoAtual[d.mes] ?? 0) > 0))
            Object.entries(totaisAnoAtual).forEach(([mesVenda, total]) => {
              if (total <= 0) return
              historicoComAtual.push({
                id: `${anoAtual}_${String(mesVenda).padStart(2, '0')}_vendas`,
                ano: anoAtual,
                mes: Number(mesVenda),
                total,
                importadoEm: Timestamp.now(),
              })
            })

            const anos = [...new Set(historicoComAtual.map((d) => d.ano))].sort()
            const totalPorAnoHist = anos.map((a) => ({
              ano: a,
              total: historicoComAtual.filter((d) => d.ano === a).reduce((s, d) => s + d.total, 0),
            }))

            const graficoDados = MESES.map((m) => {
              const entry: Record<string, number | string> = { mes: m.label }
              anos.forEach((a) => {
                const reg = historicoComAtual.find((d) => d.ano === a && d.mes === m.valor)
                entry[String(a)] = reg ? reg.total : 0
              })
              return entry
            })

            const CORES = ['#e8c9c0', '#d4a090', '#c07860', '#a85a40', '#8c3e28', '#701e10', '#4a0e04', '#2a0602']

            return (
              <div className="space-y-6">
                {/* Cards totais por ano */}
                <div className="grid grid-cols-3 md:grid-cols-4 gap-3">
                  {totalPorAnoHist.map(({ ano: a, total }, idx) => {
                    const anterior = totalPorAnoHist[idx - 1]?.total ?? 0
                    const diff = anterior > 0 ? ((total - anterior) / anterior) * 100 : null
                    return (
                      <Card key={a} className={a === anoAtual ? 'border-primary/30' : ''}>
                        <CardContent className="pt-4">
                          <p className="text-sm text-gray-500">{a}</p>
                          <p className={`text-xl font-bold mt-1 ${a === anoAtual ? 'text-primary' : 'text-gray-900'}`}>
                            {formatarMoeda(total)}
                          </p>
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
                    <CardTitle className="text-base">Faturamento Mensal por Ano (2019–{anoAtual})</CardTitle>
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
                                const reg = historicoComAtual.find((d) => d.ano === a && d.mes === m.valor)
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
