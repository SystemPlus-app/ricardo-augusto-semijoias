'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { ShoppingBag, Plus, Eye } from 'lucide-react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button, buttonVariants } from '@/components/ui/button'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { escutarVendas } from '@/lib/services/vendas'
import { formatarMoeda, formatarDataHora, labelFormaPagamento } from '@/lib/utils'
import type { Venda, FormaPagamentoTipo } from '@/types'

function badgeFormaPagamento(tipo: string) {
  const estilos: Record<string, string> = {
    dinheiro: 'bg-gray-100 text-gray-700 border-gray-200',
    getnet:   'bg-blue-100 text-blue-700 border-blue-200',
    rede:     'bg-purple-100 text-purple-700 border-purple-200',
    cartao:   'bg-blue-100 text-blue-700 border-blue-200',
    pix:      'bg-green-100 text-green-700 border-green-200',
    pixnet:   'bg-teal-100 text-teal-700 border-teal-200',
    marcado:  'bg-orange-100 text-orange-700 border-orange-200',
  }
  return estilos[tipo] ?? 'bg-gray-100 text-gray-700'
}

export default function VendasPage() {
  const [vendas, setVendas] = useState<Venda[]>([])
  const [carregando, setCarregando] = useState(true)

  useEffect(() => {
    const cancelar = escutarVendas((novasVendas) => {
      setVendas(novasVendas)
      setCarregando(false)
    }, 50)
    return () => cancelar()
  }, [])

  return (
    <div className="space-y-6">
      {/* Cabeçalho */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Vendas</h1>
          <p className="text-sm text-gray-500 mt-1">Histórico das últimas 50 vendas</p>
        </div>
        <Link
          href="/vendas/nova"
          className={buttonVariants({ variant: 'default' }) + ' gap-2'}
        >
          <Plus className="w-4 h-4" />
          Nova Venda
        </Link>
      </div>

      {/* Tabela */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Vendas Recentes</CardTitle>
        </CardHeader>
        <CardContent>
          {carregando ? (
            <div className="space-y-3">
              {Array.from({ length: 6 }).map((_, i) => (
                <div key={i} className="h-10 bg-gray-100 rounded animate-pulse" />
              ))}
            </div>
          ) : vendas.length === 0 ? (
            <div className="text-center py-16 text-gray-400">
              <ShoppingBag className="w-14 h-14 mx-auto mb-4 opacity-25" />
              <p className="text-base font-medium text-gray-500">Nenhuma venda registrada ainda</p>
              <p className="text-sm mt-1 mb-4">Comece registrando a primeira venda da loja.</p>
              <Link href="/vendas/nova" className={buttonVariants({ variant: 'outline' })}>
                Registrar primeira venda
              </Link>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Data</TableHead>
                  <TableHead>Cliente</TableHead>
                  <TableHead>Descrição</TableHead>
                  <TableHead>Total</TableHead>
                  <TableHead>Pagamento(s)</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Ações</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {vendas.map((venda) => (
                  <TableRow key={venda.id}>
                    <TableCell className="text-sm text-gray-600 whitespace-nowrap">
                      {formatarDataHora(venda.criadaEm.toDate())}
                    </TableCell>
                    <TableCell className="font-medium">
                      {venda.clienteNome ?? (
                        <span className="text-gray-400 italic">Balcão</span>
                      )}
                    </TableCell>
                    <TableCell className="max-w-[180px]">
                      <span className="truncate block text-sm text-gray-600">
                        {venda.descricao || '—'}
                      </span>
                    </TableCell>
                    <TableCell className="font-semibold whitespace-nowrap">
                      <span className={venda.status === 'cancelada' ? 'line-through text-gray-400' : ''}>
                        {formatarMoeda(venda.total)}
                      </span>
                    </TableCell>
                    <TableCell>
                      <div className="flex flex-wrap gap-1">
                        {venda.formasPagamento.map((fp, idx) => (
                          <span
                            key={idx}
                            className={`inline-flex items-center rounded-full border px-2 py-0.5 text-xs font-medium ${badgeFormaPagamento(fp.tipo)}`}
                          >
                            {labelFormaPagamento(fp.tipo)}
                          </span>
                        ))}
                      </div>
                    </TableCell>
                    <TableCell>
                      {venda.status === 'ativa' ? (
                        <span className="inline-flex items-center rounded-full bg-green-100 text-green-800 border border-green-200 px-2 py-0.5 text-xs font-medium">
                          Ativa
                        </span>
                      ) : (
                        <span className="inline-flex items-center rounded-full bg-red-100 text-red-700 border border-red-200 px-2 py-0.5 text-xs font-medium">
                          Cancelada
                        </span>
                      )}
                    </TableCell>
                    <TableCell className="text-right">
                      <Link href={`/vendas/${venda.id}`}>
                        <Button variant="outline" size="sm" className="gap-1">
                          <Eye className="w-3.5 h-3.5" />
                          Ver
                        </Button>
                      </Link>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
