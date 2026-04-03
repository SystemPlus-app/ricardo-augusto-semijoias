'use client'

import { useEffect, useState } from 'react'
import { useParams, useRouter } from 'next/navigation'
import Link from 'next/link'
import { ArrowLeft, Loader2, XCircle, AlertCircle, User, Printer } from 'lucide-react'
import { toast } from 'sonner'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button, buttonVariants } from '@/components/ui/button'
import { Separator } from '@/components/ui/separator'
import { Textarea } from '@/components/ui/textarea'
import { Label } from '@/components/ui/label'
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
import { buscarVendaPorId, cancelarVenda } from '@/lib/services/vendas'
import { formatarMoeda, formatarDataHora, formatarData, labelFormaPagamento } from '@/lib/utils'
import type { Venda } from '@/types'

const COR_FORMA: Record<string, string> = {
  dinheiro: 'bg-gray-100 text-gray-700 border-gray-200',
  getnet: 'bg-blue-100 text-blue-700 border-blue-200',
  rede: 'bg-purple-100 text-purple-700 border-purple-200',
  cartao: 'bg-blue-100 text-blue-700 border-blue-200',  // legado
  pix: 'bg-green-100 text-green-700 border-green-200',
  pixnet: 'bg-teal-100 text-teal-700 border-teal-200',
  marcado: 'bg-orange-100 text-orange-700 border-orange-200',
}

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

  async function handleCancelar() {
    if (!motivo.trim()) {
      setErroMotivo('Informe o motivo do cancelamento')
      return
    }
    setCancelando(true)
    try {
      await cancelarVenda(id, motivo.trim())
      toast.success('Venda cancelada com sucesso')
      // Atualiza localmente
      setVenda((v) =>
        v
          ? {
              ...v,
              status: 'cancelada',
              motivoCancelamento: motivo.trim(),
            }
          : v
      )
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

        <div className="flex gap-2">
          <Link
            href={`/vendas/${venda.id}/recibo`}
            className={buttonVariants({ variant: 'outline' }) + ' gap-2'}
          >
            <Printer className="w-4 h-4" />
            Recibo
          </Link>
          {estaAtiva && (
            <Button
              variant="destructive"
              onClick={() => setDialogAberto(true)}
              className="gap-2 shrink-0"
            >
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
            <p className="text-sm text-red-700 mt-0.5">
              Motivo: {venda.motivoCancelamento}
            </p>
            {venda.canceladaEm && (
              <p className="text-xs text-red-500 mt-1">
                em {formatarDataHora(venda.canceladaEm.toDate())}
              </p>
            )}
          </div>
        </div>
      )}

      {/* Informações da venda */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">Informações da Venda</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {/* Cliente */}
          <div className="flex items-start justify-between py-1">
            <span className="text-sm text-gray-500">Cliente</span>
            <div className="text-right">
              {venda.clienteNome ? (
                <div className="flex items-center gap-1.5">
                  <span className="text-sm font-medium">{venda.clienteNome}</span>
                </div>
              ) : (
                <span className="text-sm text-gray-400 italic">Balcão</span>
              )}
              {venda.clienteId && (
                <Link
                  href={`/clientes/${venda.clienteId}`}
                  className="flex items-center gap-1 text-xs text-blue-600 hover:underline mt-0.5 justify-end"
                >
                  <User className="w-3 h-3" />
                  Ver cliente
                </Link>
              )}
            </div>
          </div>

          <Separator />

          {/* Vendedor */}
          <div className="flex items-center justify-between py-1">
            <span className="text-sm text-gray-500">Vendedor</span>
            <span className="text-sm font-medium">{venda.vendedor}</span>
          </div>

          {/* Descrição */}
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
                <span className="text-sm font-medium text-green-700">
                  - {formatarMoeda(venda.desconto)}
                </span>
              </div>
            </>
          )}
          <Separator />
          <div className="flex items-center justify-between py-2">
            <span className="text-base font-semibold text-gray-800">Total</span>
            <span
              className={`text-xl font-bold ${
                venda.status === 'cancelada' ? 'line-through text-gray-400' : 'text-gray-900'
              }`}
            >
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
                <span
                  className={`inline-flex items-center rounded-full border px-3 py-1 text-xs font-semibold ${
                    COR_FORMA[fp.tipo] ?? 'bg-gray-100 text-gray-700 border-gray-200'
                  }`}
                >
                  {labelFormaPagamento(fp.tipo)}
                </span>
                <span className="text-sm font-semibold">{formatarMoeda(fp.valor)}</span>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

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
