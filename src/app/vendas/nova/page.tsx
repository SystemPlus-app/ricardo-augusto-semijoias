'use client'

import { useEffect, useState, Suspense } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import Link from 'next/link'
import { ArrowLeft, Loader2, AlertCircle, Plus, Trash2, Calendar, Info } from 'lucide-react'

import { toast } from 'sonner'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button, buttonVariants } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { buscarClientes } from '@/lib/services/clientes'
import { criarVenda } from '@/lib/services/vendas'
import { formatarMoeda, labelFormaPagamento, apenasControle } from '@/lib/utils'
import type { Cliente, FormaPagamentoTipo, VendaInput, ParcelaFiadoInput } from '@/types'

// Formas que contam na validação (o que a empresa recebeu / o que o cliente deve)
const FORMAS_PRINCIPAIS: FormaPagamentoTipo[] = [
  'dinheiro', 'getnet_recebido', 'rede_recebido', 'pixnet_recebido', 'cielo_recebido', 'pix', 'marcado',
]

// Formas de controle — registram o bruto cobrado do cliente, não afetam total da venda
const FORMAS_CONTROLE: FormaPagamentoTipo[] = ['getnet', 'rede', 'pixnet', 'cielo']

const TODAS_FORMAS: FormaPagamentoTipo[] = [...FORMAS_PRINCIPAIS, ...FORMAS_CONTROLE]

const EMPTY_VALORES: Record<FormaPagamentoTipo, string> = {
  dinheiro: '', getnet: '', rede: '', pix: '', pixnet: '', cielo: '', marcado: '',
  getnet_recebido: '', rede_recebido: '', pixnet_recebido: '', cielo_recebido: '',
}

const COR_FORMA: Record<FormaPagamentoTipo, string> = {
  dinheiro: 'border-gray-400 bg-gray-50 text-gray-800',
  getnet_recebido: 'border-blue-400 bg-blue-50 text-blue-800',
  rede_recebido: 'border-purple-400 bg-purple-50 text-purple-800',
  pixnet_recebido: 'border-teal-400 bg-teal-50 text-teal-800',
  cielo_recebido: 'border-pink-400 bg-pink-50 text-pink-800',
  pix: 'border-green-400 bg-green-50 text-green-800',
  marcado: 'border-orange-400 bg-orange-50 text-orange-800',
  getnet: 'border-blue-300 bg-white text-blue-600',
  rede: 'border-purple-300 bg-white text-purple-600',
  pixnet: 'border-teal-300 bg-white text-teal-600',
  cielo: 'border-pink-300 bg-white text-pink-600',
}

const COR_FORMA_ATIVA: Record<FormaPagamentoTipo, string> = {
  dinheiro: 'border-gray-600 bg-gray-200 text-gray-900 ring-2 ring-gray-400',
  getnet_recebido: 'border-blue-600 bg-blue-200 text-blue-900 ring-2 ring-blue-400',
  rede_recebido: 'border-purple-600 bg-purple-200 text-purple-900 ring-2 ring-purple-400',
  pixnet_recebido: 'border-teal-600 bg-teal-200 text-teal-900 ring-2 ring-teal-400',
  cielo_recebido: 'border-pink-600 bg-pink-200 text-pink-900 ring-2 ring-pink-400',
  pix: 'border-green-600 bg-green-200 text-green-900 ring-2 ring-green-400',
  marcado: 'border-orange-600 bg-orange-200 text-orange-900 ring-2 ring-orange-400',
  getnet: 'border-blue-500 bg-blue-100 text-blue-800 ring-2 ring-blue-300',
  rede: 'border-purple-500 bg-purple-100 text-purple-800 ring-2 ring-purple-300',
  pixnet: 'border-teal-500 bg-teal-100 text-teal-800 ring-2 ring-teal-300',
  cielo: 'border-pink-500 bg-pink-100 text-pink-800 ring-2 ring-pink-300',
}

function NovaVendaInner() {
  const router = useRouter()
  const searchParams = useSearchParams()

  const [clientes, setClientes] = useState<Cliente[]>([])
  const [carregandoClientes, setCarregandoClientes] = useState(true)

  const [clienteId, setClienteId] = useState<string>('')
  const [descricao, setDescricao] = useState('')

  const [formasSelecionadas, setFormasSelecionadas] = useState<Set<FormaPagamentoTipo>>(new Set())
  const [valoresPagamento, setValoresPagamento] = useState<Record<FormaPagamentoTipo, string>>(EMPTY_VALORES)

  const [dataVenda, setDataVenda] = useState(() => new Date().toISOString().slice(0, 10))

  const [erros, setErros] = useState<Record<string, string>>({})
  const [salvando, setSalvando] = useState(false)

  // Parcelas de fiado
  const [usarParcelas, setUsarParcelas] = useState(false)
  const [parcelas, setParcelas] = useState<Array<{ dataVencimento: string; valor: string }>>([
    { dataVencimento: '', valor: '' },
  ])

  useEffect(() => {
    buscarClientes()
      .then(setClientes)
      .catch(() => toast.error('Erro ao carregar clientes'))
      .finally(() => setCarregandoClientes(false))
  }, [])

  // Pré-selecionar forma de pagamento e cliente via query param (atalho do painel / ficha do cliente)
  useEffect(() => {
    const forma = searchParams.get('forma') as FormaPagamentoTipo | null
    if (forma && TODAS_FORMAS.includes(forma)) {
      setFormasSelecionadas(new Set([forma]))
    }
    const clienteIdParam = searchParams.get('clienteId')
    if (clienteIdParam) {
      setClienteId(clienteIdParam)
    }
  }, [searchParams])

  // Total = apenas o que foi efetivamente recebido (marcado é fiado, não entra no total do dia)
  const FORMAS_RECEBIDAS: FormaPagamentoTipo[] = [
    'dinheiro', 'getnet_recebido', 'rede_recebido', 'pixnet_recebido', 'cielo_recebido', 'pix',
  ]
  const total = FORMAS_RECEBIDAS
    .filter(t => formasSelecionadas.has(t))
    .reduce((sum, tipo) => sum + (parseFloat(valoresPagamento[tipo].replace(',', '.')) || 0), 0)
  const temMarcado = formasSelecionadas.has('marcado')
  const clienteSelecionado = clientes.find((c) => c.id === clienteId)

  const valorMarcado = temMarcado
    ? parseFloat(valoresPagamento['marcado'].replace(',', '.')) || 0
    : 0

  const totalParcelas = parcelas.reduce((s, p) => s + (parseFloat(p.valor.replace(',', '.')) || 0), 0)
  const diferencaParcelas = valorMarcado - totalParcelas

  function adicionarParcela() {
    setParcelas(prev => [...prev, { dataVencimento: '', valor: '' }])
  }

  function removerParcela(idx: number) {
    setParcelas(prev => prev.filter((_, i) => i !== idx))
  }

  function atualizarParcela(idx: number, campo: 'dataVencimento' | 'valor', val: string) {
    setParcelas(prev => prev.map((p, i) => i === idx ? { ...p, [campo]: val } : p))
  }

  function toggleForma(tipo: FormaPagamentoTipo) {
    setFormasSelecionadas((prev) => {
      const novo = new Set(prev)
      if (novo.has(tipo)) {
        novo.delete(tipo)
        setValoresPagamento((v) => ({ ...v, [tipo]: '' }))
      } else {
        novo.add(tipo)
      }
      return novo
    })
    setErros((e) => { const n = { ...e }; delete n.pagamentos; return n })
  }

  function validar(): boolean {
    const novosErros: Record<string, string> = {}
    const temAlgumaPrincipal = FORMAS_PRINCIPAIS.some(f => formasSelecionadas.has(f))
    const temApenasControle = !temAlgumaPrincipal && FORMAS_CONTROLE.some(f => {
      return formasSelecionadas.has(f) && (parseFloat(valoresPagamento[f].replace(',', '.')) || 0) > 0
    })
    if (!temAlgumaPrincipal && !temApenasControle) {
      novosErros.pagamentos = 'Selecione pelo menos uma forma de pagamento'
    } else if (temAlgumaPrincipal && total <= 0 && valorMarcado <= 0) {
      novosErros.pagamentos = 'Informe um valor maior que zero em pelo menos uma forma de pagamento'
    }
    if (temMarcado && !clienteId) novosErros.cliente = 'Selecione um cliente para vendas marcadas (fiado)'
    setErros(novosErros)
    return Object.keys(novosErros).length === 0
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!validar()) return
    setSalvando(true)
    try {
      const formasPagamento = Array.from(formasSelecionadas)
        .map((tipo) => {
          const valor = parseFloat(valoresPagamento[tipo].replace(',', '.')) || 0
          return { tipo, valor }
        })
        .filter(fp => fp.valor > 0 || apenasControle(fp.tipo)) // mantém controle mesmo sem valor

      const dados: VendaInput = {
        clienteId: clienteId || undefined,
        clienteNome: clienteSelecionado?.nome,
        vendedor: '',
        descricao: descricao.trim(),
        subtotal: total,
        desconto: 0,
        total,
        formasPagamento,
        temMarcado,
        data: undefined as never,
      }

      const parcelasValidas: ParcelaFiadoInput[] = usarParcelas && temMarcado && clienteId
        ? parcelas
            .filter(p => p.dataVencimento && parseFloat(p.valor.replace(',', '.')) > 0)
            .map(p => ({ dataVencimento: p.dataVencimento, valor: parseFloat(p.valor.replace(',', '.')) }))
        : []

      // Usa a data escolhida + hora atual para manter a ordenação correta
      const [y, m, d] = dataVenda.split('-').map(Number)
      const dataTimestamp = new Date()
      dataTimestamp.setFullYear(y, m - 1, d)

      await criarVenda(dados, parcelasValidas.length > 0 ? parcelasValidas : undefined, dataTimestamp)
      toast.success('Venda registrada com sucesso!')
      router.push(`/vendas?data=${dataVenda}`)
    } catch (erro) {
      console.error('Erro ao registrar venda:', erro)
      toast.error('Erro ao registrar venda. Tente novamente.')
    } finally {
      setSalvando(false)
    }
  }

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <div className="flex items-center gap-3">
        <Link href="/vendas" className={buttonVariants({ variant: 'outline', size: 'icon' })}>
          <ArrowLeft className="w-4 h-4" />
        </Link>
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Nova Venda</h1>
          <p className="text-sm text-gray-500 mt-0.5">Registre o total do dia ou uma venda avulsa</p>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-5">
        {/* Cliente */}
        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-base">Cliente</CardTitle></CardHeader>
          <CardContent className="space-y-3">
            <div className="space-y-1.5">
              <Label htmlFor="cliente">
                Cliente <span className="text-gray-400 font-normal text-xs">(opcional, obrigatório para fiado)</span>
              </Label>
              <Select
                value={clienteId || 'balcao'}
                onValueChange={(val) => {
                  setClienteId(!val || val === 'balcao' ? '' : val)
                  setErros((e) => { const n = { ...e }; delete n.cliente; return n })
                }}
              >
                <SelectTrigger className="w-full h-10">
                  <SelectValue placeholder="Selecione um cliente..." />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="balcao">Balcão (sem cliente)</SelectItem>
                  {carregandoClientes ? (
                    <SelectItem value="__loading__" disabled>Carregando clientes...</SelectItem>
                  ) : (
                    clientes.filter((c) => c.ativo).map((c) => (
                      <SelectItem key={c.id} value={c.id}>{c.nome}</SelectItem>
                    ))
                  )}
                </SelectContent>
              </Select>
              {erros.cliente && (
                <p className="text-sm text-red-600 flex items-center gap-1">
                  <AlertCircle className="w-3.5 h-3.5" />{erros.cliente}
                </p>
              )}
            </div>
            {clienteSelecionado && clienteSelecionado.saldo > 0 && (
              <div className="flex items-center gap-2 rounded-lg bg-orange-50 border border-orange-200 px-3 py-2">
                <AlertCircle className="w-4 h-4 text-orange-500 shrink-0" />
                <p className="text-sm text-orange-700">
                  <span className="font-semibold">{clienteSelecionado.nome}</span> possui saldo devedor de{' '}
                  <span className="font-bold">{formatarMoeda(clienteSelecionado.saldo)}</span>
                </p>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Data da Venda */}
        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-base flex items-center gap-2">
            <Calendar className="w-4 h-4 text-gray-500" />
            Data da Venda
          </CardTitle></CardHeader>
          <CardContent>
            <div className="space-y-1.5">
              <Label htmlFor="dataVenda">
                Data <span className="text-gray-400 font-normal text-xs">(padrão: hoje)</span>
              </Label>
              <input
                id="dataVenda"
                type="date"
                value={dataVenda}
                max={new Date().toISOString().slice(0, 10)}
                onChange={e => setDataVenda(e.target.value)}
                className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
              />
              {dataVenda !== new Date().toISOString().slice(0, 10) && (
                <p className="text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded-md px-3 py-1.5">
                  A venda será registrada em {new Date(dataVenda + 'T12:00:00').toLocaleDateString('pt-BR', { weekday: 'long', day: '2-digit', month: 'long', year: 'numeric' })}
                </p>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Formas de Pagamento */}
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base">Formas de Pagamento <span className="text-red-500">*</span></CardTitle>
          </CardHeader>
          <CardContent className="space-y-5">
            {temMarcado && !clienteId && (
              <div className="flex items-start gap-2 rounded-lg bg-red-50 border border-red-200 px-3 py-2">
                <AlertCircle className="w-4 h-4 text-red-500 mt-0.5 shrink-0" />
                <p className="text-sm text-red-700">Selecione um cliente acima para usar <strong>Marcar</strong></p>
              </div>
            )}

            {/* Formas principais */}
            <div className="space-y-2">
              <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide">Recebido pela loja</p>
              <div className="grid grid-cols-3 gap-2">
                {FORMAS_PRINCIPAIS.map((tipo) => {
                  const ativo = formasSelecionadas.has(tipo)
                  return (
                    <button key={tipo} type="button" onClick={() => toggleForma(tipo)}
                      className={`rounded-lg border-2 px-2 py-3 text-xs font-semibold text-center transition-all cursor-pointer select-none ${ativo ? COR_FORMA_ATIVA[tipo] : COR_FORMA[tipo]}`}
                    >
                      {labelFormaPagamento(tipo)}
                    </button>
                  )
                })}
              </div>
            </div>

            {/* Formas de controle */}
            <div className="space-y-2">
              <div className="flex items-center gap-1.5">
                <p className="text-xs font-semibold text-gray-400 uppercase tracking-wide">Controle (cobrado do cliente)</p>
                <Info className="w-3.5 h-3.5 text-gray-400" />
              </div>
              <p className="text-xs text-gray-400 -mt-1">Não conta no total do caixa — serve para conferir o bruto cobrado vs. o líquido recebido</p>
              <div className="grid grid-cols-3 gap-2">
                {FORMAS_CONTROLE.map((tipo) => {
                  const ativo = formasSelecionadas.has(tipo)
                  return (
                    <button key={tipo} type="button" onClick={() => toggleForma(tipo)}
                      className={`rounded-lg border-2 px-2 py-3 text-xs font-semibold text-center transition-all cursor-pointer select-none ${ativo ? COR_FORMA_ATIVA[tipo] : COR_FORMA[tipo]}`}
                    >
                      {labelFormaPagamento(tipo)}
                    </button>
                  )
                })}
              </div>
            </div>

            {/* Inputs de valor */}
            {formasSelecionadas.size > 0 && (
              <div className="space-y-3">
                {TODAS_FORMAS.filter(t => formasSelecionadas.has(t)).map((tipo) => (
                  <div key={tipo} className="flex items-center gap-3">
                    <span className={`inline-flex items-center rounded-full border px-3 py-1 text-xs font-semibold whitespace-nowrap ${COR_FORMA[tipo]}`}>
                      {labelFormaPagamento(tipo)}
                      {apenasControle(tipo) && <span className="ml-1 text-gray-400">(ref.)</span>}
                    </span>
                    <div className="relative flex-1">
                      <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500 text-sm font-medium">R$</span>
                      <Input type="number" inputMode="decimal" step="0.01" min="0"
                        value={valoresPagamento[tipo]}
                        onChange={(e) => {
                          setValoresPagamento((v) => ({ ...v, [tipo]: e.target.value }))
                          if (!apenasControle(tipo)) {
                            setErros((err) => { const n = { ...err }; delete n.pagamentos; return n })
                          }
                        }}
                        placeholder="0,00" className="h-10 pl-9"
                      />
                    </div>
                  </div>
                ))}

                {/* Total da Venda */}
                <div className="rounded-xl bg-gray-900 text-white px-5 py-4 flex items-center justify-between">
                  <span className="text-sm font-medium text-gray-300">Total da Venda</span>
                  <span className="text-3xl font-bold tracking-tight">{formatarMoeda(total)}</span>
                </div>
              </div>
            )}

            {erros.pagamentos && (
              <p className="text-sm text-red-600 flex items-center gap-1">
                <AlertCircle className="w-3.5 h-3.5" />{erros.pagamentos}
              </p>
            )}
          </CardContent>
        </Card>

        {/* Agendamento de parcelas do fiado */}
        {temMarcado && clienteId && (
          <Card className="border-orange-200">
            <CardHeader className="pb-2">
              <div className="flex items-center justify-between">
                <CardTitle className="text-base flex items-center gap-2">
                  <Calendar className="w-4 h-4 text-orange-500" />
                  Agendamento de Vencimento
                  <span className="text-gray-400 font-normal text-xs">(opcional)</span>
                </CardTitle>
                <button
                  type="button"
                  onClick={() => setUsarParcelas(v => !v)}
                  className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors focus:outline-none ${usarParcelas ? 'bg-orange-500' : 'bg-gray-200'}`}
                  role="switch"
                  aria-checked={usarParcelas}
                >
                  <span className={`pointer-events-none inline-block h-4 w-4 rounded-full bg-white shadow-sm transition-transform ${usarParcelas ? 'translate-x-4' : 'translate-x-0'}`} />
                </button>
              </div>
            </CardHeader>
            {usarParcelas && (
              <CardContent className="space-y-3">
                <p className="text-xs text-gray-500">
                  Defina uma ou mais datas com valores para lembrar quando cobrar. O valor total marcado é{' '}
                  <span className="font-semibold text-orange-700">{formatarMoeda(valorMarcado)}</span>.
                </p>
                <div className="space-y-2">
                  {parcelas.map((p, idx) => (
                    <div key={idx} className="flex items-center gap-2">
                      <span className="text-xs text-gray-400 w-6 text-right shrink-0">{idx + 1}.</span>
                      <input
                        type="date"
                        value={p.dataVencimento}
                        onChange={e => atualizarParcela(idx, 'dataVencimento', e.target.value)}
                        className="flex-1 h-9 rounded-md border border-input bg-background px-3 text-sm focus:outline-none focus:ring-2 focus:ring-orange-400"
                      />
                      <div className="relative w-32 shrink-0">
                        <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500 text-sm font-medium">R$</span>
                        <input
                          type="number"
                          inputMode="decimal"
                          step="0.01"
                          min="0"
                          value={p.valor}
                          onChange={e => atualizarParcela(idx, 'valor', e.target.value)}
                          placeholder="0,00"
                          className="h-9 w-full rounded-md border border-input bg-background pl-9 pr-3 text-sm focus:outline-none focus:ring-2 focus:ring-orange-400"
                        />
                      </div>
                      {parcelas.length > 1 && (
                        <button
                          type="button"
                          onClick={() => removerParcela(idx)}
                          className="p-1.5 text-gray-400 hover:text-red-500 transition-colors"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={adicionarParcela}
                  className="flex items-center gap-1.5 text-sm text-orange-600 hover:text-orange-700 font-medium"
                >
                  <Plus className="w-4 h-4" />
                  Adicionar parcela
                </button>
                <div className={`rounded-lg px-4 py-2.5 text-sm font-medium flex items-center justify-between ${
                  Math.abs(diferencaParcelas) <= 0.01
                    ? 'bg-green-50 text-green-800 border border-green-200'
                    : diferencaParcelas > 0
                    ? 'bg-amber-50 text-amber-800 border border-amber-200'
                    : 'bg-red-50 text-red-800 border border-red-200'
                }`}>
                  <span>
                    {Math.abs(diferencaParcelas) <= 0.01
                      ? 'Parcelas cobrem o valor marcado'
                      : diferencaParcelas > 0
                      ? 'Falta alocar:'
                      : 'Excesso:'}
                  </span>
                  {Math.abs(diferencaParcelas) > 0.01 && (
                    <span className="font-bold">{formatarMoeda(Math.abs(diferencaParcelas))}</span>
                  )}
                  {Math.abs(diferencaParcelas) <= 0.01 && <span className="text-green-600">✓</span>}
                </div>
              </CardContent>
            )}
          </Card>
        )}

        {/* Ações */}
        <div className="flex gap-3 justify-end pb-6">
          <Link href="/vendas" className={buttonVariants({ variant: 'outline' })}>Cancelar</Link>
          <Button type="submit" disabled={salvando} className="gap-2 min-w-[150px]">
            {salvando && <Loader2 className="w-4 h-4 animate-spin" />}
            {salvando ? 'Registrando...' : 'Registrar Venda'}
          </Button>
        </div>
      </form>
    </div>
  )
}

export default function NovaVendaPage() {
  return (
    <Suspense fallback={<div className="max-w-2xl mx-auto py-10 text-center text-gray-400">Carregando...</div>}>
      <NovaVendaInner />
    </Suspense>
  )
}
