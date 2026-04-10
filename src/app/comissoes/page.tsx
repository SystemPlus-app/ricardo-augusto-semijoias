'use client'

import { useEffect, useState } from 'react'
import { TrendingUp, Plus, Trash2, AlertCircle, Info, Pencil, Check, X, Download, Loader2 } from 'lucide-react'
import { toast } from 'sonner'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from '@/components/ui/table'
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select'
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { buscarVendedoras } from '@/lib/services/vendedoras'
import {
  escutarComissoesManuais,
  criarComissaoManual,
  atualizarComissaoManual,
  excluirComissaoManual,
} from '@/lib/services/comissoes_manuais'
import { formatarMoeda } from '@/lib/utils'
import { exportToExcel, type ColumnConfig } from '@/lib/utils/exportExcel'
import type { Vendedora, ComissaoManual } from '@/types'

const MESES = [
  { valor: 1, label: 'Janeiro' }, { valor: 2, label: 'Fevereiro' },
  { valor: 3, label: 'Março' }, { valor: 4, label: 'Abril' },
  { valor: 5, label: 'Maio' }, { valor: 6, label: 'Junho' },
  { valor: 7, label: 'Julho' }, { valor: 8, label: 'Agosto' },
  { valor: 9, label: 'Setembro' }, { valor: 10, label: 'Outubro' },
  { valor: 11, label: 'Novembro' }, { valor: 12, label: 'Dezembro' },
]

const anoAtual = new Date().getFullYear()
const ANOS = [anoAtual - 1, anoAtual, anoAtual + 1]

function comissaoCalculada(m: ComissaoManual): number {
  return m.valor * (m.taxaComissao ?? 0.03)
}

export default function ComissoesPage() {
  const [vendedoras, setVendedoras] = useState<Vendedora[]>([])
  const [manuais, setManuais] = useState<ComissaoManual[]>([])
  const [mesSelecionado, setMesSelecionado] = useState(new Date().getMonth() + 1)
  const [anoSelecionado, setAnoSelecionado] = useState(anoAtual)
  const [diaFiltro, setDiaFiltro] = useState(0) // 0 = todos

  // Form nova entrada
  const [novaVendedora, setNovaVendedora] = useState('')
  const [novaDesc, setNovaDesc] = useState('')
  const [novoValor, setNovoValor] = useState('')
  const [novaTaxa, setNovaTaxa] = useState('3')
  const [novoDia, setNovoDia] = useState(new Date().getDate())
  const [adicionando, setAdicionando] = useState(false)
  const [erroForm, setErroForm] = useState('')

  // Edição inline de uma entrada
  const [editandoId, setEditandoId] = useState<string | null>(null)
  const [editDesc, setEditDesc] = useState('')
  const [editValor, setEditValor] = useState('')
  const [editTaxa, setEditTaxa] = useState('')
  const [editDia, setEditDia] = useState<number | undefined>(undefined)
  const [salvando, setSalvando] = useState(false)

  // Exclusão
  const [excluindo, setExcluindo] = useState<ComissaoManual | null>(null)
  const [exportando, setExportando] = useState(false)

  const COLUNAS_COMISSOES: ColumnConfig[] = [
    { header: 'Dia', key: 'dia' },
    { header: 'Vendedora', key: 'vendedora' },
    { header: 'Descrição', key: 'descricao' },
    { header: 'Valor Venda', key: 'valorVenda' },
    { header: 'Comissão %', key: 'taxa' },
    { header: 'Comissão R$', key: 'comissao' },
  ]

  function handleExportarComissoes() {
    setExportando(true)
    try {
      const dados = manuaisFiltrados.map(m => ({
        dia: m.dia ?? '—',
        vendedora: m.vendedor,
        descricao: m.descricao,
        valorVenda: formatarMoeda(m.valor),
        taxa: `${((m.taxaComissao ?? 0.03) * 100).toFixed(1)}%`,
        comissao: formatarMoeda(comissaoCalculada(m)),
      }))
      const nomeMesExport = MESES.find(m => m.valor === mesSelecionado)?.label.toLowerCase() ?? String(mesSelecionado)
      exportToExcel(dados, `comissoes-${nomeMesExport}-${anoSelecionado}`, COLUNAS_COMISSOES)
      toast.success('Excel exportado com sucesso!')
    } catch {
      toast.error('Erro ao exportar')
    } finally {
      setExportando(false)
    }
  }

  const anoMes = `${anoSelecionado}-${String(mesSelecionado).padStart(2, '0')}`
  const nomeMes = MESES.find((m) => m.valor === mesSelecionado)?.label ?? ''

  // Número de dias no mês selecionado
  const diasNoMes = new Date(anoSelecionado, mesSelecionado, 0).getDate()
  const DIAS = Array.from({ length: diasNoMes }, (_, i) => i + 1)

  useEffect(() => {
    buscarVendedoras().then(setVendedoras)
  }, [])

  useEffect(() => {
    return escutarComissoesManuais(anoMes, setManuais)
  }, [anoMes])

  const nomesDisponiveis = Array.from(
    new Set(vendedoras.filter((v) => v.ativo).map((v) => v.nome))
  ).sort()

  // ── Filtragem por dia ─────────────────────────────────────────────────────
  const manuaisFiltrados = diaFiltro > 0
    ? manuais.filter(m => m.dia === diaFiltro)
    : manuais

  // ── Resumo por vendedora ──────────────────────────────────────────────────
  const resumo = manuaisFiltrados.reduce(
    (acc, m) => {
      if (!acc[m.vendedor]) acc[m.vendedor] = { totalVendas: 0, totalComissao: 0 }
      acc[m.vendedor].totalVendas += m.valor
      acc[m.vendedor].totalComissao += comissaoCalculada(m)
      return acc
    },
    {} as Record<string, { totalVendas: number; totalComissao: number }>
  )
  const linhasResumo = Object.entries(resumo)
    .map(([nome, d]) => ({ nome, ...d }))
    .sort((a, b) => b.totalComissao - a.totalComissao)

  // ── Handlers ─────────────────────────────────────────────────────────────
  async function handleAdicionar(e: React.FormEvent) {
    e.preventDefault()
    const valor = parseFloat(novoValor.replace(',', '.'))
    const taxa = parseFloat(novaTaxa.replace(',', '.'))
    if (!novaVendedora) { setErroForm('Selecione a vendedora'); return }
    if (!novaDesc.trim()) { setErroForm('Informe a descrição'); return }
    if (!novoValor || isNaN(valor) || valor <= 0) { setErroForm('Informe um valor de venda válido'); return }
    if (isNaN(taxa) || taxa < 0 || taxa > 100) { setErroForm('Taxa entre 0 e 100'); return }
    setAdicionando(true)
    try {
      await criarComissaoManual({ vendedor: novaVendedora, descricao: novaDesc.trim(), valor, taxaComissao: taxa / 100, anoMes, dia: novoDia })
      toast.success('Entrada adicionada!')
      setNovaVendedora(''); setNovaDesc(''); setNovoValor(''); setNovaTaxa('3'); setErroForm('')
    } catch {
      toast.error('Erro ao adicionar.')
    } finally {
      setAdicionando(false)
    }
  }

  function abrirEdicao(m: ComissaoManual) {
    setEditandoId(m.id)
    setEditDesc(m.descricao)
    setEditValor(String(m.valor))
    setEditTaxa(m.taxaComissao !== undefined ? String((m.taxaComissao * 100).toFixed(1)) : '3')
    setEditDia(m.dia)
  }

  async function handleSalvarEdicao(id: string) {
    const valor = parseFloat(editValor.replace(',', '.'))
    const taxa = parseFloat(editTaxa.replace(',', '.'))
    if (!editDesc.trim() || isNaN(valor) || valor <= 0 || isNaN(taxa)) return
    setSalvando(true)
    try {
      await atualizarComissaoManual(id, { descricao: editDesc.trim(), valor, taxaComissao: taxa / 100, dia: editDia })
      toast.success('Entrada atualizada!')
      setEditandoId(null)
    } catch {
      toast.error('Erro ao salvar.')
    } finally {
      setSalvando(false)
    }
  }

  async function confirmarExclusao() {
    if (!excluindo) return
    try {
      await excluirComissaoManual(excluindo.id)
      toast.success('Entrada removida.')
    } catch {
      toast.error('Erro ao remover.')
    } finally {
      setExcluindo(null)
    }
  }

  return (
    <div className="space-y-6">
      {/* Cabeçalho */}
      <div className="flex items-start justify-between flex-wrap gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Comissões</h1>
          <p className="text-sm text-gray-500 mt-1">Controle manual de comissões — não afeta vendas nem caixa</p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            className="gap-2"
            onClick={handleExportarComissoes}
            disabled={exportando || manuaisFiltrados.length === 0}
          >
            {exportando ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
            Exportar Excel
          </Button>
          <span className="inline-flex items-center gap-1 text-xs text-gray-500 bg-gray-100 border border-gray-200 rounded-full px-3 py-1">
            <Info className="w-3 h-3" />
            Apenas controle interno
          </span>
        </div>
      </div>

      {/* Filtro de período */}
      <Card>
        <CardContent className="pt-4">
          <div className="flex gap-3 flex-wrap">
            <div className="w-44">
              <Select value={String(mesSelecionado)} onValueChange={(v) => { setMesSelecionado(Number(v)); setDiaFiltro(0) }}>
                <SelectTrigger><SelectValue placeholder="Mês" /></SelectTrigger>
                <SelectContent>
                  {MESES.map((m) => <SelectItem key={m.valor} value={String(m.valor)}>{m.label}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="w-28">
              <Select value={String(anoSelecionado)} onValueChange={(v) => { setAnoSelecionado(Number(v)); setDiaFiltro(0) }}>
                <SelectTrigger><SelectValue placeholder="Ano" /></SelectTrigger>
                <SelectContent>
                  {ANOS.map((a) => <SelectItem key={a} value={String(a)}>{a}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="w-36">
              <Select value={String(diaFiltro)} onValueChange={(v) => setDiaFiltro(Number(v))}>
                <SelectTrigger><SelectValue placeholder="Dia" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="0">Todos os dias</SelectItem>
                  {DIAS.map((d) => <SelectItem key={d} value={String(d)}>Dia {d}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Card 1 — Entradas individuais */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">Entradas — {nomeMes} {anoSelecionado}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {/* Formulário nova entrada */}
          <form onSubmit={handleAdicionar} className="flex gap-3 flex-wrap items-end">
            <div className="space-y-1.5 w-24">
              <Label>Dia</Label>
              <Select value={String(novoDia)} onValueChange={(v) => setNovoDia(Number(v))}>
                <SelectTrigger className="h-10"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {DIAS.map((d) => <SelectItem key={d} value={String(d)}>{d}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5 w-40">
              <Label>Vendedora</Label>
              <Select value={novaVendedora} onValueChange={(v) => { setNovaVendedora(v ?? ''); setErroForm('') }}>
                <SelectTrigger className="h-10"><SelectValue placeholder="Selecione..." /></SelectTrigger>
                <SelectContent>
                  {nomesDisponiveis.map((n) => <SelectItem key={n} value={n}>{n}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5 flex-1 min-w-[140px]">
              <Label>Descrição</Label>
              <Input value={novaDesc} onChange={(e) => { setNovaDesc(e.target.value); setErroForm('') }} placeholder="Ex: peça montada, venda externa..." className="h-10" />
            </div>
            <div className="space-y-1.5 w-32">
              <Label>Valor da venda</Label>
              <div className="relative">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500 text-sm">R$</span>
                <Input type="number" step="0.01" min="0.01" value={novoValor} onChange={(e) => { setNovoValor(e.target.value); setErroForm('') }} placeholder="0,00" className="h-10 pl-9" />
              </div>
            </div>
            <div className="space-y-1.5 w-24">
              <Label>Comissão %</Label>
              <div className="relative">
                <Input type="number" step="0.1" min="0" max="100" value={novaTaxa} onChange={(e) => { setNovaTaxa(e.target.value); setErroForm('') }} className="h-10 pr-7" />
                <span className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 text-sm">%</span>
              </div>
            </div>
            <div className="space-y-1.5 w-28">
              <Label className="text-gray-400">Comissão</Label>
              <div className="h-10 flex items-center px-3 rounded-md border border-dashed border-gray-200 bg-gray-50 text-sm font-semibold text-green-700">
                {novoValor && novaTaxa
                  ? formatarMoeda(parseFloat(novoValor || '0') * (parseFloat(novaTaxa || '0') / 100))
                  : '—'}
              </div>
            </div>
            <Button type="submit" disabled={adicionando} className="gap-2 h-10">
              <Plus className="w-4 h-4" />
              Adicionar
            </Button>
          </form>
          {erroForm && (
            <p className="text-sm text-red-600 flex items-center gap-1">
              <AlertCircle className="w-3.5 h-3.5" />{erroForm}
            </p>
          )}

          {/* Lista de entradas */}
          {manuaisFiltrados.length === 0 ? (
            <div className="text-center py-10 text-gray-400">
              <TrendingUp className="w-10 h-10 mx-auto mb-3 opacity-20" />
              <p className="text-sm">Nenhuma entrada em {nomeMes} {anoSelecionado}{diaFiltro > 0 ? ` — dia ${diaFiltro}` : ''}.</p>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Dia</TableHead>
                  <TableHead>Vendedora</TableHead>
                  <TableHead>Descrição</TableHead>
                  <TableHead className="text-right">Valor Venda</TableHead>
                  <TableHead className="text-right">%</TableHead>
                  <TableHead className="text-right">Comissão</TableHead>
                  <TableHead className="text-right">Ações</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {manuaisFiltrados.map((m) => {
                  const editando = editandoId === m.id
                  const taxa = m.taxaComissao ?? 0.03
                  const comissao = comissaoCalculada(m)
                  return (
                    <TableRow key={m.id} className={editando ? 'bg-blue-50/50' : undefined}>
                      <TableCell className="w-16">
                        {editando
                          ? <Select value={editDia !== undefined ? String(editDia) : '0'} onValueChange={v => setEditDia(Number(v) || undefined)}>
                              <SelectTrigger className="h-8 w-16 text-xs"><SelectValue /></SelectTrigger>
                              <SelectContent>
                                <SelectItem value="0">—</SelectItem>
                                {DIAS.map(d => <SelectItem key={d} value={String(d)}>{d}</SelectItem>)}
                              </SelectContent>
                            </Select>
                          : <span className="text-gray-400 text-sm">{m.dia ?? '—'}</span>}
                      </TableCell>
                      <TableCell className="font-medium">{m.vendedor}</TableCell>
                      <TableCell>
                        {editando
                          ? <Input value={editDesc} onChange={e => setEditDesc(e.target.value)} className="h-8 text-sm" autoFocus />
                          : <span className="text-gray-600">{m.descricao}</span>}
                      </TableCell>
                      <TableCell className="text-right">
                        {editando
                          ? <div className="relative w-28 ml-auto">
                              <span className="absolute left-2 top-1/2 -translate-y-1/2 text-gray-400 text-xs">R$</span>
                              <Input type="number" step="0.01" value={editValor} onChange={e => setEditValor(e.target.value)} className="h-8 text-sm pl-7 text-right" />
                            </div>
                          : formatarMoeda(m.valor)}
                      </TableCell>
                      <TableCell className="text-right">
                        {editando
                          ? <div className="relative w-20 ml-auto">
                              <Input type="number" step="0.1" min="0" max="100" value={editTaxa} onChange={e => setEditTaxa(e.target.value)} className="h-8 text-sm pr-6 text-right" />
                              <span className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-400 text-xs">%</span>
                            </div>
                          : <span className="text-gray-500 text-sm">{(taxa * 100).toFixed(1)}%</span>}
                      </TableCell>
                      <TableCell className="text-right font-semibold text-green-700">
                        {editando
                          ? <span className="text-sm text-green-700">
                              {formatarMoeda(parseFloat(editValor || '0') * (parseFloat(editTaxa || '0') / 100))}
                            </span>
                          : formatarMoeda(comissao)}
                      </TableCell>
                      <TableCell className="text-right">
                        {editando ? (
                          <span className="flex items-center gap-1 justify-end">
                            <Button size="sm" onClick={() => handleSalvarEdicao(m.id)} disabled={salvando} className="h-8 gap-1">
                              <Check className="w-3.5 h-3.5" />
                              Salvar
                            </Button>
                            <Button size="sm" variant="outline" onClick={() => setEditandoId(null)} className="h-8">
                              <X className="w-3.5 h-3.5" />
                            </Button>
                          </span>
                        ) : (
                          <span className="flex items-center gap-1 justify-end">
                            <Button variant="outline" size="sm" className="h-8 gap-1" onClick={() => abrirEdicao(m)}>
                              <Pencil className="w-3.5 h-3.5" />
                            </Button>
                            <Button variant="outline" size="sm" className="h-8 gap-1 text-red-600 hover:text-red-700" onClick={() => setExcluindo(m)}>
                              <Trash2 className="w-3.5 h-3.5" />
                            </Button>
                          </span>
                        )}
                      </TableCell>
                    </TableRow>
                  )
                })}
              </TableBody>
              <tfoot>
                <TableRow className="bg-gray-50 border-t-2 font-bold">
                  <TableCell colSpan={3} className="font-bold">Total</TableCell>
                  <TableCell className="text-right font-bold">{formatarMoeda(manuaisFiltrados.reduce((s, m) => s + m.valor, 0))}</TableCell>
                  <TableCell />
                  <TableCell className="text-right font-bold text-green-700">
                    {formatarMoeda(manuaisFiltrados.reduce((s, m) => s + comissaoCalculada(m), 0))}
                  </TableCell>
                  <TableCell />
                </TableRow>
              </tfoot>
            </Table>
          )}
        </CardContent>
      </Card>

      {/* Card 2 — Resumo por vendedora */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Resumo — {nomeMes} {anoSelecionado}</CardTitle>
        </CardHeader>
        <CardContent>
          {linhasResumo.length === 0 ? (
            <p className="text-sm text-gray-400 text-center py-8">Nenhum dado para exibir.</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Vendedora</TableHead>
                  <TableHead className="text-right">Total Vendas</TableHead>
                  <TableHead className="text-right font-bold">Total Comissão</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {linhasResumo.map((l) => (
                  <TableRow key={l.nome}>
                    <TableCell className="font-medium">{l.nome}</TableCell>
                    <TableCell className="text-right">{formatarMoeda(l.totalVendas)}</TableCell>
                    <TableCell className="text-right font-bold text-green-700">{formatarMoeda(l.totalComissao)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
              <tfoot>
                <TableRow className="bg-gray-50 border-t-2">
                  <TableCell className="font-bold">Total Geral</TableCell>
                  <TableCell className="text-right font-bold">{formatarMoeda(linhasResumo.reduce((s, l) => s + l.totalVendas, 0))}</TableCell>
                  <TableCell className="text-right font-bold text-green-700">{formatarMoeda(linhasResumo.reduce((s, l) => s + l.totalComissao, 0))}</TableCell>
                </TableRow>
              </tfoot>
            </Table>
          )}
        </CardContent>
      </Card>

      {/* Confirm delete */}
      <AlertDialog open={!!excluindo} onOpenChange={(open) => !open && setExcluindo(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Remover entrada?</AlertDialogTitle>
            <AlertDialogDescription>
              {excluindo && `"${excluindo.descricao}" — ${formatarMoeda(excluindo.valor)}`}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction variant="destructive" onClick={confirmarExclusao}>Remover</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
