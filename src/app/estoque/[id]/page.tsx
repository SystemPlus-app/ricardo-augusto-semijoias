'use client'

import { useEffect, useState } from 'react'
import { useParams, useRouter } from 'next/navigation'
import Link from 'next/link'
import {
  ArrowLeft,
  Loader2,
  AlertCircle,
  Package,
  TrendingUp,
  TrendingDown,
  RotateCcw,
  Pencil,
  Check,
  X,
} from 'lucide-react'
import { toast } from 'sonner'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button, buttonVariants } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Separator } from '@/components/ui/separator'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  buscarProdutoPorId,
  atualizarProduto,
  registrarMovimentacao,
  escutarMovimentacoes,
} from '@/lib/services/estoque'
import { formatarMoeda, formatarDataHora } from '@/lib/utils'
import type { Produto, MovimentacaoEstoque, TipoMovimentacao } from '@/types'

const ICONE_TIPO: Record<TipoMovimentacao, React.ReactNode> = {
  entrada: <TrendingUp className="w-4 h-4 text-green-600" />,
  saida: <TrendingDown className="w-4 h-4 text-red-600" />,
  ajuste: <RotateCcw className="w-4 h-4 text-blue-600" />,
}

const LABEL_TIPO: Record<TipoMovimentacao, string> = {
  entrada: 'Entrada',
  saida: 'Saída',
  ajuste: 'Ajuste',
}

const COR_TIPO: Record<TipoMovimentacao, string> = {
  entrada: 'bg-green-100 text-green-700 border-green-200',
  saida: 'bg-red-100 text-red-700 border-red-200',
  ajuste: 'bg-blue-100 text-blue-700 border-blue-200',
}

export default function ProdutoDetalhePage() {
  const params = useParams<{ id: string }>()
  const router = useRouter()
  const id = params.id

  const [produto, setProduto] = useState<Produto | null>(null)
  const [carregando, setCarregando] = useState(true)
  const [naoEncontrado, setNaoEncontrado] = useState(false)
  const [movimentacoes, setMovimentacoes] = useState<MovimentacaoEstoque[]>([])

  // Edição inline
  const [editando, setEditando] = useState(false)
  const [editNome, setEditNome] = useState('')
  const [editCategoria, setEditCategoria] = useState('')
  const [editPrecoCompra, setEditPrecoCompra] = useState('')
  const [editPrecoVenda, setEditPrecoVenda] = useState('')
  const [editMin, setEditMin] = useState('')
  const [salvandoEdit, setSalvandoEdit] = useState(false)

  // Movimentação
  const [dialogMov, setDialogMov] = useState(false)
  const [tipoMov, setTipoMov] = useState<TipoMovimentacao>('entrada')
  const [qtdStr, setQtdStr] = useState('')
  const [motivoMov, setMotivoMov] = useState('')
  const [salvandoMov, setSalvandoMov] = useState(false)
  const [erroMov, setErroMov] = useState('')

  useEffect(() => {
    buscarProdutoPorId(id)
      .then((p) => {
        if (!p) setNaoEncontrado(true)
        else setProduto(p)
      })
      .catch(() => setNaoEncontrado(true))
      .finally(() => setCarregando(false))
  }, [id])

  useEffect(() => {
    return escutarMovimentacoes(id, setMovimentacoes)
  }, [id])

  function abrirEdicao() {
    if (!produto) return
    setEditNome(produto.nome)
    setEditCategoria(produto.categoria)
    setEditPrecoCompra(String(produto.precoCompra))
    setEditPrecoVenda(String(produto.precoVenda))
    setEditMin(String(produto.estoqueMinimo))
    setEditando(true)
  }

  async function handleSalvarEdicao() {
    if (!produto) return
    setSalvandoEdit(true)
    try {
      const dados = {
        nome: editNome.trim(),
        categoria: editCategoria.trim(),
        precoCompra: parseFloat(editPrecoCompra.replace(',', '.')) || produto.precoCompra,
        precoVenda: parseFloat(editPrecoVenda.replace(',', '.')) || produto.precoVenda,
        estoqueMinimo: parseInt(editMin) || 0,
      }
      await atualizarProduto(id, dados)
      setProduto((p) => p ? { ...p, ...dados } : p)
      toast.success('Produto atualizado')
      setEditando(false)
    } catch {
      toast.error('Erro ao atualizar produto')
    } finally {
      setSalvandoEdit(false)
    }
  }

  async function handleMovimentar() {
    if (!produto) return
    const qtd = parseInt(qtdStr)
    if (!qtdStr || isNaN(qtd) || qtd <= 0) {
      setErroMov('Informe uma quantidade válida maior que zero')
      return
    }
    if (!motivoMov.trim()) {
      setErroMov('Informe o motivo')
      return
    }
    setSalvandoMov(true)
    try {
      await registrarMovimentacao({
        produtoId: id,
        produtoNome: produto.nome,
        tipo: tipoMov,
        quantidade: qtd,
        motivo: motivoMov.trim(),
      })
      // Atualiza qty local
      const delta = tipoMov === 'entrada' ? qtd : tipoMov === 'saida' ? -qtd : qtd - produto.quantidade
      setProduto((p) => p ? { ...p, quantidade: tipoMov === 'ajuste' ? qtd : p.quantidade + delta } : p)
      toast.success('Movimentação registrada')
      setDialogMov(false)
      setQtdStr('')
      setMotivoMov('')
      setErroMov('')
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : 'Erro ao registrar movimentação'
      toast.error(msg)
    } finally {
      setSalvandoMov(false)
    }
  }

  if (carregando) {
    return (
      <div className="max-w-2xl mx-auto space-y-4">
        <div className="h-8 w-48 bg-gray-200 rounded animate-pulse" />
        <div className="h-40 bg-gray-100 rounded-xl animate-pulse" />
        <div className="h-40 bg-gray-100 rounded-xl animate-pulse" />
      </div>
    )
  }

  if (naoEncontrado || !produto) {
    return (
      <div className="max-w-2xl mx-auto space-y-4">
        <Link href="/estoque" className={buttonVariants({ variant: 'outline', size: 'sm' }) + ' gap-2'}>
          <ArrowLeft className="w-4 h-4" /> Voltar
        </Link>
        <Card>
          <CardContent className="py-16 text-center text-gray-400">
            <Package className="w-12 h-12 mx-auto mb-3 opacity-30" />
            <p className="text-base font-medium text-gray-500">Produto não encontrado.</p>
          </CardContent>
        </Card>
      </div>
    )
  }

  const baixo = produto.ativo && produto.quantidade <= produto.estoqueMinimo
  const margem = produto.precoCompra > 0
    ? ((produto.precoVenda - produto.precoCompra) / produto.precoCompra) * 100
    : 0

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      {/* Cabeçalho */}
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div className="flex items-center gap-3">
          <Link href="/estoque" className={buttonVariants({ variant: 'outline', size: 'icon' })}>
            <ArrowLeft className="w-4 h-4" />
          </Link>
          <div>
            <h1 className="text-2xl font-bold text-gray-900">{produto.nome}</h1>
            <p className="text-sm text-gray-500 mt-0.5">{produto.categoria}</p>
          </div>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" className="gap-1" onClick={abrirEdicao}>
            <Pencil className="w-3.5 h-3.5" />
            Editar
          </Button>
          <Button size="sm" className="gap-1" onClick={() => setDialogMov(true)}>
            <Package className="w-3.5 h-3.5" />
            Movimentar
          </Button>
        </div>
      </div>

      {/* Alerta estoque baixo */}
      {baixo && (
        <div className="flex items-center gap-2 rounded-lg bg-orange-50 border border-orange-200 px-4 py-3">
          <AlertCircle className="w-4 h-4 text-orange-600 shrink-0" />
          <p className="text-sm text-orange-800 font-medium">
            Estoque abaixo do mínimo! Atual: <strong>{produto.quantidade}</strong> / Mínimo:{' '}
            <strong>{produto.estoqueMinimo}</strong>
          </p>
        </div>
      )}

      {/* Resumo */}
      <div className="grid grid-cols-3 gap-4">
        <Card>
          <CardContent className="pt-4">
            <p className="text-xs text-gray-500">Em Estoque</p>
            <p className={`text-3xl font-bold mt-1 ${baixo ? 'text-orange-600' : 'text-gray-900'}`}>
              {produto.quantidade}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4">
            <p className="text-xs text-gray-500">Preço Venda</p>
            <p className="text-xl font-bold text-gray-900 mt-1">{formatarMoeda(produto.precoVenda)}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4">
            <p className="text-xs text-gray-500">Margem</p>
            <p className={`text-xl font-bold mt-1 ${margem >= 0 ? 'text-green-700' : 'text-red-600'}`}>
              {margem.toFixed(0)}%
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Detalhes */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">Detalhes do Produto</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3 text-sm">
          <div className="flex justify-between py-1">
            <span className="text-gray-500">Preço de Compra</span>
            <span className="font-medium">{formatarMoeda(produto.precoCompra)}</span>
          </div>
          <Separator />
          <div className="flex justify-between py-1">
            <span className="text-gray-500">Preço de Venda</span>
            <span className="font-medium">{formatarMoeda(produto.precoVenda)}</span>
          </div>
          <Separator />
          <div className="flex justify-between py-1">
            <span className="text-gray-500">Lucro unitário</span>
            <span className="font-medium text-green-700">
              {formatarMoeda(produto.precoVenda - produto.precoCompra)} ({margem.toFixed(1)}%)
            </span>
          </div>
          <Separator />
          <div className="flex justify-between py-1">
            <span className="text-gray-500">Estoque Mínimo</span>
            <span className="font-medium">{produto.estoqueMinimo}</span>
          </div>
          <Separator />
          <div className="flex justify-between py-1">
            <span className="text-gray-500">Valor em Estoque</span>
            <span className="font-medium">{formatarMoeda(produto.quantidade * produto.precoCompra)}</span>
          </div>
          {produto.descricao && (
            <>
              <Separator />
              <div className="py-1">
                <p className="text-gray-500 mb-1">Descrição</p>
                <p className="font-medium whitespace-pre-wrap">{produto.descricao}</p>
              </div>
            </>
          )}
        </CardContent>
      </Card>

      {/* Histórico de movimentações */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">Histórico de Movimentações</CardTitle>
        </CardHeader>
        <CardContent>
          {movimentacoes.length === 0 ? (
            <p className="text-center text-sm text-gray-400 py-8">Nenhuma movimentação registrada.</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Data</TableHead>
                  <TableHead>Tipo</TableHead>
                  <TableHead className="text-center">Qtd</TableHead>
                  <TableHead>Motivo</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {movimentacoes.map((m) => (
                  <TableRow key={m.id}>
                    <TableCell className="text-sm text-gray-600 whitespace-nowrap">
                      {formatarDataHora(m.criadoEm.toDate())}
                    </TableCell>
                    <TableCell>
                      <span className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs font-medium ${COR_TIPO[m.tipo]}`}>
                        {ICONE_TIPO[m.tipo]}
                        {LABEL_TIPO[m.tipo]}
                      </span>
                    </TableCell>
                    <TableCell className="text-center font-semibold">
                      {m.tipo === 'saida' ? `-${m.quantidade}` : m.tipo === 'ajuste' ? `=${m.quantidade}` : `+${m.quantidade}`}
                    </TableCell>
                    <TableCell className="text-sm text-gray-600">{m.motivo}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {/* Dialog de edição */}
      <Dialog open={editando} onOpenChange={(open) => !open && setEditando(false)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Editar Produto</DialogTitle>
          </DialogHeader>
          <div className="space-y-3 py-2">
            <div className="space-y-1.5">
              <Label>Nome</Label>
              <Input value={editNome} onChange={(e) => setEditNome(e.target.value)} className="h-10" />
            </div>
            <div className="space-y-1.5">
              <Label>Categoria</Label>
              <Input value={editCategoria} onChange={(e) => setEditCategoria(e.target.value)} className="h-10" />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Preço Compra (R$)</Label>
                <Input type="number" step="0.01" value={editPrecoCompra} onChange={(e) => setEditPrecoCompra(e.target.value)} className="h-10" />
              </div>
              <div className="space-y-1.5">
                <Label>Preço Venda (R$)</Label>
                <Input type="number" step="0.01" value={editPrecoVenda} onChange={(e) => setEditPrecoVenda(e.target.value)} className="h-10" />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label>Estoque Mínimo</Label>
              <Input type="number" min="0" value={editMin} onChange={(e) => setEditMin(e.target.value)} className="h-10" />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditando(false)}>Cancelar</Button>
            <Button onClick={handleSalvarEdicao} disabled={salvandoEdit} className="gap-2">
              {salvandoEdit && <Loader2 className="w-4 h-4 animate-spin" />}
              Salvar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Dialog de movimentação */}
      <Dialog open={dialogMov} onOpenChange={(open) => { setDialogMov(open); if (!open) { setQtdStr(''); setMotivoMov(''); setErroMov('') } }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Movimentar Estoque — {produto.nome}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-1.5">
              <Label>Tipo de Movimentação</Label>
              <Select value={tipoMov} onValueChange={(v) => { setTipoMov(v as TipoMovimentacao); setErroMov('') }}>
                <SelectTrigger className="h-10">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="entrada">Entrada (adicionar ao estoque)</SelectItem>
                  <SelectItem value="saida">Saída (retirar do estoque)</SelectItem>
                  <SelectItem value="ajuste">Ajuste (definir quantidade absoluta)</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>
                {tipoMov === 'ajuste' ? 'Nova Quantidade' : 'Quantidade'}
                <span className="text-red-500"> *</span>
              </Label>
              <Input
                type="number"
                min="1"
                value={qtdStr}
                onChange={(e) => { setQtdStr(e.target.value); setErroMov('') }}
                placeholder={tipoMov === 'ajuste' ? `Estoque atual: ${produto.quantidade}` : '0'}
                className="h-10"
              />
            </div>
            <div className="space-y-1.5">
              <Label>Motivo <span className="text-red-500">*</span></Label>
              <Input
                value={motivoMov}
                onChange={(e) => { setMotivoMov(e.target.value); setErroMov('') }}
                placeholder="Ex: compra, venda avulsa, inventário..."
                className="h-10"
              />
            </div>
            {erroMov && (
              <p className="text-sm text-red-600 flex items-center gap-1">
                <AlertCircle className="w-3.5 h-3.5" />{erroMov}
              </p>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogMov(false)}>Cancelar</Button>
            <Button onClick={handleMovimentar} disabled={salvandoMov} className="gap-2">
              {salvandoMov && <Loader2 className="w-4 h-4 animate-spin" />}
              Confirmar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
