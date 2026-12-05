'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { ArrowLeft, Loader2, AlertCircle, CalendarClock } from 'lucide-react'
import { toast } from 'sonner'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button, buttonVariants } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { buscarClientes } from '@/lib/services/clientes'
import { criarOS } from '@/lib/services/os'
import { formatarMoeda, labelFormaPagamento } from '@/lib/utils'
import type { Cliente, FormaPagamentoTipo, OSInput } from '@/types'
import { Timestamp } from 'firebase/firestore'

const FORMAS_PAGAMENTO: FormaPagamentoTipo[] = ['dinheiro', 'getnet', 'rede', 'cielo', 'pix', 'marcado']

export default function NovaOSPage() {
  const router = useRouter()

  const [clientes, setClientes] = useState<Cliente[]>([])
  const [carregandoClientes, setCarregandoClientes] = useState(true)

  const [clienteId, setClienteId] = useState('')
  const [descricao, setDescricao] = useState('')
  const [valorTotalStr, setValorTotalStr] = useState('')
  const [depositoStr, setDepositoStr] = useState('0')
  const [formaPagamentoEntrada, setFormaPagamentoEntrada] = useState<FormaPagamentoTipo | ''>('')
  const [observacoes, setObservacoes] = useState('')
  const [prazo, setPrazo] = useState('')
  const [cortesia, setCortesia] = useState(false)
  const [garantia, setGarantia] = useState(false)

  const [erros, setErros] = useState<Record<string, string>>({})
  const [salvando, setSalvando] = useState(false)

  useEffect(() => {
    buscarClientes()
      .then(setClientes)
      .catch(() => toast.error('Erro ao carregar clientes'))
      .finally(() => setCarregandoClientes(false))
  }, [])

  const valorTotal = parseFloat(valorTotalStr.replace(',', '.')) || 0
  const deposito = parseFloat(depositoStr.replace(',', '.')) || 0
  const saldoRestante = Math.max(0, valorTotal - deposito)

  const clienteSelecionado = clientes.find(c => c.id === clienteId)

  function limparErro(campo: string) {
    setErros(e => { const n = { ...e }; delete n[campo]; return n })
  }

  function validar(): boolean {
    const novosErros: Record<string, string> = {}

    if (!clienteId) {
      novosErros.cliente = 'Selecione um cliente'
    }
    if (!descricao.trim()) {
      novosErros.descricao = 'Informe a descrição do item/conserto'
    }
    if (!cortesia && !garantia && (!valorTotalStr || valorTotal <= 0)) {
      novosErros.valorTotal = 'Informe um valor total maior que zero'
    }
    if (deposito < 0) {
      novosErros.deposito = 'O depósito não pode ser negativo'
    }
    if (deposito > valorTotal) {
      novosErros.deposito = 'O depósito não pode ser maior que o valor total'
    }
    if (deposito > 0 && !formaPagamentoEntrada) {
      novosErros.formaPagamentoEntrada = 'Selecione a forma de pagamento do depósito'
    }

    setErros(novosErros)
    return Object.keys(novosErros).length === 0
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!validar()) return

    setSalvando(true)
    try {
      const dados: OSInput = {
        clienteId,
        clienteNome: clienteSelecionado?.nome ?? '',
        descricao: descricao.trim(),
        valorTotal: cortesia || garantia ? 0 : valorTotal,
        deposito: cortesia || garantia ? 0 : deposito,
        cortesia: cortesia || undefined,
        garantia: garantia || undefined,
        observacoes: observacoes.trim() || undefined,
        formaPagamentoEntrada: !cortesia && !garantia && deposito > 0 && formaPagamentoEntrada ? formaPagamentoEntrada : undefined,
        prazo: prazo ? Timestamp.fromDate(new Date(prazo + 'T23:59:59')) : undefined,
      }

      const id = await criarOS(dados)
      toast.success('Ordem de serviço criada com sucesso!')
      router.push(`/consertos/${id}`)
    } catch (erro) {
      console.error('Erro ao criar OS:', erro)
      toast.error('Erro ao criar OS. Tente novamente.')
    } finally {
      setSalvando(false)
    }
  }

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      {/* Cabeçalho */}
      <div className="flex items-center gap-3">
        <Link href="/consertos" className={buttonVariants({ variant: 'outline', size: 'icon' })}>
          <ArrowLeft className="w-4 h-4" />
        </Link>
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Nova Ordem de Serviço</h1>
          <p className="text-sm text-gray-500 mt-0.5">Registre um novo conserto</p>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-5">
        {/* Cliente */}
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base">Cliente</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="space-y-1.5">
              <Label htmlFor="cliente">
                Cliente <span className="text-red-500">*</span>
              </Label>
              <Select
                value={clienteId || ''}
                onValueChange={(val) => {
                  setClienteId(val ?? '')
                  limparErro('cliente')
                }}
              >
                <SelectTrigger className="w-full h-10">
                  <SelectValue placeholder="Selecione um cliente..." />
                </SelectTrigger>
                <SelectContent>
                  {carregandoClientes ? (
                    <SelectItem value="__loading__" disabled>
                      Carregando clientes...
                    </SelectItem>
                  ) : (
                    clientes
                      .filter(c => c.ativo)
                      .map(c => (
                        <SelectItem key={c.id} value={c.id}>
                          {c.nome}
                        </SelectItem>
                      ))
                  )}
                </SelectContent>
              </Select>
              {erros.cliente && (
                <p className="text-sm text-red-600 flex items-center gap-1">
                  <AlertCircle className="w-3.5 h-3.5" />
                  {erros.cliente}
                </p>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Descrição */}
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base">Descrição do Conserto</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-1.5">
              <Label htmlFor="descricao">
                Descrição <span className="text-red-500">*</span>
              </Label>
              <Textarea
                id="descricao"
                value={descricao}
                onChange={(e) => {
                  setDescricao(e.target.value)
                  limparErro('descricao')
                }}
                placeholder="Ex: anel de ouro com pedra solta, pulseira com fecho quebrado..."
                className="min-h-24"
                aria-invalid={!!erros.descricao}
              />
              {erros.descricao && (
                <p className="text-sm text-red-600 flex items-center gap-1">
                  <AlertCircle className="w-3.5 h-3.5" />
                  {erros.descricao}
                </p>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Cortesia / Garantia */}
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base">Tipo de Atendimento</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="flex gap-4 flex-wrap">
              <label className="flex items-center gap-2 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={cortesia}
                  onChange={e => {
                    setCortesia(e.target.checked)
                    if (e.target.checked) setGarantia(false)
                  }}
                  className="h-4 w-4 rounded border-gray-300 accent-rose-600"
                />
                <span className="text-sm font-medium text-rose-700">Cortesia</span>
                <span className="text-xs text-gray-400">(sem cobrança)</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={garantia}
                  onChange={e => {
                    setGarantia(e.target.checked)
                    if (e.target.checked) setCortesia(false)
                  }}
                  className="h-4 w-4 rounded border-gray-300 accent-blue-600"
                />
                <span className="text-sm font-medium text-blue-700">Garantia</span>
                <span className="text-xs text-gray-400">(sem cobrança)</span>
              </label>
            </div>
            {(cortesia || garantia) && (
              <p className="text-xs text-gray-500 bg-gray-50 border border-gray-200 rounded-md px-3 py-2">
                Valor zerado automaticamente — {cortesia ? 'atendimento por cortesia' : 'conserto em garantia'}.
              </p>
            )}
          </CardContent>
        </Card>

        {/* Valores */}
        <Card className={(cortesia || garantia) ? 'opacity-50 pointer-events-none' : ''}>
          <CardHeader className="pb-2">
            <CardTitle className="text-base">Valores</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              {/* Valor Total */}
              <div className="space-y-1.5">
                <Label htmlFor="valorTotal">
                  Valor Total (R$){' '}
                  {cortesia || garantia
                    ? <span className="text-gray-400 font-normal text-xs">(não aplicável)</span>
                    : <span className="text-red-500">*</span>}
                </Label>
                <div className="relative">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500 text-sm font-medium">
                    R$
                  </span>
                  <Input
                    id="valorTotal"
                    type="number"
                    inputMode="decimal"
                    step="0.01"
                    min="0.01"
                    value={valorTotalStr}
                    onChange={(e) => {
                      setValorTotalStr(e.target.value)
                      limparErro('valorTotal')
                    }}
                    placeholder="0,00"
                    className="h-10 pl-9"
                    aria-invalid={!!erros.valorTotal}
                  />
                </div>
                {erros.valorTotal && (
                  <p className="text-xs text-red-600 flex items-center gap-1">
                    <AlertCircle className="w-3 h-3" />
                    {erros.valorTotal}
                  </p>
                )}
              </div>

              {/* Depósito */}
              <div className="space-y-1.5">
                <Label htmlFor="deposito">
                  Depósito (R$){' '}
                  <span className="text-gray-400 font-normal text-xs">(opcional)</span>
                </Label>
                <div className="relative">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500 text-sm font-medium">
                    R$
                  </span>
                  <Input
                    id="deposito"
                    type="number"
                    inputMode="decimal"
                    step="0.01"
                    min="0"
                    value={depositoStr}
                    onChange={(e) => {
                      setDepositoStr(e.target.value)
                      limparErro('deposito')
                      limparErro('formaPagamentoEntrada')
                    }}
                    placeholder="0,00"
                    className="h-10 pl-9"
                    aria-invalid={!!erros.deposito}
                  />
                </div>
                {erros.deposito && (
                  <p className="text-xs text-red-600 flex items-center gap-1">
                    <AlertCircle className="w-3 h-3" />
                    {erros.deposito}
                  </p>
                )}
              </div>
            </div>

            {/* Forma de pagamento da entrada (só aparece se depósito > 0) */}
            {deposito > 0 && (
              <div className="space-y-1.5">
                <Label htmlFor="formaPagamentoEntrada">
                  Forma de Pagamento do Depósito <span className="text-red-500">*</span>
                </Label>
                <Select
                  value={formaPagamentoEntrada}
                  onValueChange={(val) => {
                    setFormaPagamentoEntrada(val as FormaPagamentoTipo)
                    limparErro('formaPagamentoEntrada')
                  }}
                >
                  <SelectTrigger className="w-full h-10">
                    <SelectValue placeholder="Selecione..." />
                  </SelectTrigger>
                  <SelectContent>
                    {FORMAS_PAGAMENTO.map(fp => (
                      <SelectItem key={fp} value={fp}>
                        {labelFormaPagamento(fp)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {erros.formaPagamentoEntrada && (
                  <p className="text-sm text-red-600 flex items-center gap-1">
                    <AlertCircle className="w-3.5 h-3.5" />
                    {erros.formaPagamentoEntrada}
                  </p>
                )}
              </div>
            )}

            {/* Resumo financeiro */}
            {valorTotal > 0 && (
              <div className="rounded-xl bg-gray-900 text-white px-5 py-4 space-y-2">
                <div className="flex items-center justify-between text-sm text-gray-300">
                  <span>Valor Total</span>
                  <span className="font-semibold">{formatarMoeda(valorTotal)}</span>
                </div>
                {deposito > 0 && (
                  <div className="flex items-center justify-between text-sm text-gray-300">
                    <span>Depósito</span>
                    <span className="font-semibold text-green-400">- {formatarMoeda(deposito)}</span>
                  </div>
                )}
                <div className="flex items-center justify-between border-t border-white/20 pt-2">
                  <span className="text-sm font-medium text-gray-300">Saldo Restante</span>
                  <span className="text-2xl font-bold">
                    {formatarMoeda(saldoRestante)}
                  </span>
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Prazo */}
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base flex items-center gap-2">
              <CalendarClock className="w-4 h-4 text-amber-600" />
              Prazo de Entrega
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-1.5">
              <Label htmlFor="prazo">
                Data prevista{' '}
                <span className="text-gray-400 font-normal text-xs">(opcional)</span>
              </Label>
              <Input
                id="prazo"
                type="date"
                value={prazo}
                min={new Date().toISOString().slice(0, 10)}
                onChange={(e) => setPrazo(e.target.value)}
                className="h-10 w-full max-w-xs"
              />
              {prazo && (
                <p className="text-xs text-amber-700 flex items-center gap-1">
                  <CalendarClock className="w-3 h-3" />
                  Uma notificação aparecerá no painel quando faltarem 5 dias.
                </p>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Observações */}
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base">Observações</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-1.5">
              <Label htmlFor="observacoes">
                Observações{' '}
                <span className="text-gray-400 font-normal text-xs">(opcional)</span>
              </Label>
              <Textarea
                id="observacoes"
                value={observacoes}
                onChange={(e) => setObservacoes(e.target.value)}
                placeholder="Informações adicionais, prazo combinado, etc..."
                className="min-h-20"
              />
            </div>
          </CardContent>
        </Card>

        {/* Ações */}
        <div className="flex gap-3 justify-end pb-6">
          <Link href="/consertos" className={buttonVariants({ variant: 'outline' })}>
            Cancelar
          </Link>
          <Button type="submit" disabled={salvando} className="gap-2 min-w-[160px]">
            {salvando && <Loader2 className="w-4 h-4 animate-spin" />}
            {salvando ? 'Criando...' : 'Criar OS'}
          </Button>
        </div>
      </form>
    </div>
  )
}
