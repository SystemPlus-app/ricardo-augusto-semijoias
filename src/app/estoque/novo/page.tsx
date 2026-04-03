'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { ArrowLeft, Loader2, AlertCircle } from 'lucide-react'
import { toast } from 'sonner'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button, buttonVariants } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { criarProduto } from '@/lib/services/estoque'
import { formatarMoeda } from '@/lib/utils'

export default function NovoProdutoPage() {
  const router = useRouter()
  const [nome, setNome] = useState('')
  const [categoria, setCategoria] = useState('')
  const [descricao, setDescricao] = useState('')
  const [precoCompraStr, setPrecoCompraStr] = useState('')
  const [precoVendaStr, setPrecoVendaStr] = useState('')
  const [quantidadeStr, setQuantidadeStr] = useState('0')
  const [estoqueMinimoStr, setEstoqueMinimoStr] = useState('5')
  const [erros, setErros] = useState<Record<string, string>>({})
  const [salvando, setSalvando] = useState(false)

  const precoCompra = parseFloat(precoCompraStr.replace(',', '.')) || 0
  const precoVenda = parseFloat(precoVendaStr.replace(',', '.')) || 0
  const margem = precoCompra > 0 ? ((precoVenda - precoCompra) / precoCompra) * 100 : 0

  function validar(): boolean {
    const novos: Record<string, string> = {}
    if (!nome.trim()) novos.nome = 'Informe o nome do produto'
    if (!categoria.trim()) novos.categoria = 'Informe a categoria'
    if (!precoCompraStr || precoCompra <= 0) novos.precoCompra = 'Informe o preço de compra'
    if (!precoVendaStr || precoVenda <= 0) novos.precoVenda = 'Informe o preço de venda'
    const qtd = parseInt(quantidadeStr)
    if (isNaN(qtd) || qtd < 0) novos.quantidade = 'Quantidade inválida'
    const min = parseInt(estoqueMinimoStr)
    if (isNaN(min) || min < 0) novos.estoqueMinimo = 'Estoque mínimo inválido'
    setErros(novos)
    return Object.keys(novos).length === 0
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!validar()) return
    setSalvando(true)
    try {
      await criarProduto({
        nome: nome.trim(),
        categoria: categoria.trim(),
        descricao: descricao.trim() || undefined,
        precoCompra,
        precoVenda,
        quantidade: parseInt(quantidadeStr),
        estoqueMinimo: parseInt(estoqueMinimoStr),
        ativo: true,
      })
      toast.success('Produto cadastrado com sucesso!')
      router.push('/estoque')
    } catch {
      toast.error('Erro ao cadastrar produto.')
    } finally {
      setSalvando(false)
    }
  }

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <div className="flex items-center gap-3">
        <Link href="/estoque" className={buttonVariants({ variant: 'outline', size: 'icon' })}>
          <ArrowLeft className="w-4 h-4" />
        </Link>
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Novo Produto</h1>
          <p className="text-sm text-gray-500 mt-0.5">Cadastre um produto no estoque</p>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-5">
        {/* Identificação */}
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base">Identificação</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5 col-span-2 sm:col-span-1">
                <Label htmlFor="nome">
                  Nome <span className="text-red-500">*</span>
                </Label>
                <Input
                  id="nome"
                  value={nome}
                  onChange={(e) => {
                    setNome(e.target.value)
                    setErros((err) => { const n = { ...err }; delete n.nome; return n })
                  }}
                  placeholder="Ex: Brinco Dourado Oval..."
                  className="h-10"
                  aria-invalid={!!erros.nome}
                />
                {erros.nome && (
                  <p className="text-xs text-red-600 flex items-center gap-1">
                    <AlertCircle className="w-3 h-3" />{erros.nome}
                  </p>
                )}
              </div>
              <div className="space-y-1.5 col-span-2 sm:col-span-1">
                <Label htmlFor="categoria">
                  Categoria <span className="text-red-500">*</span>
                </Label>
                <Input
                  id="categoria"
                  value={categoria}
                  onChange={(e) => {
                    setCategoria(e.target.value)
                    setErros((err) => { const n = { ...err }; delete n.categoria; return n })
                  }}
                  placeholder="Ex: Brincos, Colares, Anéis..."
                  className="h-10"
                  aria-invalid={!!erros.categoria}
                />
                {erros.categoria && (
                  <p className="text-xs text-red-600 flex items-center gap-1">
                    <AlertCircle className="w-3 h-3" />{erros.categoria}
                  </p>
                )}
              </div>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="descricao">
                Descrição <span className="text-gray-400 font-normal text-xs">(opcional)</span>
              </Label>
              <Textarea
                id="descricao"
                value={descricao}
                onChange={(e) => setDescricao(e.target.value)}
                placeholder="Detalhes adicionais do produto..."
                className="min-h-16"
              />
            </div>
          </CardContent>
        </Card>

        {/* Preços */}
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base">Preços</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label htmlFor="precoCompra">
                  Preço de Compra (R$) <span className="text-red-500">*</span>
                </Label>
                <div className="relative">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500 text-sm font-medium">R$</span>
                  <Input
                    id="precoCompra"
                    type="number"
                    inputMode="decimal"
                    step="0.01"
                    min="0.01"
                    value={precoCompraStr}
                    onChange={(e) => {
                      setPrecoCompraStr(e.target.value)
                      setErros((err) => { const n = { ...err }; delete n.precoCompra; return n })
                    }}
                    placeholder="0,00"
                    className="h-10 pl-9"
                    aria-invalid={!!erros.precoCompra}
                  />
                </div>
                {erros.precoCompra && (
                  <p className="text-xs text-red-600 flex items-center gap-1">
                    <AlertCircle className="w-3 h-3" />{erros.precoCompra}
                  </p>
                )}
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="precoVenda">
                  Preço de Venda (R$) <span className="text-red-500">*</span>
                </Label>
                <div className="relative">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500 text-sm font-medium">R$</span>
                  <Input
                    id="precoVenda"
                    type="number"
                    inputMode="decimal"
                    step="0.01"
                    min="0.01"
                    value={precoVendaStr}
                    onChange={(e) => {
                      setPrecoVendaStr(e.target.value)
                      setErros((err) => { const n = { ...err }; delete n.precoVenda; return n })
                    }}
                    placeholder="0,00"
                    className="h-10 pl-9"
                    aria-invalid={!!erros.precoVenda}
                  />
                </div>
                {erros.precoVenda && (
                  <p className="text-xs text-red-600 flex items-center gap-1">
                    <AlertCircle className="w-3 h-3" />{erros.precoVenda}
                  </p>
                )}
              </div>
            </div>
            {precoCompra > 0 && precoVenda > 0 && (
              <div className={`rounded-lg px-4 py-2.5 text-sm flex items-center justify-between ${
                margem >= 0 ? 'bg-green-50 border border-green-200 text-green-800' : 'bg-red-50 border border-red-200 text-red-700'
              }`}>
                <span>Margem de lucro</span>
                <span className="font-bold">
                  {margem.toFixed(1)}% ({formatarMoeda(precoVenda - precoCompra)} por unidade)
                </span>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Estoque */}
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base">Estoque Inicial</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label htmlFor="quantidade">Quantidade Inicial</Label>
                <Input
                  id="quantidade"
                  type="number"
                  min="0"
                  value={quantidadeStr}
                  onChange={(e) => setQuantidadeStr(e.target.value)}
                  className="h-10"
                  aria-invalid={!!erros.quantidade}
                />
                {erros.quantidade && (
                  <p className="text-xs text-red-600 flex items-center gap-1">
                    <AlertCircle className="w-3 h-3" />{erros.quantidade}
                  </p>
                )}
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="estoqueMinimo">
                  Estoque Mínimo{' '}
                  <span className="text-gray-400 font-normal text-xs">(alerta)</span>
                </Label>
                <Input
                  id="estoqueMinimo"
                  type="number"
                  min="0"
                  value={estoqueMinimoStr}
                  onChange={(e) => setEstoqueMinimoStr(e.target.value)}
                  className="h-10"
                  aria-invalid={!!erros.estoqueMinimo}
                />
                {erros.estoqueMinimo && (
                  <p className="text-xs text-red-600 flex items-center gap-1">
                    <AlertCircle className="w-3 h-3" />{erros.estoqueMinimo}
                  </p>
                )}
              </div>
            </div>
          </CardContent>
        </Card>

        <div className="flex gap-3 justify-end pb-6">
          <Link href="/estoque" className={buttonVariants({ variant: 'outline' })}>
            Cancelar
          </Link>
          <Button type="submit" disabled={salvando} className="gap-2 min-w-[160px]">
            {salvando && <Loader2 className="w-4 h-4 animate-spin" />}
            {salvando ? 'Salvando...' : 'Cadastrar Produto'}
          </Button>
        </div>
      </form>
    </div>
  )
}
