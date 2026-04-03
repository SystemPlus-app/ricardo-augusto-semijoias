'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { Package, Plus, AlertTriangle, Eye } from 'lucide-react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button, buttonVariants } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { escutarProdutos } from '@/lib/services/estoque'
import { formatarMoeda } from '@/lib/utils'
import type { Produto } from '@/types'

export default function EstoquePage() {
  const [produtos, setProdutos] = useState<Produto[]>([])
  const [carregando, setCarregando] = useState(true)
  const [busca, setBusca] = useState('')

  useEffect(() => {
    return escutarProdutos((list) => {
      setProdutos(list)
      setCarregando(false)
    })
  }, [])

  const filtrados = produtos.filter(
    (p) =>
      p.nome.toLowerCase().includes(busca.toLowerCase()) ||
      p.categoria.toLowerCase().includes(busca.toLowerCase())
  )

  const comEstoqueBaixo = produtos.filter((p) => p.ativo && p.quantidade <= p.estoqueMinimo)
  const totalProdutos = produtos.filter((p) => p.ativo).length
  const valorEstoque = produtos
    .filter((p) => p.ativo)
    .reduce((s, p) => s + p.quantidade * p.precoCompra, 0)

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between flex-wrap gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Estoque</h1>
          <p className="text-sm text-gray-500 mt-1">Controle de produtos e movimentações</p>
        </div>
        <Link href="/estoque/novo" className={buttonVariants({ variant: 'default' }) + ' gap-2'}>
          <Plus className="w-4 h-4" />
          Novo Produto
        </Link>
      </div>

      {/* Cards de resumo */}
      {!carregando && (
        <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
          <Card>
            <CardContent className="pt-4">
              <p className="text-sm text-gray-500">Produtos Ativos</p>
              <p className="text-2xl font-bold text-gray-900 mt-1">{totalProdutos}</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-4">
              <p className="text-sm text-gray-500">Valor em Estoque</p>
              <p className="text-2xl font-bold text-gray-900 mt-1">{formatarMoeda(valorEstoque)}</p>
              <p className="text-xs text-gray-400 mt-0.5">pelo preço de compra</p>
            </CardContent>
          </Card>
          <Card className={comEstoqueBaixo.length > 0 ? 'border-orange-200 bg-orange-50' : ''}>
            <CardContent className="pt-4">
              <p className="text-sm text-gray-500">Estoque Baixo</p>
              <p
                className={`text-2xl font-bold mt-1 ${
                  comEstoqueBaixo.length > 0 ? 'text-orange-600' : 'text-gray-900'
                }`}
              >
                {comEstoqueBaixo.length}
              </p>
              {comEstoqueBaixo.length > 0 && (
                <p className="text-xs text-orange-600 mt-0.5 flex items-center gap-1">
                  <AlertTriangle className="w-3 h-3" />
                  abaixo do mínimo
                </p>
              )}
            </CardContent>
          </Card>
        </div>
      )}

      {/* Alerta de estoque baixo */}
      {!carregando && comEstoqueBaixo.length > 0 && (
        <div className="rounded-lg bg-orange-50 border border-orange-200 px-4 py-3">
          <div className="flex items-center gap-2 mb-2">
            <AlertTriangle className="w-4 h-4 text-orange-600" />
            <p className="text-sm font-semibold text-orange-800">
              {comEstoqueBaixo.length} produto{comEstoqueBaixo.length !== 1 ? 's' : ''} com estoque baixo
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {comEstoqueBaixo.map((p) => (
              <Link
                key={p.id}
                href={`/estoque/${p.id}`}
                className="text-xs bg-orange-100 text-orange-700 border border-orange-200 rounded-full px-2 py-0.5 hover:bg-orange-200 transition-colors"
              >
                {p.nome} ({p.quantidade}/{p.estoqueMinimo})
              </Link>
            ))}
          </div>
        </div>
      )}

      {/* Tabela */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between gap-3 flex-wrap">
            <CardTitle className="text-base">Produtos</CardTitle>
            <Input
              placeholder="Buscar produto ou categoria..."
              value={busca}
              onChange={(e) => setBusca(e.target.value)}
              className="w-64 h-8 text-sm"
            />
          </div>
        </CardHeader>
        <CardContent>
          {carregando ? (
            <div className="space-y-3">
              {Array.from({ length: 6 }).map((_, i) => (
                <div key={i} className="h-10 bg-gray-100 rounded animate-pulse" />
              ))}
            </div>
          ) : filtrados.length === 0 ? (
            <div className="text-center py-16 text-gray-400">
              <Package className="w-14 h-14 mx-auto mb-4 opacity-25" />
              <p className="text-base font-medium text-gray-500">
                {busca ? 'Nenhum produto encontrado' : 'Nenhum produto cadastrado'}
              </p>
              {!busca && (
                <>
                  <p className="text-sm mt-1 mb-4">Comece cadastrando o primeiro produto.</p>
                  <Link href="/estoque/novo" className={buttonVariants({ variant: 'outline' })}>
                    Cadastrar produto
                  </Link>
                </>
              )}
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Produto</TableHead>
                  <TableHead>Categoria</TableHead>
                  <TableHead className="text-center">Qtd</TableHead>
                  <TableHead className="text-center">Mínimo</TableHead>
                  <TableHead className="text-right">Preço Compra</TableHead>
                  <TableHead className="text-right">Preço Venda</TableHead>
                  <TableHead className="text-right">Ações</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filtrados.map((p) => {
                  const baixo = p.ativo && p.quantidade <= p.estoqueMinimo
                  return (
                    <TableRow key={p.id} className={baixo ? 'bg-orange-50/50' : ''}>
                      <TableCell className="font-medium">
                        <div className="flex items-center gap-2">
                          {baixo && <AlertTriangle className="w-3.5 h-3.5 text-orange-500 shrink-0" />}
                          {p.nome}
                          {!p.ativo && (
                            <span className="text-xs text-gray-400 bg-gray-100 border border-gray-200 rounded-full px-1.5 py-0.5">
                              inativo
                            </span>
                          )}
                        </div>
                      </TableCell>
                      <TableCell className="text-sm text-gray-600">{p.categoria}</TableCell>
                      <TableCell className={`text-center font-semibold ${baixo ? 'text-orange-600' : 'text-gray-900'}`}>
                        {p.quantidade}
                      </TableCell>
                      <TableCell className="text-center text-gray-500">{p.estoqueMinimo}</TableCell>
                      <TableCell className="text-right text-sm">{formatarMoeda(p.precoCompra)}</TableCell>
                      <TableCell className="text-right text-sm font-medium">{formatarMoeda(p.precoVenda)}</TableCell>
                      <TableCell className="text-right">
                        <Link href={`/estoque/${p.id}`}>
                          <Button variant="outline" size="sm" className="gap-1">
                            <Eye className="w-3.5 h-3.5" />
                            Ver
                          </Button>
                        </Link>
                      </TableCell>
                    </TableRow>
                  )
                })}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
