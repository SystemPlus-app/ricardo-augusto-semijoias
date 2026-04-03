'use client'

import { useEffect, useState } from 'react'
import { useParams } from 'next/navigation'
import Link from 'next/link'
import { ArrowLeft, Printer } from 'lucide-react'
import { buscarVendaPorId } from '@/lib/services/vendas'
import { formatarMoeda, formatarDataHora, labelFormaPagamento } from '@/lib/utils'
import { buttonVariants } from '@/components/ui/button'
import type { Venda } from '@/types'

export default function ReciboVendaPage() {
  const params = useParams<{ id: string }>()
  const [venda, setVenda] = useState<Venda | null>(null)
  const [carregando, setCarregando] = useState(true)

  useEffect(() => {
    buscarVendaPorId(params.id).then(setVenda).finally(() => setCarregando(false))
  }, [params.id])

  if (carregando) {
    return <div className="flex items-center justify-center min-h-screen text-gray-400">Carregando...</div>
  }

  if (!venda) {
    return (
      <div className="flex flex-col items-center justify-center min-h-screen gap-4">
        <p className="text-gray-500">Venda não encontrada.</p>
        <Link href="/vendas" className={buttonVariants({ variant: 'outline' })}>Voltar</Link>
      </div>
    )
  }

  const idCurto = venda.id.slice(-6).toUpperCase()

  return (
    <>
      {/* Controles (não imprimem) */}
      <div className="no-print fixed top-4 left-4 right-4 flex items-center justify-between z-50 bg-white/90 backdrop-blur border rounded-xl px-4 py-2 shadow-sm">
        <Link href={`/vendas/${venda.id}`} className={buttonVariants({ variant: 'outline', size: 'sm' }) + ' gap-1'}>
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

      {/* Recibo */}
      <div className="max-w-sm mx-auto mt-20 mb-10 print:mt-0 print:mb-0 font-sans">
        {/* Cabeçalho */}
        <div className="text-center border-b-2 border-dashed border-gray-300 pb-4 mb-4">
          <h1 className="text-xl font-bold tracking-wide uppercase">Ricardo Augusto</h1>
          <p className="text-sm text-gray-500 tracking-widest uppercase">Semijóias</p>
        </div>

        {/* Número e data */}
        <div className="flex justify-between text-xs text-gray-500 mb-4">
          <span>Recibo #{idCurto}</span>
          <span>{formatarDataHora(venda.criadaEm.toDate())}</span>
        </div>

        {/* Dados */}
        <div className="space-y-1.5 text-sm mb-4">
          <div className="flex justify-between">
            <span className="text-gray-500">Cliente:</span>
            <span className="font-medium">{venda.clienteNome ?? 'Balcão'}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-gray-500">Vendedora:</span>
            <span className="font-medium">{venda.vendedor}</span>
          </div>
        </div>

        {/* Descrição */}
        {venda.descricao && (
          <div className="border border-dashed border-gray-300 rounded-lg p-3 mb-4">
            <p className="text-xs text-gray-400 uppercase tracking-wide mb-1">Itens</p>
            <p className="text-sm whitespace-pre-wrap">{venda.descricao}</p>
          </div>
        )}

        {/* Valores */}
        <div className="space-y-1 text-sm mb-4">
          <div className="flex justify-between">
            <span className="text-gray-500">Subtotal</span>
            <span>{formatarMoeda(venda.subtotal)}</span>
          </div>
          {venda.desconto > 0 && (
            <div className="flex justify-between text-green-700">
              <span>Desconto</span>
              <span>- {formatarMoeda(venda.desconto)}</span>
            </div>
          )}
          <div className="flex justify-between font-bold text-base border-t border-dashed border-gray-300 pt-2 mt-2">
            <span>TOTAL</span>
            <span>{formatarMoeda(venda.total)}</span>
          </div>
        </div>

        {/* Formas de pagamento */}
        <div className="text-sm mb-4">
          <p className="text-xs text-gray-400 uppercase tracking-wide mb-1">Pagamento</p>
          {venda.formasPagamento.map((fp, i) => (
            <div key={i} className="flex justify-between">
              <span>{labelFormaPagamento(fp.tipo)}</span>
              <span>{formatarMoeda(fp.valor)}</span>
            </div>
          ))}
        </div>

        {/* Status */}
        {venda.status === 'cancelada' && (
          <div className="text-center border-2 border-red-300 rounded-lg py-2 mb-4">
            <p className="text-red-600 font-bold text-sm uppercase tracking-widest">CANCELADO</p>
          </div>
        )}

        {/* Rodapé */}
        <div className="border-t-2 border-dashed border-gray-300 pt-4 text-center">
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
