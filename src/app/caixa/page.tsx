'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import {
  Wallet,
  Loader2,
  Plus,
  History,
  TrendingUp,
  TrendingDown,
  AlertCircle,
  CheckCircle2,
  DollarSign,
  CreditCard,
  QrCode,
  BookOpen,
  Download,
} from 'lucide-react'
import { toast } from 'sonner'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button, buttonVariants } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Separator } from '@/components/ui/separator'
import { Textarea } from '@/components/ui/textarea'
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogCancel,
  AlertDialogAction,
} from '@/components/ui/alert-dialog'
import {
  escutarCaixaHoje,
  abrirCaixa,
  fecharCaixa,
  adicionarMovimentacao,
  escutarMovimentacoesCaixa,
} from '@/lib/services/caixa'
import { buscarVendasHoje } from '@/lib/services/vendas'
import { formatarMoeda, formatarDataHora, labelFormaPagamento } from '@/lib/utils'
import { exportToExcel, type ColumnConfig } from '@/lib/utils/exportExcel'
import type { CaixaDiario, MovimentacaoCaixa, FormaPagamentoTipo } from '@/types'
import type { Venda } from '@/types'

// ─── Helpers ────────────────────────────────────────────────────────────────

function parseMoeda(valor: string): number {
  const clean = valor.replace(/[^\d,]/g, '').replace(',', '.')
  const num = parseFloat(clean)
  return isNaN(num) ? 0 : num
}

function formatInput(valor: string): string {
  const num = parseMoeda(valor)
  if (!num) return ''
  return num.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
}

const ICONE_FORMA: Record<string, React.ElementType> = {
  dinheiro: DollarSign,
  getnet:   CreditCard,
  rede:     CreditCard,
  cielo:    CreditCard,
  cartao:   CreditCard,
  pix:      QrCode,
  marcado:  BookOpen,
}

const COR_FORMA: Record<string, string> = {
  dinheiro: 'bg-gray-50 border-gray-200 text-gray-700',
  getnet:   'bg-blue-50 border-blue-200 text-blue-700',
  rede:     'bg-purple-50 border-purple-200 text-purple-700',
  cielo:    'bg-pink-50 border-pink-200 text-pink-700',
  cartao:   'bg-blue-50 border-blue-200 text-blue-700',
  pix:      'bg-green-50 border-green-200 text-green-700',
  marcado:  'bg-orange-50 border-orange-200 text-orange-700',
}

const LABEL_ORIGEM: Record<string, string> = {
  despesa: 'Despesa',
  retirada: 'Retirada',
  entrada_manual: 'Entrada Manual',
}

// ─── Skeleton ───────────────────────────────────────────────────────────────

function Skeleton() {
  return (
    <div className="space-y-4">
      {Array.from({ length: 3 }).map((_, i) => (
        <div key={i} className="h-28 bg-gray-100 rounded-xl animate-pulse" />
      ))}
    </div>
  )
}

// ─── Tela: Abrir Caixa ──────────────────────────────────────────────────────

function TelaAbrirCaixa({ onAberto }: { onAberto: () => void }) {
  const [saldoInput, setSaldoInput] = useState('')
  const [abrindo, setAbrindo] = useState(false)

  async function handleAbrir() {
    const valor = parseMoeda(saldoInput)
    if (valor < 0) {
      toast.error('Saldo inicial não pode ser negativo')
      return
    }
    setAbrindo(true)
    try {
      await abrirCaixa(valor)
      toast.success('Caixa aberto com sucesso!')
      onAberto()
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Erro ao abrir caixa'
      toast.error(msg)
    } finally {
      setAbrindo(false)
    }
  }

  return (
    <div className="max-w-md mx-auto mt-16">
      <Card className="shadow-sm">
        <CardHeader className="text-center pb-2">
          <div className="w-14 h-14 bg-amber-100 rounded-full flex items-center justify-center mx-auto mb-3">
            <Wallet className="w-7 h-7 text-amber-600" />
          </div>
          <CardTitle className="text-xl">Abrir Caixa do Dia</CardTitle>
          <p className="text-sm text-gray-500 mt-1">
            Informe o saldo inicial (dinheiro em caixa no início do dia).
          </p>
        </CardHeader>
        <CardContent className="space-y-4 pt-4">
          <div className="space-y-1.5">
            <Label htmlFor="saldo-inicial">Saldo Inicial (R$)</Label>
            <Input
              id="saldo-inicial"
              type="text"
              inputMode="decimal"
              placeholder="0,00"
              value={saldoInput}
              onChange={(e) => setSaldoInput(e.target.value)}
              onBlur={(e) => setSaldoInput(formatInput(e.target.value))}
              className="text-lg font-semibold"
            />
          </div>
          <Button
            className="w-full bg-amber-500 hover:bg-amber-600 text-white gap-2"
            onClick={handleAbrir}
            disabled={abrindo}
          >
            {abrindo ? <Loader2 className="w-4 h-4 animate-spin" /> : <Wallet className="w-4 h-4" />}
            {abrindo ? 'Abrindo...' : 'Abrir Caixa'}
          </Button>
        </CardContent>
      </Card>
    </div>
  )
}

// ─── Dialog: Adicionar Movimentação ─────────────────────────────────────────

function DialogMovimentacao({
  caixaId,
  open,
  onOpenChange,
}: {
  caixaId: string
  open: boolean
  onOpenChange: (v: boolean) => void
}) {
  const [tipo, setTipo] = useState<'entrada' | 'saida'>('saida')
  const [origem, setOrigem] = useState<'despesa' | 'retirada' | 'entrada_manual'>('despesa')
  const [valorInput, setValorInput] = useState('')
  const [descricao, setDescricao] = useState('')
  const [salvando, setSalvando] = useState(false)

  function reset() {
    setTipo('saida')
    setOrigem('despesa')
    setValorInput('')
    setDescricao('')
  }

  // Sync origem when tipo changes
  useEffect(() => {
    if (tipo === 'saida') setOrigem('despesa')
    else setOrigem('entrada_manual')
  }, [tipo])

  async function handleSalvar() {
    const valor = parseMoeda(valorInput)
    if (valor <= 0) { toast.error('Informe um valor válido'); return }
    if (!descricao.trim()) { toast.error('Informe uma descrição'); return }

    setSalvando(true)
    try {
      await adicionarMovimentacao(caixaId, tipo, origem, valor, descricao.trim())
      toast.success('Movimentação registrada!')
      onOpenChange(false)
      reset()
    } catch {
      toast.error('Erro ao registrar movimentação. Tente novamente.')
    } finally {
      setSalvando(false)
    }
  }

  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Nova Movimentação Manual</AlertDialogTitle>
          <AlertDialogDescription>
            Registre entradas manuais, despesas ou retiradas de caixa.
          </AlertDialogDescription>
        </AlertDialogHeader>

        <div className="space-y-4">
          {/* Tipo */}
          <div className="space-y-1.5">
            <Label>Tipo</Label>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setTipo('saida')}
                className={`flex-1 py-2 rounded-lg border text-sm font-medium transition-colors ${
                  tipo === 'saida'
                    ? 'bg-red-50 border-red-300 text-red-700'
                    : 'bg-gray-50 border-gray-200 text-gray-600 hover:bg-gray-100'
                }`}
              >
                Saída
              </button>
              <button
                type="button"
                onClick={() => setTipo('entrada')}
                className={`flex-1 py-2 rounded-lg border text-sm font-medium transition-colors ${
                  tipo === 'entrada'
                    ? 'bg-green-50 border-green-300 text-green-700'
                    : 'bg-gray-50 border-gray-200 text-gray-600 hover:bg-gray-100'
                }`}
              >
                Entrada
              </button>
            </div>
          </div>

          {/* Origem */}
          <div className="space-y-1.5">
            <Label>Origem</Label>
            <div className="flex gap-2 flex-wrap">
              {tipo === 'saida' ? (
                <>
                  {(['despesa', 'retirada'] as const).map((o) => (
                    <button
                      key={o}
                      type="button"
                      onClick={() => setOrigem(o)}
                      className={`px-3 py-1.5 rounded-lg border text-sm font-medium transition-colors ${
                        origem === o
                          ? 'bg-amber-100 border-amber-400 text-amber-800'
                          : 'bg-gray-50 border-gray-200 text-gray-600 hover:bg-gray-100'
                      }`}
                    >
                      {LABEL_ORIGEM[o]}
                    </button>
                  ))}
                </>
              ) : (
                <button
                  type="button"
                  onClick={() => setOrigem('entrada_manual')}
                  className="px-3 py-1.5 rounded-lg border text-sm font-medium bg-amber-100 border-amber-400 text-amber-800"
                >
                  Entrada Manual
                </button>
              )}
            </div>
          </div>

          {/* Valor */}
          <div className="space-y-1.5">
            <Label htmlFor="mov-valor">Valor (R$)</Label>
            <Input
              id="mov-valor"
              type="text"
              inputMode="decimal"
              placeholder="0,00"
              value={valorInput}
              onChange={(e) => setValorInput(e.target.value)}
              onBlur={(e) => setValorInput(formatInput(e.target.value))}
            />
          </div>

          {/* Descrição */}
          <div className="space-y-1.5">
            <Label htmlFor="mov-desc">Descrição</Label>
            <Textarea
              id="mov-desc"
              placeholder="Ex: pagamento de fornecedor, retirada para banco..."
              value={descricao}
              onChange={(e) => setDescricao(e.target.value)}
              className="min-h-16"
            />
          </div>
        </div>

        <AlertDialogFooter>
          <AlertDialogCancel onClick={reset}>Cancelar</AlertDialogCancel>
          <AlertDialogAction
            onClick={handleSalvar}
            disabled={salvando}
            className="gap-2 bg-amber-500 hover:bg-amber-600 text-white"
          >
            {salvando && <Loader2 className="w-4 h-4 animate-spin" />}
            {salvando ? 'Salvando...' : 'Registrar'}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}

// ─── Dialog: Fechar Caixa ───────────────────────────────────────────────────

function DialogFecharCaixa({
  caixa,
  saldoEsperado,
  open,
  onOpenChange,
}: {
  caixa: CaixaDiario
  saldoEsperado: number
  open: boolean
  onOpenChange: (v: boolean) => void
}) {
  const [saldoFinalInput, setSaldoFinalInput] = useState('')
  const [observacoes, setObservacoes] = useState('')
  const [fechando, setFechando] = useState(false)

  function reset() {
    setSaldoFinalInput('')
    setObservacoes('')
  }

  const saldoFinal = parseMoeda(saldoFinalInput)
  const diferenca = saldoFinal - saldoEsperado

  async function handleFechar() {
    if (!saldoFinalInput) { toast.error('Informe o saldo final contado'); return }
    setFechando(true)
    try {
      await fecharCaixa(caixa.id, saldoFinal, observacoes)
      toast.success('Caixa fechado com sucesso!')
      onOpenChange(false)
      reset()
    } catch {
      toast.error('Erro ao fechar caixa. Tente novamente.')
    } finally {
      setFechando(false)
    }
  }

  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Fechar Caixa do Dia</AlertDialogTitle>
          <AlertDialogDescription>
            Informe o valor em dinheiro contado no caixa ao final do dia.
          </AlertDialogDescription>
        </AlertDialogHeader>

        <div className="space-y-4">
          <div className="rounded-lg bg-gray-50 border border-gray-200 px-4 py-3 flex items-center justify-between">
            <span className="text-sm text-gray-600">Saldo esperado</span>
            <span className="text-sm font-semibold text-gray-900">{formatarMoeda(saldoEsperado)}</span>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="saldo-final">Saldo Final Contado (R$)</Label>
            <Input
              id="saldo-final"
              type="text"
              inputMode="decimal"
              placeholder="0,00"
              value={saldoFinalInput}
              onChange={(e) => setSaldoFinalInput(e.target.value)}
              onBlur={(e) => setSaldoFinalInput(formatInput(e.target.value))}
              className="text-lg font-semibold"
            />
          </div>

          {saldoFinalInput && (
            <div className={`rounded-lg border px-4 py-3 flex items-center justify-between ${
              diferenca === 0
                ? 'bg-green-50 border-green-200'
                : diferenca > 0
                ? 'bg-blue-50 border-blue-200'
                : 'bg-red-50 border-red-200'
            }`}>
              <span className="text-sm text-gray-600">Diferença</span>
              <span className={`text-sm font-semibold ${
                diferenca === 0 ? 'text-green-700' : diferenca > 0 ? 'text-blue-700' : 'text-red-700'
              }`}>
                {diferenca > 0 ? '+' : ''}{formatarMoeda(diferenca)}
              </span>
            </div>
          )}

          <div className="space-y-1.5">
            <Label htmlFor="obs-fechamento">Observações (opcional)</Label>
            <Textarea
              id="obs-fechamento"
              placeholder="Anotações sobre o fechamento..."
              value={observacoes}
              onChange={(e) => setObservacoes(e.target.value)}
              className="min-h-16"
            />
          </div>
        </div>

        <AlertDialogFooter>
          <AlertDialogCancel onClick={reset}>Cancelar</AlertDialogCancel>
          <AlertDialogAction
            onClick={handleFechar}
            disabled={fechando}
            className="gap-2"
          >
            {fechando && <Loader2 className="w-4 h-4 animate-spin" />}
            {fechando ? 'Fechando...' : 'Confirmar Fechamento'}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}

// ─── Tela Principal: Caixa Aberto / Fechado ─────────────────────────────────

function TelaCaixaAtivo({
  caixa,
  vendas,
  movimentacoes,
}: {
  caixa: CaixaDiario
  vendas: Venda[]
  movimentacoes: MovimentacaoCaixa[]
}) {
  const [dialogMovOpen, setDialogMovOpen] = useState(false)
  const [dialogFecharOpen, setDialogFecharOpen] = useState(false)
  const [exportando, setExportando] = useState(false)

  const COLUNAS_CAIXA: ColumnConfig[] = [
    { header: 'Hora', key: 'hora' },
    { header: 'Cliente', key: 'cliente' },
    { header: 'Descrição', key: 'descricao' },
    { header: 'Total', key: 'total' },
    { header: 'Formas de Pagamento', key: 'formasPagamento' },
    { header: 'Status', key: 'status' },
  ]

  function handleExportarCaixa() {
    setExportando(true)
    try {
      const dados = vendas.map(v => ({
        hora: formatarDataHora(v.criadaEm.toDate()),
        cliente: v.clienteNome ?? 'Balcão',
        descricao: v.descricao || '—',
        total: formatarMoeda(v.total),
        formasPagamento: v.formasPagamento
          .map(fp => `${labelFormaPagamento(fp.tipo)}: ${formatarMoeda(fp.valor)}`)
          .join('; '),
        status: v.status === 'ativa' ? 'Ativa' : 'Cancelada',
      }))
      exportToExcel(dados, `caixa-${caixa.data}`, COLUNAS_CAIXA)
      toast.success('Excel exportado com sucesso!')
    } catch {
      toast.error('Erro ao exportar')
    } finally {
      setExportando(false)
    }
  }

  // Totais de vendas por forma de pagamento
  const totaisPorForma = vendas.reduce<Record<string, number>>(
    (acc, venda) => {
      venda.formasPagamento.forEach((fp) => {
        acc[fp.tipo] = (acc[fp.tipo] ?? 0) + fp.valor
      })
      return acc
    },
    { dinheiro: 0, getnet: 0, rede: 0, cielo: 0, pix: 0, marcado: 0 }
  )

  const totalVendas = vendas.reduce((s, v) => s + v.total, 0)

  // Totais de movimentações manuais
  const totalEntradasManuais = movimentacoes
    .filter((m) => m.tipo === 'entrada')
    .reduce((s, m) => s + m.valor, 0)
  const totalSaidas = movimentacoes
    .filter((m) => m.tipo === 'saida')
    .reduce((s, m) => s + m.valor, 0)

  // Saldo esperado = saldo inicial + vendas em dinheiro + entradas manuais - saídas
  // (cartão, pix e marcado não impactam o saldo em caixa físico)
  const saldoEsperado =
    caixa.saldoInicial + (totaisPorForma['dinheiro'] ?? 0) + totalEntradasManuais - totalSaidas

  const estaFechado = caixa.status === 'fechado'
  const diferenca = estaFechado && caixa.saldoFinal !== undefined
    ? caixa.saldoFinal - saldoEsperado
    : null

  const formasAtivas = Object.keys(totaisPorForma).filter((f) => (totaisPorForma[f] ?? 0) > 0)

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      {/* Cabeçalho */}
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-amber-100 rounded-lg flex items-center justify-center">
            <Wallet className="w-5 h-5 text-amber-600" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-2xl font-bold text-gray-900">Caixa do Dia</h1>
              {estaFechado ? (
                <span className="inline-flex items-center rounded-full bg-gray-100 text-gray-600 border border-gray-200 px-2.5 py-0.5 text-xs font-semibold">
                  Fechado
                </span>
              ) : (
                <span className="inline-flex items-center rounded-full bg-green-100 text-green-700 border border-green-200 px-2.5 py-0.5 text-xs font-semibold">
                  Aberto
                </span>
              )}
            </div>
            <p className="text-sm text-gray-500">
              Aberto em{' '}
              {caixa.abertoEm?.toDate
                ? formatarDataHora(caixa.abertoEm.toDate())
                : caixa.data}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            className="gap-2"
            onClick={handleExportarCaixa}
            disabled={exportando || vendas.length === 0}
          >
            {exportando ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
            Exportar Excel
          </Button>
          <Link
            href="/caixa/historico"
            className={buttonVariants({ variant: 'outline', size: 'sm' }) + ' gap-2'}
          >
            <History className="w-4 h-4" />
            Histórico
          </Link>
        </div>
      </div>

      {/* Fechamento — banner de resultado */}
      {estaFechado && diferenca !== null && (
        <div
          className={`flex items-start gap-3 rounded-lg border px-4 py-3 ${
            diferenca === 0
              ? 'bg-green-50 border-green-200'
              : diferenca > 0
              ? 'bg-blue-50 border-blue-200'
              : 'bg-red-50 border-red-200'
          }`}
        >
          {diferenca === 0 ? (
            <CheckCircle2 className="w-5 h-5 text-green-600 mt-0.5 shrink-0" />
          ) : (
            <AlertCircle className="w-5 h-5 text-red-500 mt-0.5 shrink-0" />
          )}
          <div>
            <p className={`text-sm font-semibold ${
              diferenca === 0 ? 'text-green-800' : diferenca > 0 ? 'text-blue-800' : 'text-red-800'
            }`}>
              {diferenca === 0
                ? 'Caixa fechado sem diferença!'
                : diferenca > 0
                ? `Sobra de ${formatarMoeda(diferenca)}`
                : `Falta de ${formatarMoeda(Math.abs(diferenca))}`}
            </p>
            <p className="text-xs text-gray-500 mt-0.5">
              Saldo contado: {formatarMoeda(caixa.saldoFinal ?? 0)} ·{' '}
              Esperado: {formatarMoeda(saldoEsperado)}
            </p>
            {caixa.observacoesFechamento && (
              <p className="text-xs text-gray-600 mt-1 italic">
                "{caixa.observacoesFechamento}"
              </p>
            )}
          </div>
        </div>
      )}

      {/* Cards por forma de pagamento */}
      <Card className="shadow-sm">
        <CardHeader className="pb-3">
          <CardTitle className="text-base flex items-center gap-2">
            <TrendingUp className="w-4 h-4 text-green-600" />
            Vendas do Dia
            <span className="ml-auto text-sm font-normal text-gray-500">
              {vendas.length} venda{vendas.length !== 1 ? 's' : ''}
            </span>
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {vendas.length === 0 ? (
            <p className="text-sm text-gray-400 text-center py-4">Nenhuma venda hoje ainda.</p>
          ) : (
            <>
              <div className="grid grid-cols-2 gap-3">
                {formasAtivas.map((forma) => {
                  const Icone = ICONE_FORMA[forma]
                  return (
                    <div
                      key={forma}
                      className={`rounded-lg border px-4 py-3 flex items-center gap-3 ${COR_FORMA[forma]}`}
                    >
                      <Icone className="w-5 h-5 shrink-0 opacity-70" />
                      <div>
                        <p className="text-xs font-medium opacity-70">{labelFormaPagamento(forma)}</p>
                        <p className="text-base font-bold">{formatarMoeda(totaisPorForma[forma] ?? 0)}</p>
                      </div>
                    </div>
                  )
                })}
              </div>

              {formasAtivas.length > 0 && (
                <>
                  <Separator />
                  <div className="flex items-center justify-between py-1">
                    <span className="text-sm font-semibold text-gray-700">Total em Vendas</span>
                    <span className="text-lg font-bold text-gray-900">{formatarMoeda(totalVendas)}</span>
                  </div>
                </>
              )}
            </>
          )}
        </CardContent>
      </Card>

      {/* Movimentações manuais */}
      <Card className="shadow-sm">
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between">
            <CardTitle className="text-base flex items-center gap-2">
              <TrendingDown className="w-4 h-4 text-red-500" />
              Movimentações Manuais
            </CardTitle>
            {!estaFechado && (
              <Button
                size="sm"
                variant="outline"
                className="gap-1.5 text-xs h-8"
                onClick={() => setDialogMovOpen(true)}
              >
                <Plus className="w-3.5 h-3.5" />
                Adicionar
              </Button>
            )}
          </div>
        </CardHeader>
        <CardContent>
          {movimentacoes.length === 0 ? (
            <p className="text-sm text-gray-400 text-center py-4">Nenhuma movimentação registrada.</p>
          ) : (
            <div className="space-y-2">
              {movimentacoes.map((mov) => (
                <div key={mov.id} className="flex items-start justify-between py-2">
                  <div className="space-y-0.5">
                    <p className="text-sm font-medium text-gray-800">{mov.descricao}</p>
                    <p className="text-xs text-gray-400">
                      {LABEL_ORIGEM[mov.origem]} ·{' '}
                      {mov.data?.toDate ? formatarDataHora(mov.data.toDate()) : ''}
                    </p>
                  </div>
                  <span
                    className={`text-sm font-semibold shrink-0 ml-4 ${
                      mov.tipo === 'entrada' ? 'text-green-600' : 'text-red-600'
                    }`}
                  >
                    {mov.tipo === 'entrada' ? '+' : '-'}{formatarMoeda(mov.valor)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Resumo financeiro */}
      <Card className="shadow-sm">
        <CardHeader className="pb-3">
          <CardTitle className="text-base">Resumo Financeiro</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2">
          <div className="flex items-center justify-between py-1">
            <span className="text-sm text-gray-500">Saldo Inicial</span>
            <span className="text-sm font-medium">{formatarMoeda(caixa.saldoInicial)}</span>
          </div>
          <div className="flex items-center justify-between py-1">
            <span className="text-sm text-gray-500">+ Vendas em Dinheiro</span>
            <span className="text-sm font-medium text-green-700">
              {formatarMoeda(totaisPorForma['dinheiro'] ?? 0)}
            </span>
          </div>
          {totalEntradasManuais > 0 && (
            <div className="flex items-center justify-between py-1">
              <span className="text-sm text-gray-500">+ Entradas Manuais</span>
              <span className="text-sm font-medium text-green-700">
                {formatarMoeda(totalEntradasManuais)}
              </span>
            </div>
          )}
          {totalSaidas > 0 && (
            <div className="flex items-center justify-between py-1">
              <span className="text-sm text-gray-500">- Saídas (despesas/retiradas)</span>
              <span className="text-sm font-medium text-red-600">
                {formatarMoeda(totalSaidas)}
              </span>
            </div>
          )}
          <Separator />
          <div className="flex items-center justify-between py-2">
            <span className="text-base font-semibold text-gray-800">
              {estaFechado ? 'Saldo Esperado' : 'Saldo Esperado em Caixa'}
            </span>
            <span className="text-xl font-bold text-gray-900">{formatarMoeda(saldoEsperado)}</span>
          </div>
          {estaFechado && caixa.saldoFinal !== undefined && (
            <>
              <Separator />
              <div className="flex items-center justify-between py-1">
                <span className="text-sm text-gray-500">Saldo Final Contado</span>
                <span className="text-sm font-semibold">{formatarMoeda(caixa.saldoFinal)}</span>
              </div>
            </>
          )}

          {/* Vendas não-dinheiro */}
          {(['getnet', 'rede', 'cielo', 'pix', 'marcado'] as const).some(f => (totaisPorForma[f] ?? 0) > 0) && (
            <>
              <Separator />
              <p className="text-xs text-gray-400 pt-1">Não impactam o saldo físico:</p>
              {(['getnet', 'rede', 'cielo', 'pix', 'marcado'] as const).map(f =>
                (totaisPorForma[f] ?? 0) > 0 ? (
                  <div key={f} className="flex items-center justify-between">
                    <span className="text-xs text-gray-500">{labelFormaPagamento(f)}</span>
                    <span className="text-xs font-medium">{formatarMoeda(totaisPorForma[f] ?? 0)}</span>
                  </div>
                ) : null
              )}
            </>
          )}
        </CardContent>
      </Card>

      {/* Botão fechar caixa */}
      {!estaFechado && (
        <div className="flex justify-end pb-6">
          <Button
            variant="destructive"
            className="gap-2"
            onClick={() => setDialogFecharOpen(true)}
          >
            <CheckCircle2 className="w-4 h-4" />
            Fechar Caixa
          </Button>
        </div>
      )}

      <DialogMovimentacao
        caixaId={caixa.id}
        open={dialogMovOpen}
        onOpenChange={setDialogMovOpen}
      />
      <DialogFecharCaixa
        caixa={caixa}
        saldoEsperado={saldoEsperado}
        open={dialogFecharOpen}
        onOpenChange={setDialogFecharOpen}
      />
    </div>
  )
}

// ─── Página Principal ────────────────────────────────────────────────────────

export default function CaixaPage() {
  const [caixa, setCaixa] = useState<CaixaDiario | null | undefined>(undefined)
  const [vendas, setVendas] = useState<Venda[]>([])
  const [movimentacoes, setMovimentacoes] = useState<MovimentacaoCaixa[]>([])
  const [carregandoVendas, setCarregandoVendas] = useState(false)

  // Escuta o caixa de hoje em tempo real
  useEffect(() => {
    const unsub = escutarCaixaHoje((c) => setCaixa(c))
    return () => unsub()
  }, [])

  // Quando caixa muda, busca vendas e escuta movimentações
  useEffect(() => {
    if (!caixa) {
      setVendas([])
      setMovimentacoes([])
      return
    }

    // Vendas de hoje (sem real-time — recarrega ao abrir caixa)
    setCarregandoVendas(true)
    buscarVendasHoje()
      .then(setVendas)
      .catch(() => toast.error('Erro ao buscar vendas do dia'))
      .finally(() => setCarregandoVendas(false))

    // Movimentações em tempo real
    const unsub = escutarMovimentacoesCaixa(caixa.id, setMovimentacoes)
    return () => unsub()
  }, [caixa?.id]) // eslint-disable-line react-hooks/exhaustive-deps

  // Estado inicial: ainda carregando
  if (caixa === undefined || carregandoVendas) {
    return (
      <div className="max-w-2xl mx-auto space-y-6">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-gray-100 rounded-lg animate-pulse" />
          <div className="h-7 bg-gray-200 rounded w-40 animate-pulse" />
        </div>
        <Skeleton />
      </div>
    )
  }

  // Sem caixa aberto hoje
  if (caixa === null) {
    return <TelaAbrirCaixa onAberto={() => {}} />
  }

  return (
    <TelaCaixaAtivo
      caixa={caixa}
      vendas={vendas}
      movimentacoes={movimentacoes}
    />
  )
}
