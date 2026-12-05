'use client'

import { useEffect, useState } from 'react'
import { useParams, useRouter } from 'next/navigation'
import Link from 'next/link'
import { ArrowLeft, Loader2, XCircle, AlertCircle, User, Printer, Pencil, Info } from 'lucide-react'
import { toast } from 'sonner'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button, buttonVariants } from '@/components/ui/button'
import { Separator } from '@/components/ui/separator'
import { Textarea } from '@/components/ui/textarea'
import { Label } from '@/components/ui/label'
import { Input } from '@/components/ui/input'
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
import { buscarVendaPorId, cancelarVenda, editarVenda } from '@/lib/services/vendas'
import { formatarMoeda, formatarDataHora, labelFormaPagamento, apenasControle } from '@/lib/utils'
import type { Venda, FormaPagamentoTipo } from '@/types'

const COR_FORMA: Record<string, string> = {
  dinheiro: 'bg-gray-100 text-gray-700 border-gray-200',
  getnet: 'bg-blue-100 text-blue-700 border-blue-200',
  getnet_recebido: 'bg-blue-100 text-blue-700 border-blue-200',
  rede: 'bg-purple-100 text-purple-700 border-purple-200',
  rede_recebido: 'bg-purple-100 text-purple-700 border-purple-200',
  pix: 'bg-green-100 text-green-700 border-green-200',
  pixnet: 'bg-teal-100 text-teal-700 border-teal-200',
  cielo: 'bg-pink-100 text-pink-700 border-pink-200',
  pixnet_recebido: 'bg-teal-100 text-teal-700 border-teal-200',
  cielo_recebido: 'bg-pink-100 text-pink-700 border-pink-200',
  marcado: 'bg-orange-100 text-orange-700 border-orange-200',
}

const COR_FORMA_ATIVA: Record<string, string> = {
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
const FORMAS_PRINCIPAIS: FormaPagamentoTipo[] = [
  'dinheiro', 'getnet_recebido', 'rede_recebido', 'pixnet_recebido', 'cielo_recebido', 'pix', 'marcado',
]
const FORMAS_CONTROLE: FormaPagamentoTipo[] = ['getnet', 'rede', 'pixnet', 'cielo']
const TODAS_FORMAS: FormaPagamentoTipo[] = [...FORMAS_PRINCIPAIS, ...FORMAS_CONTROLE]

const EMPTY_VALORES: Record<FormaPagamentoTipo, string> = {
  dinheiro: '', getnet: '', rede: '', pix: '', pixnet: '', cielo: '', marcado: '',
getnet_recebido: '', rede_recebido: '', pixnet_recebido: '', cielo_recebido: '',
}

function toDateStr(d: Date) { return d.toISOString().slice(0, 10) }

function SkeletonDetail() {
  return (
    <div className="space-y-4">
      {Array.from({ length: 4 }).map((_, i) => (
        <div key={i} className="h-28 bg-gray-100 rounded-xl animate-pulse" />
      ))}
    </div>
  )
}

export default function VendaDetalhePage() {
  const params = useParams<{ id: string }>()
  const router = useRouter()
  const id = params.id

  const [venda, setVenda] = useState<Venda | null>(null)
  const [carregando, setCarregando] = useState(true)
  const [naoEncontrada, setNaoEncontrada] = useState(false)

  // Cancelamento
  const [dialogAberto, setDialogAberto] = useState(false)
  const [motivo, setMotivo] = useState('')
  const [erromotivo, setErroMotivo] = useState('')
  const [cancelando, setCancelando] = useState(false)

  // Edição
  const [editando, setEditando] = useState(false)
  const [salvandoEdicao, setSalvandoEdicao] = useState(false)
  const [editDataStr, setEditDataStr] = useState('')
  const [editFormas, setEditFormas] = useState<Set<FormaPagamentoTipo>>(new Set())
  const [editValores, setEditValores] = useState<Record<FormaPagamentoTipo, string>>(EMPTY_VALORES)
  const [erroEdicao, setErroEdicao] = useState('')

  useEffect(() => {
    if (!id) return
    buscarVendaPorId(id)
      .then((v) => {
        if (!v) setNaoEncontrada(true)
        else setVenda(v)
      })
      .catch(() => setNaoEncontrada(true))
      .finally(() => setCarregando(false))
  }, [id])

  function iniciarEdicao() {
    if (!venda) return
    setEditDataStr(toDateStr(venda.criadaEm.toDate()))
    const formas = new Set<FormaPagamentoTipo>()
    const valores = { ...EMPTY_VALORES }
    venda.formasPagamento.forEach(fp => {
      if (TODAS_FORMAS.includes(fp.tipo as FormaPagamentoTipo)) {
        formas.add(fp.tipo as FormaPagamentoTipo)
        valores[fp.tipo as FormaPagamentoTipo] = fp.valor.toFixed(2).replace('.', ',')
      }
    })
    setEditFormas(formas)
    setEditValores(valores)
    setErroEdicao('')
    setEditando(true)
  }

  function toggleFormaEdit(tipo: FormaPagamentoTipo) {
    setEditFormas(prev => {
      const novo = new Set(prev)
      if (novo.has(tipo)) {
        novo.delete(tipo)
        setEditValores(v => ({ ...v, [tipo]: '' }))
      } else {
        novo.add(tipo)
      }
      return novo
    })
    setErroEdicao('')
  }

  const FORMAS_RECEBIDAS: FormaPagamentoTipo[] = [
    'dinheiro', 'getnet_recebido', 'rede_recebido', 'pixnet_recebido', 'cielo_recebido', 'pix',
  ]
  const totalEdit = FORMAS_RECEBIDAS
    .filter(t => editFormas.has(t))
    .reduce((s, t) => s + (parseFloat(editValores[t].replace(',', '.')) || 0), 0)
  const valorMarcadoEdit = editFormas.has('marcado')
    ? (parseFloat(editValores['marcado'].replace(',', '.')) || 0)
    : 0

  async function salvarEdicao() {
    const temPrincipal = FORMAS_PRINCIPAIS.some(f => editFormas.has(f))
    if (!temPrincipal || (totalEdit <= 0 && valorMarcadoEdit <= 0)) {
      setErroEdicao('Selecione pelo menos uma forma de pagamento com valor maior que zero')
      return
    }
    setSalvandoEdicao(true)
    try {
      const formasPagamento = TODAS_FORMAS
        .filter(t => editFormas.has(t))
        .map(tipo => ({ tipo, valor: parseFloat(editValores[tipo].replace(',', '.')) || 0 }))
        .filter(fp => fp.valor > 0 || apenasControle(fp.tipo))

      const [y, m, d] = editDataStr.split('-').map(Number)
      const novaData = new Date()
      novaData.setFullYear(y, m - 1, d)

      await editarVenda(id, {
        formasPagamento,
        total: totalEdit,
        subtotal: totalEdit,
        desconto: 0,
        criadaEm: novaData,
      })

      // Atualiza local
      setVenda(v => v ? {
        ...v,
        formasPagamento,
        total: totalEdit,
        subtotal: totalEdit,
        desconto: 0,
        criadaEm: { toDate: () => novaData } as never,
      } : v)
      toast.success('Venda atualizada com sucesso')
      setEditando(false)
    } catch (e) {
      console.error(e)
      toast.error('Erro ao salvar. Tente novamente.')
    } finally {
      setSalvandoEdicao(false)
    }
  }

  async function handleCancelar() {
    if (!motivo.trim()) {
      setErroMotivo('Informe o motivo do cancelamento')
      return
    }
    setCancelando(true)
    try {
      await cancelarVenda(id, motivo.trim())
      toast.success('Venda cancelada com sucesso')
      setVenda((v) => v ? { ...v, status: 'cancelada', motivoCancelamento: motivo.trim() } : v)
      setDialogAberto(false)
      setMotivo('')
    } catch (erro) {
      console.error('Erro ao cancelar venda:', erro)
      toast.error('Erro ao cancelar venda. Tente novamente.')
    } finally {
      setCancelando(false)
    }
  }

  if (carregando) {
    return (
      <div className="max-w-2xl mx-auto space-y-6">
        <div className="flex items-center gap-3">
          <Link href="/vendas" className={buttonVariants({ variant: 'outline', size: 'icon' })}>
            <ArrowLeft className="w-4 h-4" />
          </Link>
          <div className="h-7 bg-gray-200 rounded w-40 animate-pulse" />
        </div>
        <SkeletonDetail />
      </div>
    )
  }

  if (naoEncontrada || !venda) {
    return (
      <div className="max-w-2xl mx-auto space-y-6">
        <div className="flex items-center gap-3">
          <Link href="/vendas" className={buttonVariants({ variant: 'outline', size: 'icon' })}>
            <ArrowLeft className="w-4 h-4" />
          </Link>
          <h1 className="text-xl font-bold text-gray-900">Venda não encontrada</h1>
        </div>
        <Card>
          <CardContent className="py-16 text-center text-gray-400">
            <AlertCircle className="w-12 h-12 mx-auto mb-3 opacity-30" />
            <p className="text-base font-medium text-gray-500">Esta venda não existe ou foi removida.</p>
            <Link href="/vendas" className={buttonVariants({ variant: 'outline' }) + ' mt-4'}>
              Voltar às Vendas
            </Link>
          </CardContent>
        </Card>
      </div>
    )
  }

  const idCurto = venda.id.slice(-6).toUpperCase()
  const estaAtiva = venda.status === 'ativa'

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      {/* Cabeçalho */}
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Link href="/vendas" className={buttonVariants({ variant: 'outline', size: 'icon' })}>
            <ArrowLeft className="w-4 h-4" />
          </Link>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-2xl font-bold text-gray-900">Venda #{idCurto}</h1>
              {estaAtiva ? (
                <span className="inline-flex items-center rounded-full bg-green-100 text-green-800 border border-green-200 px-2.5 py-0.5 text-xs font-semibold">
                  Ativa
                </span>
              ) : (
                <span className="inline-flex items-center rounded-full bg-red-100 text-red-700 border border-red-200 px-2.5 py-0.5 text-xs font-semibold">
                  Cancelada
                </span>
              )}
            </div>
            <p className="text-sm text-gray-500 mt-0.5">
              {formatarDataHora(venda.criadaEm.toDate())}
            </p>
          </div>
        </div>

        <div className="flex gap-2 flex-wrap justify-end">
          <Link href={`/vendas/${venda.id}/recibo`} className={buttonVariants({ variant: 'outline' }) + ' gap-2'}>
            <Printer className="w-4 h-4" />
            Recibo
          </Link>
          {estaAtiva && !editando && (
            <Button variant="outline" onClick={iniciarEdicao} className="gap-2">
              <Pencil className="w-4 h-4" />
              Editar
            </Button>
          )}
          {estaAtiva && !editando && (
            <Button variant="destructive" onClick={() => setDialogAberto(true)} className="gap-2 shrink-0">
              <XCircle className="w-4 h-4" />
              Cancelar Venda
            </Button>
          )}
        </div>
      </div>

      {/* Aviso de cancelamento */}
      {!estaAtiva && venda.motivoCancelamento && (
        <div className="flex items-start gap-2 rounded-lg bg-red-50 border border-red-200 px-4 py-3">
          <XCircle className="w-4 h-4 text-red-500 mt-0.5 shrink-0" />
          <div>
            <p className="text-sm font-semibold text-red-800">Venda cancelada</p>
            <p className="text-sm text-red-700 mt-0.5">Motivo: {venda.motivoCancelamento}</p>
            {venda.canceladaEm && (
              <p className="text-xs text-red-500 mt-1">em {formatarDataHora(venda.canceladaEm.toDate())}</p>
            )}
          </div>
        </div>
      )}

      {/* ── MODO EDIÇÃO ── */}
      {editando && (
        <Card className="border-blue-200">
          <CardHeader className="pb-2">
            <CardTitle className="text-base text-blue-800 flex items-center gap-2">
              <Pencil className="w-4 h-4" />
              Editando Venda
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-5">
            {/* Data */}
            <div className="space-y-1.5">
              <Label>Data da Venda</Label>
              <input
                type="date"
                value={editDataStr}
                max={toDateStr(new Date())}
                onChange={e => setEditDataStr(e.target.value)}
                className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
              />
            </div>

            {/* Formas principais */}
            <div className="space-y-2">
              <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide">Recebido pela loja</p>
              <div className="grid grid-cols-3 gap-2">
                {FORMAS_PRINCIPAIS.map(tipo => {
                  const ativo = editFormas.has(tipo)
                  return (
                    <button key={tipo} type="button" onClick={() => toggleFormaEdit(tipo)}
                      className={`rounded-lg border-2 px-2 py-3 text-xs font-semibold text-center transition-all cursor-pointer select-none ${ativo ? (COR_FORMA_ATIVA[tipo] ?? '') : (COR_FORMA[tipo] ?? '')}`}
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
              <div className="grid grid-cols-3 gap-2">
                {FORMAS_CONTROLE.map(tipo => {
                  const ativo = editFormas.has(tipo)
                  return (
                    <button key={tipo} type="button" onClick={() => toggleFormaEdit(tipo)}
                      className={`rounded-lg border-2 px-2 py-3 text-xs font-semibold text-center transition-all cursor-pointer select-none ${ativo ? (COR_FORMA_ATIVA[tipo] ?? '') : (COR_FORMA[tipo] ?? '')}`}
                    >
                      {labelFormaPagamento(tipo)}
                    </button>
                  )
                })}
              </div>
            </div>

            {/* Valores por forma */}
            {editFormas.size > 0 && (
              <div className="space-y-3">
                {TODAS_FORMAS.filter(t => editFormas.has(t)).map(tipo => (
                  <div key={tipo} className="flex items-center gap-3">
                    <span className={`inline-flex items-center rounded-full border px-3 py-1 text-xs font-semibold whitespace-nowrap ${COR_FORMA[tipo] ?? ''}`}>
                      {labelFormaPagamento(tipo)}
                      {apenasControle(tipo) && <span className="ml-1 text-gray-400">(ref.)</span>}
                    </span>
                    <div className="relative flex-1">
                      <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500 text-sm font-medium">R$</span>
                      <Input type="number" inputMode="decimal" step="0.01" min="0"
                        value={editValores[tipo]}
                        onChange={e => {
                          setEditValores(v => ({ ...v, [tipo]: e.target.value }))
                          if (!apenasControle(tipo)) setErroEdicao('')
                        }}
                        placeholder="0,00" className="h-10 pl-9"
                      />
                    </div>
                  </div>
                ))}

                <div className="rounded-xl bg-gray-900 text-white px-5 py-4 flex items-center justify-between">
                  <span className="text-sm font-medium text-gray-300">Total da Venda</span>
                  <span className="text-3xl font-bold tracking-tight">{formatarMoeda(totalEdit)}</span>
                </div>
              </div>
            )}

            {erroEdicao && (
              <p className="text-sm text-red-600 flex items-center gap-1">
                <AlertCircle className="w-3.5 h-3.5" />{erroEdicao}
              </p>
            )}

            <div className="flex gap-3 pt-1">
              <Button variant="outline" className="flex-1" onClick={() => setEditando(false)} disabled={salvandoEdicao}>
                Cancelar
              </Button>
              <Button className="flex-1 gap-2" onClick={salvarEdicao} disabled={salvandoEdicao}>
                {salvandoEdicao && <Loader2 className="w-4 h-4 animate-spin" />}
                {salvandoEdicao ? 'Salvando...' : 'Salvar Alterações'}
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* ── MODO VISUALIZAÇÃO ── */}
      {!editando && (
        <>
          {/* Informações da venda */}
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base">Informações da Venda</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="flex items-start justify-between py-1">
                <span className="text-sm text-gray-500">Cliente</span>
                <div className="text-right">
                  {venda.clienteNome ? (
                    <span className="text-sm font-medium">{venda.clienteNome}</span>
                  ) : (
                    <span className="text-sm text-gray-400 italic">Balcão</span>
                  )}
                  {venda.clienteId && (
                    <Link href={`/clientes/${venda.clienteId}`}
                      className="flex items-center gap-1 text-xs text-blue-600 hover:underline mt-0.5 justify-end"
                    >
                      <User className="w-3 h-3" />
                      Ver cliente
                    </Link>
                  )}
                </div>
              </div>
              <Separator />
              <div className="flex items-center justify-between py-1">
                <span className="text-sm text-gray-500">Vendedor</span>
                <span className="text-sm font-medium">{venda.vendedor}</span>
              </div>
              {venda.descricao && (
                <>
                  <Separator />
                  <div className="py-1">
                    <p className="text-sm text-gray-500 mb-1">Descrição dos Itens</p>
                    <p className="text-sm font-medium whitespace-pre-wrap">{venda.descricao}</p>
                  </div>
                </>
              )}
            </CardContent>
          </Card>

          {/* Valores */}
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base">Valores</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              <div className="flex items-center justify-between py-1">
                <span className="text-sm text-gray-500">Subtotal</span>
                <span className="text-sm font-medium">{formatarMoeda(venda.subtotal)}</span>
              </div>
              {venda.desconto > 0 && (
                <>
                  <Separator />
                  <div className="flex items-center justify-between py-1">
                    <span className="text-sm text-gray-500">Desconto</span>
                    <span className="text-sm font-medium text-green-700">- {formatarMoeda(venda.desconto)}</span>
                  </div>
                </>
              )}
              <Separator />
              <div className="flex items-center justify-between py-2">
                <span className="text-base font-semibold text-gray-800">Total</span>
                <span className={`text-xl font-bold ${venda.status === 'cancelada' ? 'line-through text-gray-400' : 'text-gray-900'}`}>
                  {formatarMoeda(venda.total)}
                </span>
              </div>
            </CardContent>
          </Card>

          {/* Formas de pagamento */}
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base">Formas de Pagamento</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-2">
                {venda.formasPagamento.map((fp, idx) => (
                  <div key={idx} className="flex items-center justify-between">
                    <span className={`inline-flex items-center rounded-full border px-3 py-1 text-xs font-semibold ${COR_FORMA[fp.tipo] ?? 'bg-gray-100 text-gray-700 border-gray-200'}`}>
                      {labelFormaPagamento(fp.tipo)}
                    </span>
                    <span className="text-sm font-semibold">{formatarMoeda(fp.valor)}</span>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </>
      )}

      {/* Dialog de cancelamento */}
      <AlertDialog open={dialogAberto} onOpenChange={setDialogAberto}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Cancelar Venda #{idCurto}?</AlertDialogTitle>
            <AlertDialogDescription>
              Esta ação não pode ser desfeita. A venda será marcada como cancelada e qualquer
              débito criado para o cliente será mantido no histórico.
            </AlertDialogDescription>
          </AlertDialogHeader>

          <div className="space-y-2">
            <Label htmlFor="motivo-cancelamento">
              Motivo do Cancelamento <span className="text-red-500">*</span>
            </Label>
            <Textarea
              id="motivo-cancelamento"
              value={motivo}
              onChange={(e) => {
                setMotivo(e.target.value)
                if (e.target.value.trim()) setErroMotivo('')
              }}
              placeholder="Ex: troca de produto, devolução, erro no cadastro..."
              className="min-h-20"
              aria-invalid={!!erromotivo}
            />
            {erromotivo && (
              <p className="text-sm text-red-600 flex items-center gap-1">
                <AlertCircle className="w-3.5 h-3.5" />
                {erromotivo}
              </p>
            )}
          </div>

          <AlertDialogFooter>
            <AlertDialogCancel onClick={() => { setMotivo(''); setErroMotivo('') }}>
              Voltar
            </AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              onClick={handleCancelar}
              disabled={cancelando}
              className="gap-2"
            >
              {cancelando && <Loader2 className="w-4 h-4 animate-spin" />}
              {cancelando ? 'Cancelando...' : 'Confirmar Cancelamento'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
