'use client'

import { useEffect, useState } from 'react'
import { useParams } from 'next/navigation'
import Link from 'next/link'
import { ArrowLeft, Printer } from 'lucide-react'
import { buscarOSPorId } from '@/lib/services/os'
import { formatarMoeda, formatarDataHora, labelFormaPagamento } from '@/lib/utils'
import { buttonVariants } from '@/components/ui/button'
import type { OrdemServico } from '@/types'

const LABEL_STATUS: Record<string, string> = {
  recebida: 'Recebida',
  em_andamento: 'Em Andamento',
  pronta: 'Pronta para Retirada',
  entregue: 'Entregue',
  cancelada: 'Cancelada',
}

export default function ReciboOSPage() {
  const params = useParams<{ id: string }>()
  const [os, setOS] = useState<OrdemServico | null>(null)
  const [carregando, setCarregando] = useState(true)

  useEffect(() => {
    buscarOSPorId(params.id).then(setOS).finally(() => setCarregando(false))
  }, [params.id])

  if (carregando) {
    return <div className="flex items-center justify-center min-h-screen text-gray-400">Carregando...</div>
  }

  if (!os) {
    return (
      <div className="flex flex-col items-center justify-center min-h-screen gap-4">
        <p className="text-gray-500">Ordem de Serviço não encontrada.</p>
        <Link href="/consertos" className={buttonVariants({ variant: 'outline' })}>Voltar</Link>
      </div>
    )
  }

  const idCurto = os.id.slice(-6).toUpperCase()
  const pago = os.deposito
  const restante = os.saldoRestante

  return (
    <>
      <div className="no-print fixed top-4 left-4 right-4 flex items-center justify-between z-50 bg-white/90 backdrop-blur border rounded-xl px-4 py-2 shadow-sm">
        <Link href={`/consertos/${os.id}`} className={buttonVariants({ variant: 'outline', size: 'sm' }) + ' gap-1'}>
          <ArrowLeft className="w-3.5 h-3.5" />
          Voltar
        </Link>
        <button
          onClick={() => window.print()}
          className="inline-flex items-center gap-2 rounded-lg bg-gray-900 text-white text-sm font-medium px-4 py-2 hover:bg-gray-800 transition-colors"
        >
          <Printer className="w-4 h-4" />
          Imprimir Recibo
        </button>
      </div>

      <div className="max-w-sm mx-auto mt-20 mb-10 print:mt-0 print:mb-0 font-sans">
        {/* Cabeçalho */}
        <div className="text-center border-b-2 border-dashed border-gray-300 pb-4 mb-4">
          <h1 className="text-xl font-bold tracking-wide uppercase">Ricardo Augusto</h1>
          <p className="text-sm text-gray-500 tracking-widest uppercase">Semijóias</p>
          <p className="text-xs text-gray-400 mt-1 uppercase tracking-wide">Ordem de Serviço</p>
        </div>

        <div className="flex justify-between text-xs text-gray-500 mb-4">
          <span>OS #{idCurto}</span>
          <span>{formatarDataHora(os.criadaEm.toDate())}</span>
        </div>

        <div className="space-y-1.5 text-sm mb-4">
          <div className="flex justify-between">
            <span className="text-gray-500">Cliente:</span>
            <span className="font-medium">{os.clienteNome}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-gray-500">Status:</span>
            <span className="font-medium">{LABEL_STATUS[os.status] ?? os.status}</span>
          </div>
        </div>

        {/* Descrição do serviço */}
        <div className="border border-dashed border-gray-300 rounded-lg p-3 mb-4">
          <p className="text-xs text-gray-400 uppercase tracking-wide mb-1">Serviço</p>
          <p className="text-sm whitespace-pre-wrap">{os.descricao}</p>
          {os.observacoes && (
            <>
              <p className="text-xs text-gray-400 uppercase tracking-wide mt-2 mb-1">Observações</p>
              <p className="text-sm text-gray-600 whitespace-pre-wrap">{os.observacoes}</p>
            </>
          )}
        </div>

        {/* Valores */}
        <div className="space-y-1 text-sm mb-4">
          <div className="flex justify-between font-bold text-base">
            <span>Valor do Serviço</span>
            <span>{formatarMoeda(os.valorTotal)}</span>
          </div>
          <div className="flex justify-between text-green-700">
            <span>
              Entrada {os.formaPagamentoEntrada ? `(${labelFormaPagamento(os.formaPagamentoEntrada)})` : ''}
            </span>
            <span>- {formatarMoeda(pago)}</span>
          </div>
          <div className={`flex justify-between font-bold border-t border-dashed border-gray-300 pt-2 mt-1 ${restante > 0 ? 'text-orange-700' : 'text-green-700'}`}>
            <span>{restante > 0 ? 'Saldo a pagar' : 'Pago'}</span>
            <span>{restante > 0 ? formatarMoeda(restante) : '✓ Quitado'}</span>
          </div>
        </div>

        {/* Status */}
        {os.status === 'cancelada' && (
          <div className="text-center border-2 border-red-300 rounded-lg py-2 mb-4">
            <p className="text-red-600 font-bold text-sm uppercase tracking-widest">CANCELADO</p>
          </div>
        )}
        {os.status === 'entregue' && os.entregueEm && (
          <div className="text-center border-2 border-green-300 rounded-lg py-2 mb-4">
            <p className="text-green-700 font-bold text-sm uppercase tracking-widest">ENTREGUE</p>
            <p className="text-xs text-green-600 mt-0.5">{formatarDataHora(os.entregueEm.toDate())}</p>
          </div>
        )}

        {/* Assinatura (para retirada) */}
        {os.status !== 'cancelada' && os.status !== 'entregue' && (
          <div className="mt-6 border-t border-gray-200 pt-4">
            <p className="text-xs text-gray-400 text-center mb-6">Assinatura do cliente na retirada</p>
            <div className="border-b border-gray-400 mb-1" />
            <p className="text-xs text-gray-400 text-center">Data: ___/___/______</p>
          </div>
        )}

        <div className="border-t-2 border-dashed border-gray-300 pt-4 text-center mt-4">
          <p className="text-xs text-gray-400">Obrigada pela preferência!</p>
          <p className="text-xs text-gray-400 mt-0.5">Ricardo Augusto Semijóias</p>
        </div>
      </div>

      <style>{`
        @media print {
          .no-print { display: none !important; }
          body { background: white !important; }
        }
      `}</style>
    </>
  )
}
