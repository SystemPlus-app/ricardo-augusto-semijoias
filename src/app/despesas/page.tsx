'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { Receipt, Plus, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button, buttonVariants } from '@/components/ui/button'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { escutarDespesas, excluirDespesa } from '@/lib/services/despesas'
import { formatarMoeda, formatarData } from '@/lib/utils'
import type { Despesa, CategoriaDespesa } from '@/types'

const MESES = [
  { valor: 1, label: 'Janeiro' },
  { valor: 2, label: 'Fevereiro' },
  { valor: 3, label: 'Março' },
  { valor: 4, label: 'Abril' },
  { valor: 5, label: 'Maio' },
  { valor: 6, label: 'Junho' },
  { valor: 7, label: 'Julho' },
  { valor: 8, label: 'Agosto' },
  { valor: 9, label: 'Setembro' },
  { valor: 10, label: 'Outubro' },
  { valor: 11, label: 'Novembro' },
  { valor: 12, label: 'Dezembro' },
]

const LABEL_CATEGORIA: Record<CategoriaDespesa, string> = {
  aluguel: 'Aluguel',
  fornecedor: 'Fornecedor',
  marketing: 'Marketing',
  equipamentos: 'Equipamentos',
  pessoal: 'Pessoal',
  impostos: 'Impostos',
  outros: 'Outros',
}

const COR_CATEGORIA: Record<CategoriaDespesa, string> = {
  aluguel: 'bg-red-100 text-red-700 border-red-200',
  fornecedor: 'bg-blue-100 text-blue-700 border-blue-200',
  marketing: 'bg-purple-100 text-purple-700 border-purple-200',
  equipamentos: 'bg-yellow-100 text-yellow-700 border-yellow-200',
  pessoal: 'bg-green-100 text-green-700 border-green-200',
  impostos: 'bg-orange-100 text-orange-700 border-orange-200',
  outros: 'bg-gray-100 text-gray-700 border-gray-200',
}

const anoAtual = new Date().getFullYear()
const ANOS = [anoAtual - 1, anoAtual, anoAtual + 1]

export default function DespesasPage() {
  const hoje = new Date()
  const [mes, setMes] = useState(hoje.getMonth() + 1)
  const [ano, setAno] = useState(anoAtual)
  const [despesas, setDespesas] = useState<Despesa[]>([])
  const [carregando, setCarregando] = useState(true)
  const [excluindo, setExcluindo] = useState<Despesa | null>(null)

  const anoMes = `${ano}-${String(mes).padStart(2, '0')}`

  useEffect(() => {
    setCarregando(true)
    return escutarDespesas(anoMes, (list) => {
      setDespesas(list)
      setCarregando(false)
    })
  }, [anoMes])

  const total = despesas.reduce((s, d) => s + d.valor, 0)

  const porCategoria = despesas.reduce(
    (acc, d) => {
      acc[d.categoria] = (acc[d.categoria] ?? 0) + d.valor
      return acc
    },
    {} as Record<string, number>
  )

  async function confirmarExclusao() {
    if (!excluindo) return
    try {
      await excluirDespesa(excluindo.id)
      toast.success('Despesa excluída')
    } catch {
      toast.error('Erro ao excluir despesa')
    } finally {
      setExcluindo(null)
    }
  }

  const nomeMes = MESES.find((m) => m.valor === mes)?.label ?? ''

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between flex-wrap gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Despesas</h1>
          <p className="text-sm text-gray-500 mt-1">Controle os gastos da loja por mês</p>
        </div>
        <Link
          href="/despesas/nova"
          className={buttonVariants({ variant: 'default' }) + ' gap-2'}
        >
          <Plus className="w-4 h-4" />
          Nova Despesa
        </Link>
      </div>

      {/* Filtro de período */}
      <Card>
        <CardContent className="pt-4">
          <div className="flex gap-3 flex-wrap">
            <div className="w-44">
              <Select value={String(mes)} onValueChange={(v) => setMes(Number(v))}>
                <SelectTrigger>
                  <SelectValue placeholder="Mês" />
                </SelectTrigger>
                <SelectContent>
                  {MESES.map((m) => (
                    <SelectItem key={m.valor} value={String(m.valor)}>
                      {m.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="w-28">
              <Select value={String(ano)} onValueChange={(v) => setAno(Number(v))}>
                <SelectTrigger>
                  <SelectValue placeholder="Ano" />
                </SelectTrigger>
                <SelectContent>
                  {ANOS.map((a) => (
                    <SelectItem key={a} value={String(a)}>
                      {a}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Cards de resumo */}
      {!carregando && despesas.length > 0 && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <Card className="col-span-2 md:col-span-1">
            <CardContent className="pt-4">
              <p className="text-sm text-gray-500">Total {nomeMes}</p>
              <p className="text-2xl font-bold text-red-700 mt-1">{formatarMoeda(total)}</p>
              <p className="text-xs text-gray-400 mt-0.5">
                {despesas.length} despesa{despesas.length !== 1 ? 's' : ''}
              </p>
            </CardContent>
          </Card>
          {Object.entries(porCategoria)
            .sort(([, a], [, b]) => b - a)
            .slice(0, 3)
            .map(([cat, val]) => (
              <Card key={cat}>
                <CardContent className="pt-4">
                  <p className="text-sm text-gray-500">
                    {LABEL_CATEGORIA[cat as CategoriaDespesa] ?? cat}
                  </p>
                  <p className="text-xl font-bold text-gray-800 mt-1">{formatarMoeda(val)}</p>
                </CardContent>
              </Card>
            ))}
        </div>
      )}

      {/* Tabela */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">
            Despesas — {nomeMes} {ano}
          </CardTitle>
        </CardHeader>
        <CardContent>
          {carregando ? (
            <div className="space-y-3">
              {Array.from({ length: 5 }).map((_, i) => (
                <div key={i} className="h-10 bg-gray-100 rounded animate-pulse" />
              ))}
            </div>
          ) : despesas.length === 0 ? (
            <div className="text-center py-16 text-gray-400">
              <Receipt className="w-14 h-14 mx-auto mb-4 opacity-25" />
              <p className="text-base font-medium text-gray-500">
                Nenhuma despesa em {nomeMes} {ano}
              </p>
              <p className="text-sm mt-1 mb-4">Registre os gastos deste mês.</p>
              <Link href="/despesas/nova" className={buttonVariants({ variant: 'outline' })}>
                Registrar despesa
              </Link>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Data</TableHead>
                  <TableHead>Descrição</TableHead>
                  <TableHead>Categoria</TableHead>
                  <TableHead className="text-right">Valor</TableHead>
                  <TableHead className="text-right">Ações</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {despesas.map((d) => (
                  <TableRow key={d.id}>
                    <TableCell className="text-sm text-gray-600 whitespace-nowrap">
                      {formatarData(d.data.toDate())}
                    </TableCell>
                    <TableCell className="font-medium">{d.descricao}</TableCell>
                    <TableCell>
                      <span
                        className={`inline-flex items-center rounded-full border px-2 py-0.5 text-xs font-medium ${
                          COR_CATEGORIA[d.categoria] ?? 'bg-gray-100 text-gray-700'
                        }`}
                      >
                        {LABEL_CATEGORIA[d.categoria] ?? d.categoria}
                      </span>
                    </TableCell>
                    <TableCell className="text-right font-semibold text-red-700">
                      {formatarMoeda(d.valor)}
                    </TableCell>
                    <TableCell className="text-right">
                      <Button
                        variant="outline"
                        size="sm"
                        className="gap-1 text-red-600 hover:text-red-700"
                        onClick={() => setExcluindo(d)}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        Excluir
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
              <tfoot>
                <TableRow className="bg-gray-50 font-bold border-t-2">
                  <TableCell colSpan={3} className="font-bold">
                    Total
                  </TableCell>
                  <TableCell className="text-right font-bold text-red-700">
                    {formatarMoeda(total)}
                  </TableCell>
                  <TableCell />
                </TableRow>
              </tfoot>
            </Table>
          )}
        </CardContent>
      </Card>

      <AlertDialog open={!!excluindo} onOpenChange={(open) => !open && setExcluindo(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Excluir despesa?</AlertDialogTitle>
            <AlertDialogDescription>
              {excluindo && (
                <>
                  <strong>{excluindo.descricao}</strong> — {formatarMoeda(excluindo.valor)}
                  <br />
                </>
              )}
              Esta ação não pode ser desfeita.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction variant="destructive" onClick={confirmarExclusao}>
              Excluir
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
