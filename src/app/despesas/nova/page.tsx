'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { ArrowLeft, Loader2, AlertCircle } from 'lucide-react'
import { toast } from 'sonner'
import { Timestamp } from 'firebase/firestore'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button, buttonVariants } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { criarDespesa } from '@/lib/services/despesas'
import type { CategoriaDespesa } from '@/types'

const CATEGORIAS: { valor: CategoriaDespesa; label: string }[] = [
  { valor: 'aluguel', label: 'Aluguel' },
  { valor: 'fornecedor', label: 'Fornecedor' },
  { valor: 'marketing', label: 'Marketing' },
  { valor: 'equipamentos', label: 'Equipamentos' },
  { valor: 'pessoal', label: 'Pessoal' },
  { valor: 'impostos', label: 'Impostos' },
  { valor: 'outros', label: 'Outros' },
]

export default function NovaDespesaPage() {
  const router = useRouter()
  const [descricao, setDescricao] = useState('')
  const [valorStr, setValorStr] = useState('')
  const [categoria, setCategoria] = useState<CategoriaDespesa | ''>('')
  const [dataStr, setDataStr] = useState(new Date().toISOString().slice(0, 10))
  const [observacoes, setObservacoes] = useState('')
  const [erros, setErros] = useState<Record<string, string>>({})
  const [salvando, setSalvando] = useState(false)

  function validar(): boolean {
    const novos: Record<string, string> = {}
    if (!descricao.trim()) novos.descricao = 'Informe a descrição'
    const valor = parseFloat(valorStr.replace(',', '.'))
    if (!valorStr || isNaN(valor) || valor <= 0) novos.valor = 'Informe um valor maior que zero'
    if (!categoria) novos.categoria = 'Selecione uma categoria'
    if (!dataStr) novos.data = 'Informe a data'
    setErros(novos)
    return Object.keys(novos).length === 0
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!validar()) return
    setSalvando(true)
    try {
      const valor = parseFloat(valorStr.replace(',', '.'))
      const data = Timestamp.fromDate(new Date(dataStr + 'T12:00:00'))
      await criarDespesa({
        descricao: descricao.trim(),
        valor,
        categoria: categoria as CategoriaDespesa,
        data,
        ...(observacoes.trim() ? { observacoes: observacoes.trim() } : {}),
      })
      toast.success('Despesa registrada com sucesso!')
      router.push('/despesas')
    } catch {
      toast.error('Erro ao registrar despesa. Tente novamente.')
    } finally {
      setSalvando(false)
    }
  }

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <div className="flex items-center gap-3">
        <Link href="/despesas" className={buttonVariants({ variant: 'outline', size: 'icon' })}>
          <ArrowLeft className="w-4 h-4" />
        </Link>
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Nova Despesa</h1>
          <p className="text-sm text-gray-500 mt-0.5">Registre um gasto da loja</p>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-5">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base">Detalhes</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="descricao">
                Descrição <span className="text-red-500">*</span>
              </Label>
              <Input
                id="descricao"
                value={descricao}
                onChange={(e) => {
                  setDescricao(e.target.value)
                  setErros((err) => { const n = { ...err }; delete n.descricao; return n })
                }}
                placeholder="Ex: Aluguel do mês, compra de estoque..."
                className="h-10"
                aria-invalid={!!erros.descricao}
              />
              {erros.descricao && (
                <p className="text-sm text-red-600 flex items-center gap-1">
                  <AlertCircle className="w-3.5 h-3.5" />
                  {erros.descricao}
                </p>
              )}
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label htmlFor="valor">
                  Valor (R$) <span className="text-red-500">*</span>
                </Label>
                <div className="relative">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500 text-sm font-medium">
                    R$
                  </span>
                  <Input
                    id="valor"
                    type="number"
                    inputMode="decimal"
                    step="0.01"
                    min="0.01"
                    value={valorStr}
                    onChange={(e) => {
                      setValorStr(e.target.value)
                      setErros((err) => { const n = { ...err }; delete n.valor; return n })
                    }}
                    placeholder="0,00"
                    className="h-10 pl-9"
                    aria-invalid={!!erros.valor}
                  />
                </div>
                {erros.valor && (
                  <p className="text-xs text-red-600 flex items-center gap-1">
                    <AlertCircle className="w-3 h-3" />
                    {erros.valor}
                  </p>
                )}
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="data">
                  Data <span className="text-red-500">*</span>
                </Label>
                <Input
                  id="data"
                  type="date"
                  value={dataStr}
                  onChange={(e) => {
                    setDataStr(e.target.value)
                    setErros((err) => { const n = { ...err }; delete n.data; return n })
                  }}
                  className="h-10"
                  aria-invalid={!!erros.data}
                />
                {erros.data && (
                  <p className="text-xs text-red-600 flex items-center gap-1">
                    <AlertCircle className="w-3 h-3" />
                    {erros.data}
                  </p>
                )}
              </div>
            </div>

            <div className="space-y-1.5">
              <Label>
                Categoria <span className="text-red-500">*</span>
              </Label>
              <Select
                value={categoria}
                onValueChange={(v) => {
                  setCategoria(v as CategoriaDespesa)
                  setErros((err) => { const n = { ...err }; delete n.categoria; return n })
                }}
              >
                <SelectTrigger className="h-10" aria-invalid={!!erros.categoria}>
                  <SelectValue placeholder="Selecione uma categoria..." />
                </SelectTrigger>
                <SelectContent>
                  {CATEGORIAS.map((c) => (
                    <SelectItem key={c.valor} value={c.valor}>
                      {c.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {erros.categoria && (
                <p className="text-sm text-red-600 flex items-center gap-1">
                  <AlertCircle className="w-3.5 h-3.5" />
                  {erros.categoria}
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="obs">
                Observações{' '}
                <span className="text-gray-400 font-normal text-xs">(opcional)</span>
              </Label>
              <Textarea
                id="obs"
                value={observacoes}
                onChange={(e) => setObservacoes(e.target.value)}
                placeholder="Detalhes adicionais..."
                className="min-h-16"
              />
            </div>
          </CardContent>
        </Card>

        <div className="flex gap-3 justify-end pb-6">
          <Link href="/despesas" className={buttonVariants({ variant: 'outline' })}>
            Cancelar
          </Link>
          <Button type="submit" disabled={salvando} className="gap-2 min-w-[160px]">
            {salvando && <Loader2 className="w-4 h-4 animate-spin" />}
            {salvando ? 'Registrando...' : 'Registrar Despesa'}
          </Button>
        </div>
      </form>
    </div>
  )
}
