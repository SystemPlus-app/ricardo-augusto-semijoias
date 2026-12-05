'use client'

import { useEffect, useState } from 'react'
import { useParams } from 'next/navigation'
import Link from 'next/link'
import { ArrowLeft, Loader2, XCircle, AlertCircle, User, CheckCircle2, Printer, CalendarClock } from 'lucide-react'
import { toast } from 'sonner'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button, buttonVariants } from '@/components/ui/button'
import { Separator } from '@/components/ui/separator'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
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
import { buscarOSPorId, atualizarStatusOS, entregarOS, cancelarOS } from '@/lib/services/os'
import { formatarMoeda, formatarDataHora, formatarData, labelFormaPagamento } from '@/lib/utils'
import type { OrdemServico, StatusOS, FormaPagamentoTipo } from '@/types'

const LABEL_STATUS: Record<StatusOS, string> = {
  recebida: 'Recebida',
  em_andamento: 'Em Andamento',
  pronta: 'Pronta',
  entregue: 'Entregue',
  cancelada: 'Cancelada',
}

const COR_STATUS: Record<StatusOS, string> = {
  recebida: 'bg-blue-100 text-blue-800',
  em_andamento: 'bg-yellow-100 text-yellow-800',
  pronta: 'bg-green-100 text-green-800',
  entregue: 'bg-gray-100 text-gray-600',
  cancelada: 'bg-red-100 text-red-700',
}

const FORMAS_PAGAMENTO: FormaPagamentoTipo[] = ['dinheiro', 'getnet', 'rede', 'cielo', 'pix', 'marcado']

const PIPELINE: StatusOS[] = ['recebida', 'em_andamento', 'pronta', 'entregue']

function SkeletonDetail() {
  return (
    <div className="space-y-4">
      {Array.from({ length: 4 }).map((_, i) => (
        <div key={i} className="h-28 bg-gray-100 rounded-xl animate-pulse" />
      ))}
    </div>
  )
}

function StatusBadge({ status }: { status: StatusOS }) {
  return (
    <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ${COR_STATUS[status]}`}>
      {LABEL_STATUS[status]}
    </span>
  )
}

function PipelineStatus({ status }: { status: StatusOS }) {
  if (status === 'cancelada') {
    return (
      <div className="flex items-center gap-2 rounded-lg bg-red-50 border border-red-200 px-4 py-3">
        <XCircle className="w-4 h-4 text-red-500 shrink-0" />
        <span className="text-sm font-medium text-red-700">OS Cancelada</span>
      </div>
    )
  }

  const currentIndex = PIPELINE.indexOf(status)

  return (
    <div className="flex items-center gap-1">
      {PIPELINE.map((step, idx) => {
        const done = idx <= currentIndex
        const active = idx === currentIndex
        return (
          <div key={step} className="flex items-center flex-1">
            <div className="flex flex-col items-center flex-1">
              <div
                className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold transition-colors ${
                  done
                    ? active
                      ? 'bg-blue-600 text-white'
                      : 'bg-green-500 text-white'
                    : 'bg-gray-200 text-gray-400'
                }`}
              >
                {done && !active ? (
                  <CheckCircle2 className="w-4 h-4" />
                ) : (
                  idx + 1
                )}
              </div>
              <span
                className={`text-[10px] font-medium mt-1 text-center leading-tight ${
                  done ? (active ? 'text-blue-700' : 'text-green-600') : 'text-gray-400'
                }`}
              >
                {LABEL_STATUS[step]}
              </span>
            </div>
            {idx < PIPELINE.length - 1 && (
              <div
                className={`h-0.5 flex-1 mx-1 rounded transition-colors ${
                  idx < currentIndex ? 'bg-green-400' : 'bg-gray-200'
                }`}
              />
            )}
          </div>
        )
      })}
    </div>
  )
}

export default function OSDetalhePage() {
  const params = useParams<{ id: string }>()
  const id = params.id

  const [os, setOs] = useState<OrdemServico | null>(null)
  const [carregando, setCarregando] = useState(true)
  const [naoEncontrada, setNaoEncontrada] = useState(false)

  // Avançar status
  const [avancando, setAvancando] = useState(false)

  // Dialog de entrega
  const [dialogEntregaAberto, setDialogEntregaAberto] = useState(false)
  const [formaPagamentoFinal, setFormaPagamentoFinal] = useState<FormaPagamentoTipo | ''>('')
  const [erroFormaPagamento, setErroFormaPagamento] = useState('')
  const [entregando, setEntregando] = useState(false)

  // Dialog de cancelamento
  const [dialogCancelAberto, setDialogCancelAberto] = useState(false)
  const [motivo, setMotivo] = useState('')
  const [erroMotivo, setErroMotivo] = useState('')
  const [cancelando, setCancelando] = useState(false)

  useEffect(() => {
    if (!id) return
    buscarOSPorId(id)
      .then((o) => {
        if (!o) setNaoEncontrada(true)
        else setOs(o)
      })
      .catch(() => setNaoEncontrada(true))
      .finally(() => setCarregando(false))
  }, [id])

  async function handleAvancarStatus() {
    if (!os) return
    const proximo: Record<StatusOS, StatusOS | null> = {
      recebida: 'em_andamento',
      em_andamento: 'pronta',
      pronta: null, // handled by entregarOS
      entregue: null,
      cancelada: null,
    }
    const proximoStatus = proximo[os.status]
    if (!proximoStatus) return

    setAvancando(true)
    try {
      await atualizarStatusOS(id, proximoStatus)
      setOs(prev => prev ? { ...prev, status: proximoStatus } : prev)
      toast.success(`Status atualizado para "${LABEL_STATUS[proximoStatus]}"`)
    } catch (erro) {
      console.error('Erro ao atualizar status:', erro)
      toast.error('Erro ao atualizar status. Tente novamente.')
    } finally {
      setAvancando(false)
    }
  }

  async function handleEntregar() {
    if (!formaPagamentoFinal) {
      setErroFormaPagamento('Selecione a forma de pagamento')
      return
    }
    setEntregando(true)
    try {
      await entregarOS(id, formaPagamentoFinal)
      setOs(prev =>
        prev
          ? { ...prev, status: 'entregue', saldoRestante: 0, formaPagamentoFinal }
          : prev
      )
      toast.success('OS entregue com sucesso!')
      setDialogEntregaAberto(false)
    } catch (erro) {
      console.error('Erro ao entregar OS:', erro)
      toast.error('Erro ao registrar entrega. Tente novamente.')
    } finally {
      setEntregando(false)
    }
  }

  async function handleCancelar() {
    if (!motivo.trim()) {
      setErroMotivo('Informe o motivo do cancelamento')
      return
    }
    setCancelando(true)
    try {
      await cancelarOS(id, motivo.trim())
      setOs(prev =>
        prev
          ? { ...prev, status: 'cancelada', motivoCancelamento: motivo.trim() }
          : prev
      )
      toast.success('OS cancelada com sucesso')
      setDialogCancelAberto(false)
      setMotivo('')
    } catch (erro) {
      console.error('Erro ao cancelar OS:', erro)
      toast.error('Erro ao cancelar OS. Tente novamente.')
    } finally {
      setCancelando(false)
    }
  }

  if (carregando) {
    return (
      <div className="max-w-2xl mx-auto space-y-6">
        <div className="flex items-center gap-3">
          <Link href="/consertos" className={buttonVariants({ variant: 'outline', size: 'icon' })}>
            <ArrowLeft className="w-4 h-4" />
          </Link>
          <div className="h-7 bg-gray-200 rounded w-48 animate-pulse" />
        </div>
        <SkeletonDetail />
      </div>
    )
  }

  if (naoEncontrada || !os) {
    return (
      <div className="max-w-2xl mx-auto space-y-6">
        <div className="flex items-center gap-3">
          <Link href="/consertos" className={buttonVariants({ variant: 'outline', size: 'icon' })}>
            <ArrowLeft className="w-4 h-4" />
          </Link>
          <h1 className="text-xl font-bold text-gray-900">OS não encontrada</h1>
        </div>
        <Card>
          <CardContent className="py-16 text-center text-gray-400">
            <AlertCircle className="w-12 h-12 mx-auto mb-3 opacity-30" />
            <p className="text-base font-medium text-gray-500">Esta OS não existe ou foi removida.</p>
            <Link href="/consertos" className={buttonVariants({ variant: 'outline' }) + ' mt-4'}>
              Voltar aos Consertos
            </Link>
          </CardContent>
        </Card>
      </div>
    )
  }

  const idCurto = os.id.slice(-6).toUpperCase()
  const podeOperar = os.status !== 'entregue' && os.status !== 'cancelada'

  const labelBotaoAvancar: Partial<Record<StatusOS, string>> = {
    recebida: 'Iniciar Conserto',
    em_andamento: 'Marcar como Pronta',
    pronta: 'Entregar',
  }

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      {/* Cabeçalho */}
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <Link href="/consertos" className={buttonVariants({ variant: 'outline', size: 'icon' })}>
            <ArrowLeft className="w-4 h-4" />
          </Link>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="text-2xl font-bold text-gray-900">OS #{idCurto}</h1>
              <StatusBadge status={os.status} />
            </div>
            <p className="text-sm text-gray-500 mt-0.5">
              {formatarDataHora(os.criadaEm.toDate())}
            </p>
          </div>
        </div>

        <div className="flex items-start gap-2 flex-wrap">
          <Link
            href={`/consertos/${os.id}/recibo`}
            className={buttonVariants({ variant: 'outline', size: 'sm' }) + ' gap-1.5'}
          >
            <Printer className="w-3.5 h-3.5" />
            Recibo
          </Link>
        </div>

        {podeOperar && (
          <div className="flex gap-2 shrink-0">
            {os.status === 'pronta' ? (
              <Button
                onClick={() => setDialogEntregaAberto(true)}
                className="gap-2"
                disabled={avancando}
              >
                {avancando && <Loader2 className="w-4 h-4 animate-spin" />}
                Entregar
              </Button>
            ) : (
              <Button
                onClick={handleAvancarStatus}
                className="gap-2"
                disabled={avancando}
              >
                {avancando && <Loader2 className="w-4 h-4 animate-spin" />}
                {labelBotaoAvancar[os.status]}
              </Button>
            )}
            <Button
              variant="destructive"
              onClick={() => setDialogCancelAberto(true)}
              className="gap-2"
            >
              <XCircle className="w-4 h-4" />
              Cancelar OS
            </Button>
          </div>
        )}
      </div>

      {/* Aviso de cancelamento */}
      {os.status === 'cancelada' && os.motivoCancelamento && (
        <div className="flex items-start gap-2 rounded-lg bg-red-50 border border-red-200 px-4 py-3">
          <XCircle className="w-4 h-4 text-red-500 mt-0.5 shrink-0" />
          <div>
            <p className="text-sm font-semibold text-red-800">OS Cancelada</p>
            <p className="text-sm text-red-700 mt-0.5">Motivo: {os.motivoCancelamento}</p>
            {os.canceladaEm && (
              <p className="text-xs text-red-500 mt-1">
                em {formatarDataHora(os.canceladaEm.toDate())}
              </p>
            )}
          </div>
        </div>
      )}

      {/* Status pipeline */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">Progresso</CardTitle>
        </CardHeader>
        <CardContent>
          <PipelineStatus status={os.status} />
        </CardContent>
      </Card>

      {/* Informações */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">Informações</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="flex items-start justify-between py-1">
            <span className="text-sm text-gray-500">Cliente</span>
            <div className="text-right">
              <p className="text-sm font-medium">{os.clienteNome}</p>
              <Link
                href={`/clientes/${os.clienteId}`}
                className="flex items-center gap-1 text-xs text-blue-600 hover:underline mt-0.5 justify-end"
              >
                <User className="w-3 h-3" />
                Ver cliente
              </Link>
            </div>
          </div>

          <Separator />

          <div className="py-1">
            <p className="text-sm text-gray-500 mb-1">Descrição do Conserto</p>
            <p className="text-sm font-medium whitespace-pre-wrap">{os.descricao}</p>
          </div>

          {os.prazo && (
            <>
              <Separator />
              <div className="flex items-center justify-between py-1">
                <span className="text-sm text-gray-500 flex items-center gap-1.5">
                  <CalendarClock className="w-3.5 h-3.5 text-amber-500" />
                  Prazo
                </span>
                <span className={`text-sm font-semibold ${
                  os.prazo.toDate() < new Date() ? 'text-red-600' : 'text-amber-700'
                }`}>
                  {formatarData(os.prazo.toDate())}
                </span>
              </div>
            </>
          )}

          {os.observacoes && (
            <>
              <Separator />
              <div className="py-1">
                <p className="text-sm text-gray-500 mb-1">Observações</p>
                <p className="text-sm font-medium whitespace-pre-wrap">{os.observacoes}</p>
              </div>
            </>
          )}

          {os.entregueEm && (
            <>
              <Separator />
              <div className="flex items-center justify-between py-1">
                <span className="text-sm text-gray-500">Entregue em</span>
                <span className="text-sm font-medium">{formatarDataHora(os.entregueEm.toDate())}</span>
              </div>
            </>
          )}
        </CardContent>
      </Card>

      {/* Card financeiro */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">Financeiro</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2">
          <div className="flex items-center justify-between py-1">
            <span className="text-sm text-gray-500">Valor Total</span>
            <span className="text-sm font-semibold">{formatarMoeda(os.valorTotal)}</span>
          </div>

          <Separator />

          <div className="flex items-center justify-between py-1">
            <div>
              <span className="text-sm text-gray-500">Depósito Pago</span>
              {os.formaPagamentoEntrada && (
                <span className="ml-2 text-xs text-gray-400">
                  ({labelFormaPagamento(os.formaPagamentoEntrada)})
                </span>
              )}
            </div>
            <span className="text-sm font-semibold text-green-700">
              {formatarMoeda(os.deposito)}
            </span>
          </div>

          <Separator />

          <div className="flex items-center justify-between py-2">
            <span className="text-base font-semibold text-gray-800">Saldo Restante</span>
            <span
              className={`text-xl font-bold ${
                os.saldoRestante > 0 ? 'text-orange-600' : 'text-gray-400'
              }`}
            >
              {formatarMoeda(os.saldoRestante)}
            </span>
          </div>

          {os.formaPagamentoFinal && (
            <>
              <Separator />
              <div className="flex items-center justify-between py-1">
                <span className="text-sm text-gray-500">Pagamento Final</span>
                <span className="text-sm font-medium">
                  {labelFormaPagamento(os.formaPagamentoFinal)}
                </span>
              </div>
            </>
          )}
        </CardContent>
      </Card>

      {/* Dialog de Entrega */}
      <AlertDialog open={dialogEntregaAberto} onOpenChange={setDialogEntregaAberto}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Entregar OS #{idCurto}</AlertDialogTitle>
            <AlertDialogDescription>
              Confirme a entrega do item ao cliente. Informe a forma de pagamento do saldo restante de{' '}
              <strong>{formatarMoeda(os.saldoRestante)}</strong>.
            </AlertDialogDescription>
          </AlertDialogHeader>

          <div className="space-y-2">
            <Label htmlFor="forma-pagamento-final">
              Forma de Pagamento <span className="text-red-500">*</span>
            </Label>
            <Select
              value={formaPagamentoFinal}
              onValueChange={(val) => {
                setFormaPagamentoFinal(val as FormaPagamentoTipo)
                setErroFormaPagamento('')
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
            {erroFormaPagamento && (
              <p className="text-sm text-red-600 flex items-center gap-1">
                <AlertCircle className="w-3.5 h-3.5" />
                {erroFormaPagamento}
              </p>
            )}
          </div>

          <AlertDialogFooter>
            <AlertDialogCancel
              onClick={() => {
                setFormaPagamentoFinal('')
                setErroFormaPagamento('')
              }}
            >
              Voltar
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={handleEntregar}
              disabled={entregando}
              className="gap-2"
            >
              {entregando && <Loader2 className="w-4 h-4 animate-spin" />}
              {entregando ? 'Registrando...' : 'Confirmar Entrega'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Dialog de Cancelamento */}
      <AlertDialog open={dialogCancelAberto} onOpenChange={setDialogCancelAberto}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Cancelar OS #{idCurto}?</AlertDialogTitle>
            <AlertDialogDescription>
              Esta ação não pode ser desfeita. A OS será marcada como cancelada.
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
              placeholder="Ex: cliente desistiu, item não tem conserto..."
              className="min-h-20"
              aria-invalid={!!erroMotivo}
            />
            {erroMotivo && (
              <p className="text-sm text-red-600 flex items-center gap-1">
                <AlertCircle className="w-3.5 h-3.5" />
                {erroMotivo}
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
