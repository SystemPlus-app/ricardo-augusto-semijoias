'use client'

import { useEffect, useState } from 'react'
import { Target, TrendingUp, TrendingDown, Plus, Pencil, Loader2, AlertCircle } from 'lucide-react'
import {
  RadialBarChart,
  RadialBar,
  ResponsiveContainer,
  Tooltip,
} from 'recharts'
import { toast } from 'sonner'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog'
import { buscarVendas } from '@/lib/services/vendas'
import { buscarVendedoras } from '@/lib/services/vendedoras'
import { buscarDespesasPorPeriodo } from '@/lib/services/despesas'
import { formatarMoeda } from '@/lib/utils'
import type { Venda, Vendedora } from '@/types'

const MESES_FULL = [
  'Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho',
  'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro',
]

const anoAtual = new Date().getFullYear()
const ANOS = [anoAtual - 1, anoAtual, anoAtual + 1]
const STORAGE_KEY = 'ra_metas'

interface Meta {
  anoMes: string    // "2025-01"
  metaFaturamento: number
  metaVendas: number
}

function carregarMetas(): Record<string, Meta> {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}')
  } catch {
    return {}
  }
}

function salvarMetas(metas: Record<string, Meta>) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(metas))
}

export default function MetasPage() {
  const hoje = new Date()
  const [mes, setMes] = useState(hoje.getMonth() + 1)
  const [ano, setAno] = useState(anoAtual)
  const [vendas, setVendas] = useState<Venda[]>([])
  const [vendedoras, setVendedoras] = useState<Vendedora[]>([])
  const [totalDespesas, setTotalDespesas] = useState(0)
  const [carregando, setCarregando] = useState(true)
  const [metas, setMetas] = useState<Record<string, Meta>>({})

  // Dialog meta
  const [dialogMeta, setDialogMeta] = useState(false)
  const [metaFatStr, setMetaFatStr] = useState('')
  const [metaVendasStr, setMetaVendasStr] = useState('')
  const [salvandoMeta, setSalvandoMeta] = useState(false)

  const anoMes = `${ano}-${String(mes).padStart(2, '0')}`
  const metaAtual = metas[anoMes]

  useEffect(() => {
    setMetas(carregarMetas())
    buscarVendas(1000).then(setVendas).finally(() => setCarregando(false))
    buscarVendedoras().then(setVendedoras).catch(() => {})
  }, [])

  useEffect(() => {
    buscarDespesasPorPeriodo(anoMes)
      .then((list) => setTotalDespesas(list.reduce((s, d) => s + d.valor, 0)))
      .catch(() => setTotalDespesas(0))
  }, [anoMes])

  const vendasMes = vendas.filter((v) => {
    const d = v.criadaEm.toDate()
    return d.getFullYear() === ano && d.getMonth() + 1 === mes && v.status === 'ativa'
  })

  const faturamentoAtual = vendasMes.reduce((s, v) => s + v.total, 0)
  const nVendasAtual = vendasMes.length
  const ticketMedio = nVendasAtual > 0 ? faturamentoAtual / nVendasAtual : 0
  const lucroLiquido = faturamentoAtual - totalDespesas

  const percFaturamento = metaAtual?.metaFaturamento
    ? Math.min((faturamentoAtual / metaAtual.metaFaturamento) * 100, 100)
    : null
  const percVendas = metaAtual?.metaVendas
    ? Math.min((nVendasAtual / metaAtual.metaVendas) * 100, 100)
    : null

  // Por vendedora
  const porVendedora = vendasMes.reduce(
    (acc, v) => {
      const nome = v.vendedor || 'N/D'
      if (!acc[nome]) acc[nome] = { vendas: 0, total: 0 }
      acc[nome].vendas++
      acc[nome].total += v.total
      return acc
    },
    {} as Record<string, { vendas: number; total: number }>
  )
  const rankingVendedoras = Object.entries(porVendedora).sort(([, a], [, b]) => b.total - a.total)

  function abrirDialogMeta() {
    setMetaFatStr(metaAtual ? String(metaAtual.metaFaturamento) : '')
    setMetaVendasStr(metaAtual ? String(metaAtual.metaVendas) : '')
    setDialogMeta(true)
  }

  function handleSalvarMeta() {
    const fat = parseFloat(metaFatStr.replace(',', '.'))
    const nv = parseInt(metaVendasStr)
    if (isNaN(fat) || fat <= 0 || isNaN(nv) || nv <= 0) {
      toast.error('Informe valores válidos')
      return
    }
    setSalvandoMeta(true)
    const novas = { ...metas, [anoMes]: { anoMes, metaFaturamento: fat, metaVendas: nv } }
    salvarMetas(novas)
    setMetas(novas)
    toast.success('Meta salva com sucesso')
    setDialogMeta(false)
    setSalvandoMeta(false)
  }

  const nomeMes = MESES_FULL[mes - 1]

  // Dados do gráfico radial
  const radialData = percFaturamento !== null ? [
    { name: 'Meta', value: percFaturamento, fill: '#7c2d18' },
  ] : []

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between flex-wrap gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Metas e Performance</h1>
          <p className="text-sm text-gray-500 mt-1">Acompanhe o desempenho da loja por mês</p>
        </div>
        <Button onClick={abrirDialogMeta} className="gap-2">
          {metaAtual ? <Pencil className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
          {metaAtual ? 'Editar Meta' : 'Definir Meta'}
        </Button>
      </div>

      {/* Filtro */}
      <Card>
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

      {carregando ? (
        <div className="space-y-3">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="h-24 bg-gray-100 rounded-xl animate-pulse" />
          ))}
        </div>
      ) : (
        <>
          <p className="text-base font-semibold text-gray-700">{nomeMes} {ano}</p>

          {/* KPIs principais */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <Card>
              <CardContent className="pt-4">
                <p className="text-sm text-gray-500">Faturamento</p>
                <p className="text-2xl font-bold text-gray-900 mt-1">{formatarMoeda(faturamentoAtual)}</p>
                {metaAtual && (
                  <p className="text-xs text-gray-400 mt-0.5">
                    meta: {formatarMoeda(metaAtual.metaFaturamento)}
                  </p>
                )}
              </CardContent>
            </Card>
            <Card>
              <CardContent className="pt-4">
                <p className="text-sm text-gray-500">Nº de Vendas</p>
                <p className="text-2xl font-bold text-gray-900 mt-1">{nVendasAtual}</p>
                {metaAtual && (
                  <p className="text-xs text-gray-400 mt-0.5">meta: {metaAtual.metaVendas}</p>
                )}
              </CardContent>
            </Card>
            <Card>
              <CardContent className="pt-4">
                <p className="text-sm text-gray-500">Ticket Médio</p>
                <p className="text-2xl font-bold text-gray-900 mt-1">{formatarMoeda(ticketMedio)}</p>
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
          </div>

          {/* Gauge de metas */}
          {metaAtual ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Meta de faturamento */}
              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-base flex items-center gap-2">
                    <Target className="w-4 h-4" />
                    Meta de Faturamento
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="flex items-center gap-6">
                    <div className="w-32 h-32">
                      <ResponsiveContainer width="100%" height="100%">
                        <RadialBarChart
                          cx="50%" cy="50%" innerRadius="60%" outerRadius="90%"
                          startAngle={90} endAngle={-270}
                          data={[{ value: percFaturamento ?? 0, fill: percFaturamento !== null && percFaturamento >= 100 ? '#16a34a' : '#7c2d18' }]}
                        >
                          <RadialBar dataKey="value" cornerRadius={6} background={{ fill: '#f1f5f9' }} />
                        </RadialBarChart>
                      </ResponsiveContainer>
                    </div>
                    <div>
                      <p className="text-3xl font-bold text-gray-900">
                        {percFaturamento?.toFixed(0)}%
                      </p>
                      <p className="text-sm text-gray-500 mt-1">
                        {formatarMoeda(faturamentoAtual)}
                      </p>
                      <p className="text-xs text-gray-400">
                        de {formatarMoeda(metaAtual.metaFaturamento)}
                      </p>
                      {percFaturamento !== null && percFaturamento < 100 && (
                        <p className="text-xs text-orange-600 mt-1">
                          Faltam {formatarMoeda(metaAtual.metaFaturamento - faturamentoAtual)}
                        </p>
                      )}
                      {percFaturamento !== null && percFaturamento >= 100 && (
                        <p className="text-xs text-green-600 mt-1 font-semibold">✓ Meta atingida!</p>
                      )}
                    </div>
                  </div>
                </CardContent>
              </Card>

              {/* Meta de vendas */}
              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-base flex items-center gap-2">
                    <Target className="w-4 h-4" />
                    Meta de Número de Vendas
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="flex items-center gap-6">
                    <div className="w-32 h-32">
                      <ResponsiveContainer width="100%" height="100%">
                        <RadialBarChart
                          cx="50%" cy="50%" innerRadius="60%" outerRadius="90%"
                          startAngle={90} endAngle={-270}
                          data={[{ value: percVendas ?? 0, fill: percVendas !== null && percVendas >= 100 ? '#16a34a' : '#b8614a' }]}
                        >
                          <RadialBar dataKey="value" cornerRadius={6} background={{ fill: '#f1f5f9' }} />
                        </RadialBarChart>
                      </ResponsiveContainer>
                    </div>
                    <div>
                      <p className="text-3xl font-bold text-gray-900">
                        {percVendas?.toFixed(0)}%
                      </p>
                      <p className="text-sm text-gray-500 mt-1">
                        {nVendasAtual} vendas
                      </p>
                      <p className="text-xs text-gray-400">
                        de {metaAtual.metaVendas}
                      </p>
                      {percVendas !== null && percVendas < 100 && (
                        <p className="text-xs text-orange-600 mt-1">
                          Faltam {metaAtual.metaVendas - nVendasAtual} vendas
                        </p>
                      )}
                      {percVendas !== null && percVendas >= 100 && (
                        <p className="text-xs text-green-600 mt-1 font-semibold">✓ Meta atingida!</p>
                      )}
                    </div>
                  </div>
                </CardContent>
              </Card>
            </div>
          ) : (
            <div className="flex items-center gap-3 rounded-lg bg-amber-50 border border-amber-200 px-4 py-3">
              <AlertCircle className="w-4 h-4 text-amber-600 shrink-0" />
              <p className="text-sm text-amber-800">
                Nenhuma meta definida para {nomeMes} {ano}.{' '}
                <button onClick={abrirDialogMeta} className="font-semibold underline hover:no-underline">
                  Definir agora
                </button>
              </p>
            </div>
          )}

          {/* Ranking de vendedoras */}
          {rankingVendedoras.length > 0 && (
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-base">Performance por Vendedora</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                {rankingVendedoras.map(([nome, dados], i) => {
                  const perc = faturamentoAtual > 0 ? (dados.total / faturamentoAtual) * 100 : 0
                  return (
                    <div key={nome}>
                      <div className="flex items-center justify-between mb-1">
                        <div className="flex items-center gap-2">
                          <span className="text-xs text-gray-400 w-5">{i + 1}º</span>
                          <span className="text-sm font-medium">{nome}</span>
                        </div>
                        <div className="text-right">
                          <span className="text-sm font-semibold">{formatarMoeda(dados.total)}</span>
                          <span className="text-xs text-gray-400 ml-2">({dados.vendas} vendas)</span>
                        </div>
                      </div>
                      <div className="h-2 bg-gray-100 rounded-full overflow-hidden">
                        <div
                          className="h-full rounded-full transition-all"
                          style={{
                            width: `${perc}%`,
                            background: i === 0 ? '#7c2d18' : i === 1 ? '#b8614a' : '#d4906a',
                          }}
                        />
                      </div>
                      <p className="text-xs text-gray-400 mt-0.5">
                        {perc.toFixed(1)}% do total · comissão: {formatarMoeda(dados.total * 0.05)}
                      </p>
                    </div>
                  )
                })}
              </CardContent>
            </Card>
          )}
        </>
      )}

      {/* Dialog de meta */}
      <Dialog open={dialogMeta} onOpenChange={(open) => !open && setDialogMeta(false)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {metaAtual ? 'Editar Meta' : 'Definir Meta'} — {nomeMes} {ano}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-1.5">
              <Label>Meta de Faturamento (R$)</Label>
              <div className="relative">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500 text-sm">R$</span>
                <Input
                  type="number"
                  step="100"
                  min="0"
                  value={metaFatStr}
                  onChange={(e) => setMetaFatStr(e.target.value)}
                  placeholder="Ex: 10000"
                  className="h-10 pl-9"
                />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label>Meta de Número de Vendas</Label>
              <Input
                type="number"
                min="1"
                value={metaVendasStr}
                onChange={(e) => setMetaVendasStr(e.target.value)}
                placeholder="Ex: 30"
                className="h-10"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogMeta(false)}>Cancelar</Button>
            <Button onClick={handleSalvarMeta} disabled={salvandoMeta} className="gap-2">
              {salvandoMeta && <Loader2 className="w-4 h-4 animate-spin" />}
              Salvar Meta
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
