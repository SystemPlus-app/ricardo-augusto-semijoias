'use client'

import { useEffect, useState } from 'react'
import { toast } from 'sonner'
import { Plus, Truck, CreditCard, CheckCircle, XCircle, AlertCircle, Loader2, Building2 } from 'lucide-react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Separator } from '@/components/ui/separator'
import {
  buscarFornecedores, criarFornecedor,
  buscarContasPagar, criarContaPagar, pagarConta, cancelarConta,
} from '@/lib/services/fornecedores'
import { formatarMoeda } from '@/lib/utils'
import type { Fornecedor, ContaPagar, ContaPagarInput, FornecedorInput } from '@/types'

type AbaAtiva = 'contas' | 'fornecedores'
type FiltroStatus = 'todas' | 'pendente' | 'vencida' | 'pago'

function hoje(): string {
  return new Date().toISOString().slice(0, 10)
}

function formatarDataBR(data: string): string {
  if (!data) return '—'
  const [y, m, d] = data.split('-')
  return `${d}/${m}/${y}`
}

function statusConta(conta: ContaPagar): 'pago' | 'vencida' | 'pendente' {
  if (conta.status === 'pago') return 'pago'
  if (conta.dataVencimento < hoje()) return 'vencida'
  return 'pendente'
}

function BadgeStatus({ conta }: { conta: ContaPagar }) {
  const s = statusConta(conta)
  if (s === 'pago') return <Badge className="bg-green-100 text-green-800 border-green-200 hover:bg-green-100">Pago</Badge>
  if (s === 'vencida') return <Badge className="bg-red-100 text-red-800 border-red-200 hover:bg-red-100">Vencida</Badge>
  return <Badge className="bg-amber-100 text-amber-800 border-amber-200 hover:bg-amber-100">Pendente</Badge>
}

export default function FornecedoresPage() {
  const [aba, setAba] = useState<AbaAtiva>('contas')
  const [filtro, setFiltro] = useState<FiltroStatus>('todas')

  const [fornecedores, setFornecedores] = useState<Fornecedor[]>([])
  const [contas, setContas] = useState<ContaPagar[]>([])
  const [carregando, setCarregando] = useState(true)

  // Formulário nova conta
  const [modalConta, setModalConta] = useState(false)
  const [fornecedorId, setFornecedorId] = useState('')
  const [descricaoConta, setDescricaoConta] = useState('')
  const [valorConta, setValorConta] = useState('')
  const [vencimentoConta, setVencimentoConta] = useState('')
  const [observacoesConta, setObservacoesConta] = useState('')
  const [salvandoConta, setSalvandoConta] = useState(false)

  // Formulário novo fornecedor
  const [modalFornecedor, setModalFornecedor] = useState(false)
  const [nomeFornecedor, setNomeFornecedor] = useState('')
  const [telefoneFornecedor, setTelefoneFornecedor] = useState('')
  const [emailFornecedor, setEmailFornecedor] = useState('')
  const [obsFornecedor, setObsFornecedor] = useState('')
  const [salvandoFornecedor, setSalvandoFornecedor] = useState(false)

  async function carregar() {
    setCarregando(true)
    try {
      const [f, c] = await Promise.all([buscarFornecedores(), buscarContasPagar()])
      setFornecedores(f)
      setContas(c.filter(c => c.status !== 'cancelado'))
    } finally {
      setCarregando(false)
    }
  }

  useEffect(() => { carregar() }, [])

  // Métricas
  const contasAtivas = contas.filter(c => c.status !== 'cancelado')
  const totalPendente = contasAtivas.filter(c => c.status === 'pendente').reduce((s, c) => s + c.valor, 0)
  const totalVencido = contasAtivas.filter(c => statusConta(c) === 'vencida').reduce((s, c) => s + c.valor, 0)
  const totalPagoMes = contasAtivas
    .filter(c => c.status === 'pago' && c.dataVencimento.slice(0, 7) === hoje().slice(0, 7))
    .reduce((s, c) => s + c.valor, 0)

  const contasFiltradas = contasAtivas.filter(c => {
    if (filtro === 'todas') return true
    if (filtro === 'pago') return c.status === 'pago'
    if (filtro === 'vencida') return statusConta(c) === 'vencida'
    if (filtro === 'pendente') return c.status === 'pendente' && statusConta(c) !== 'vencida'
    return true
  })

  async function handleCriarConta() {
    if (!descricaoConta.trim()) { toast.error('Informe a descrição'); return }
    const valor = parseFloat(valorConta.replace(',', '.'))
    if (!valor || valor <= 0) { toast.error('Informe um valor válido'); return }
    if (!vencimentoConta) { toast.error('Informe a data de vencimento'); return }

    setSalvandoConta(true)
    try {
      const fornSelecionado = fornecedores.find(f => f.id === fornecedorId)
      const dados: ContaPagarInput = {
        descricao: descricaoConta.trim(),
        valor,
        dataVencimento: vencimentoConta,
        fornecedorId: fornSelecionado?.id,
        fornecedorNome: fornSelecionado?.nome,
        observacoes: observacoesConta.trim() || undefined,
      }
      await criarContaPagar(dados)
      toast.success('Conta criada!')
      setModalConta(false)
      setDescricaoConta(''); setValorConta(''); setVencimentoConta(''); setFornecedorId(''); setObservacoesConta('')
      carregar()
    } finally {
      setSalvandoConta(false)
    }
  }

  async function handleCriarFornecedor() {
    if (!nomeFornecedor.trim()) { toast.error('Informe o nome do fornecedor'); return }
    setSalvandoFornecedor(true)
    try {
      const dados: FornecedorInput = {
        nome: nomeFornecedor.trim(),
        telefone: telefoneFornecedor.trim() || undefined,
        email: emailFornecedor.trim() || undefined,
        observacoes: obsFornecedor.trim() || undefined,
      }
      await criarFornecedor(dados)
      toast.success('Fornecedor criado!')
      setModalFornecedor(false)
      setNomeFornecedor(''); setTelefoneFornecedor(''); setEmailFornecedor(''); setObsFornecedor('')
      carregar()
    } finally {
      setSalvandoFornecedor(false)
    }
  }

  async function handlePagarConta(id: string) {
    try {
      await pagarConta(id)
      toast.success('Conta marcada como paga!')
      carregar()
    } catch {
      toast.error('Erro ao marcar como paga')
    }
  }

  async function handleCancelarConta(id: string) {
    try {
      await cancelarConta(id)
      toast.success('Conta cancelada')
      carregar()
    } catch {
      toast.error('Erro ao cancelar conta')
    }
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Fornecedores & Contas a Pagar</h1>
          <p className="text-sm text-gray-500 mt-0.5">Controle de fornecedores e obrigações financeiras</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={() => setModalFornecedor(true)} className="gap-2">
            <Building2 className="w-4 h-4" />
            Novo Fornecedor
          </Button>
          <Button onClick={() => setModalConta(true)} className="gap-2">
            <Plus className="w-4 h-4" />
            Nova Conta
          </Button>
        </div>
      </div>

      {/* Cards de métricas */}
      {!carregando && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <Card>
            <CardContent className="pt-5">
              <p className="text-xs text-gray-500 font-medium uppercase tracking-wide">A pagar (pendente)</p>
              <p className="text-2xl font-bold text-amber-700 mt-1">{formatarMoeda(totalPendente)}</p>
            </CardContent>
          </Card>
          <Card className="border-red-200">
            <CardContent className="pt-5">
              <p className="text-xs text-red-500 font-medium uppercase tracking-wide">Vencido</p>
              <p className="text-2xl font-bold text-red-700 mt-1">{formatarMoeda(totalVencido)}</p>
            </CardContent>
          </Card>
          <Card className="border-green-200">
            <CardContent className="pt-5">
              <p className="text-xs text-green-600 font-medium uppercase tracking-wide">Pago este mês</p>
              <p className="text-2xl font-bold text-green-700 mt-1">{formatarMoeda(totalPagoMes)}</p>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Abas */}
      <div className="flex gap-1 border-b">
        {([['contas', 'Contas a Pagar', CreditCard], ['fornecedores', 'Fornecedores', Truck]] as const).map(([id, label, Icon]) => (
          <button
            key={id}
            onClick={() => setAba(id)}
            className={`flex items-center gap-2 px-4 py-2.5 text-sm font-medium border-b-2 transition-colors ${
              aba === id
                ? 'border-gray-900 text-gray-900'
                : 'border-transparent text-gray-500 hover:text-gray-700'
            }`}
          >
            <Icon className="w-4 h-4" />
            {label}
          </button>
        ))}
      </div>

      {/* Tab: Contas a Pagar */}
      {aba === 'contas' && (
        <div className="space-y-4">
          {/* Filtros */}
          <div className="flex gap-2 flex-wrap">
            {([['todas', 'Todas'], ['pendente', 'Pendentes'], ['vencida', 'Vencidas'], ['pago', 'Pagas']] as const).map(([val, label]) => (
              <button
                key={val}
                onClick={() => setFiltro(val)}
                className={`rounded-full px-3 py-1 text-xs font-medium transition-colors ${
                  filtro === val
                    ? 'bg-gray-900 text-white'
                    : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {carregando ? (
            <div className="flex items-center justify-center py-12 text-gray-400">
              <Loader2 className="w-6 h-6 animate-spin mr-2" /> Carregando...
            </div>
          ) : contasFiltradas.length === 0 ? (
            <div className="py-12 text-center text-gray-400">
              <CreditCard className="w-10 h-10 mx-auto mb-3 opacity-30" />
              <p className="text-sm">Nenhuma conta encontrada</p>
              <Button variant="outline" className="mt-4" onClick={() => setModalConta(true)}>
                <Plus className="w-4 h-4 mr-2" /> Nova Conta a Pagar
              </Button>
            </div>
          ) : (
            <Card>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Descrição</TableHead>
                    <TableHead>Fornecedor</TableHead>
                    <TableHead>Vencimento</TableHead>
                    <TableHead>Valor</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Ações</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {contasFiltradas.map(conta => (
                    <TableRow key={conta.id}>
                      <TableCell className="font-medium">
                        <div>
                          <p>{conta.descricao}</p>
                          {conta.observacoes && <p className="text-xs text-gray-400">{conta.observacoes}</p>}
                        </div>
                      </TableCell>
                      <TableCell className="text-sm text-gray-500">{conta.fornecedorNome ?? '—'}</TableCell>
                      <TableCell className={`text-sm font-medium ${statusConta(conta) === 'vencida' ? 'text-red-600' : 'text-gray-700'}`}>
                        {formatarDataBR(conta.dataVencimento)}
                      </TableCell>
                      <TableCell className="font-semibold">{formatarMoeda(conta.valor)}</TableCell>
                      <TableCell><BadgeStatus conta={conta} /></TableCell>
                      <TableCell className="text-right">
                        {conta.status === 'pendente' && (
                          <div className="flex justify-end gap-1">
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => handlePagarConta(conta.id)}
                              className="gap-1 text-green-700 border-green-300 hover:bg-green-50"
                            >
                              <CheckCircle className="w-3.5 h-3.5" />
                              Pago
                            </Button>
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => handleCancelarConta(conta.id)}
                              className="text-gray-400 hover:text-red-600"
                            >
                              <XCircle className="w-3.5 h-3.5" />
                            </Button>
                          </div>
                        )}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </Card>
          )}
        </div>
      )}

      {/* Tab: Fornecedores */}
      {aba === 'fornecedores' && (
        <div className="space-y-4">
          {carregando ? (
            <div className="flex items-center justify-center py-12 text-gray-400">
              <Loader2 className="w-6 h-6 animate-spin mr-2" /> Carregando...
            </div>
          ) : fornecedores.filter(f => f.ativo).length === 0 ? (
            <div className="py-12 text-center text-gray-400">
              <Truck className="w-10 h-10 mx-auto mb-3 opacity-30" />
              <p className="text-sm">Nenhum fornecedor cadastrado</p>
              <Button variant="outline" className="mt-4" onClick={() => setModalFornecedor(true)}>
                <Plus className="w-4 h-4 mr-2" /> Novo Fornecedor
              </Button>
            </div>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2">
              {fornecedores.filter(f => f.ativo).map(f => (
                <Card key={f.id}>
                  <CardContent className="pt-4">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="font-semibold text-gray-900">{f.nome}</p>
                        {f.telefone && <p className="text-sm text-gray-500 mt-0.5">{f.telefone}</p>}
                        {f.email && <p className="text-xs text-gray-400">{f.email}</p>}
                        {f.observacoes && <p className="text-xs text-gray-400 mt-1">{f.observacoes}</p>}
                      </div>
                      <Badge variant="outline" className="text-xs shrink-0">Ativo</Badge>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Modal: Nova Conta a Pagar */}
      {modalConta && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center px-4"
          style={{ background: 'rgba(0,0,0,0.4)' }}
          onClick={() => setModalConta(false)}
        >
          <div
            className="w-full max-w-md bg-white rounded-2xl shadow-2xl p-6 space-y-4"
            onClick={e => e.stopPropagation()}
          >
            <h2 className="text-lg font-bold text-gray-900">Nova Conta a Pagar</h2>
            <Separator />

            <div className="space-y-3">
              <div className="space-y-1.5">
                <Label>Fornecedor <span className="text-gray-400 text-xs font-normal">(opcional)</span></Label>
                <Select value={fornecedorId || 'nenhum'} onValueChange={(v) => setFornecedorId(!v || v === 'nenhum' ? '' : v)}>
                  <SelectTrigger><SelectValue placeholder="Selecione um fornecedor..." /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="nenhum">Sem fornecedor</SelectItem>
                    {fornecedores.filter(f => f.ativo).map(f => (
                      <SelectItem key={f.id} value={f.id}>{f.nome}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5">
                <Label>Descrição <span className="text-red-500">*</span></Label>
                <Input
                  value={descricaoConta}
                  onChange={e => setDescricaoConta(e.target.value)}
                  placeholder="Ex: Reposição de estoque, aluguel..."
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label>Valor (R$) <span className="text-red-500">*</span></Label>
                  <div className="relative">
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500 text-sm">R$</span>
                    <Input
                      type="number" inputMode="decimal" step="0.01" min="0"
                      value={valorConta}
                      onChange={e => setValorConta(e.target.value)}
                      placeholder="0,00" className="pl-9"
                    />
                  </div>
                </div>
                <div className="space-y-1.5">
                  <Label>Vencimento <span className="text-red-500">*</span></Label>
                  <input
                    type="date"
                    value={vencimentoConta}
                    onChange={e => setVencimentoConta(e.target.value)}
                    className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label>Observações <span className="text-gray-400 text-xs font-normal">(opcional)</span></Label>
                <Textarea
                  value={observacoesConta}
                  onChange={e => setObservacoesConta(e.target.value)}
                  placeholder="Notas adicionais..." className="min-h-16"
                />
              </div>
            </div>

            <div className="flex gap-2 justify-end pt-2">
              <Button variant="outline" onClick={() => setModalConta(false)}>Cancelar</Button>
              <Button onClick={handleCriarConta} disabled={salvandoConta} className="gap-2">
                {salvandoConta && <Loader2 className="w-4 h-4 animate-spin" />}
                Criar Conta
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Modal: Novo Fornecedor */}
      {modalFornecedor && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center px-4"
          style={{ background: 'rgba(0,0,0,0.4)' }}
          onClick={() => setModalFornecedor(false)}
        >
          <div
            className="w-full max-w-md bg-white rounded-2xl shadow-2xl p-6 space-y-4"
            onClick={e => e.stopPropagation()}
          >
            <h2 className="text-lg font-bold text-gray-900">Novo Fornecedor</h2>
            <Separator />

            <div className="space-y-3">
              <div className="space-y-1.5">
                <Label>Nome <span className="text-red-500">*</span></Label>
                <Input
                  value={nomeFornecedor}
                  onChange={e => setNomeFornecedor(e.target.value)}
                  placeholder="Nome do fornecedor"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label>Telefone</Label>
                  <Input value={telefoneFornecedor} onChange={e => setTelefoneFornecedor(e.target.value)} placeholder="(00) 00000-0000" />
                </div>
                <div className="space-y-1.5">
                  <Label>E-mail</Label>
                  <Input type="email" value={emailFornecedor} onChange={e => setEmailFornecedor(e.target.value)} placeholder="email@..." />
                </div>
              </div>
              <div className="space-y-1.5">
                <Label>Observações</Label>
                <Textarea value={obsFornecedor} onChange={e => setObsFornecedor(e.target.value)} placeholder="Notas..." className="min-h-16" />
              </div>
            </div>

            <div className="flex gap-2 justify-end pt-2">
              <Button variant="outline" onClick={() => setModalFornecedor(false)}>Cancelar</Button>
              <Button onClick={handleCriarFornecedor} disabled={salvandoFornecedor} className="gap-2">
                {salvandoFornecedor && <Loader2 className="w-4 h-4 animate-spin" />}
                Criar Fornecedor
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
