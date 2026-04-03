'use client'

import { useEffect, useState } from 'react'
import { Users, Plus, Loader2, Pencil } from 'lucide-react'
import { toast } from 'sonner'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from '@/components/ui/table'
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from '@/components/ui/dialog'
import { escutarVendedoras, criarVendedora, atualizarVendedora } from '@/lib/services/vendedoras'
import type { Vendedora } from '@/types'

export default function VendedorasPage() {
  const [vendedoras, setVendedoras] = useState<Vendedora[]>([])
  const [carregando, setCarregando] = useState(true)

  // Form nova vendedora
  const [novoNome, setNovoNome] = useState('')
  const [novaTaxa, setNovaTaxa] = useState('5')
  const [criando, setCriando] = useState(false)

  // Dialog de edição
  const [editando, setEditando] = useState<Vendedora | null>(null)
  const [editNome, setEditNome] = useState('')
  const [editTaxa, setEditTaxa] = useState('')
  const [salvando, setSalvando] = useState(false)

  useEffect(() => {
    return escutarVendedoras((list) => {
      setVendedoras(list)
      setCarregando(false)
    })
  }, [])

  async function handleCriar(e: React.FormEvent) {
    e.preventDefault()
    if (!novoNome.trim()) return
    const taxa = parseFloat(novaTaxa.replace(',', '.'))
    if (isNaN(taxa) || taxa < 0 || taxa > 100) {
      toast.error('Taxa deve ser entre 0 e 100')
      return
    }
    setCriando(true)
    try {
      await criarVendedora({ nome: novoNome.trim(), ativo: true, taxaComissao: taxa / 100 })
      toast.success(`${novoNome.trim()} adicionada com sucesso`)
      setNovoNome('')
      setNovaTaxa('5')
    } catch {
      toast.error('Erro ao adicionar vendedora')
    } finally {
      setCriando(false)
    }
  }

  async function handleToggleAtivo(v: Vendedora) {
    try {
      await atualizarVendedora(v.id, { ativo: !v.ativo })
      toast.success(v.ativo ? `${v.nome} desativada` : `${v.nome} ativada`)
    } catch {
      toast.error('Erro ao atualizar')
    }
  }

  async function handleSalvarEdicao() {
    if (!editando || !editNome.trim()) return
    const taxa = parseFloat(editTaxa.replace(',', '.'))
    if (isNaN(taxa) || taxa < 0 || taxa > 100) {
      toast.error('Taxa deve ser entre 0 e 100')
      return
    }
    setSalvando(true)
    try {
      await atualizarVendedora(editando.id, { nome: editNome.trim(), taxaComissao: taxa / 100 })
      toast.success('Vendedora atualizada')
      setEditando(null)
    } catch {
      toast.error('Erro ao salvar')
    } finally {
      setSalvando(false)
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Vendedoras</h1>
        <p className="text-sm text-gray-500 mt-1">Gerencie a equipe de vendas e taxas de comissão</p>
      </div>

      {/* Form nova vendedora */}
      <Card>
        <CardHeader><CardTitle className="text-base">Adicionar Vendedora</CardTitle></CardHeader>
        <CardContent>
          <form onSubmit={handleCriar} className="flex gap-3 flex-wrap items-end">
            <div className="space-y-1.5 flex-1 min-w-[180px]">
              <Label htmlFor="novo-nome">Nome</Label>
              <Input id="novo-nome" value={novoNome} onChange={(e) => setNovoNome(e.target.value)}
                placeholder="Ex: Maria, Ana..." className="h-10" />
            </div>
            <div className="space-y-1.5 w-36">
              <Label htmlFor="nova-taxa">Comissão (%)</Label>
              <Input id="nova-taxa" type="number" step="0.1" min="0" max="100"
                value={novaTaxa} onChange={(e) => setNovaTaxa(e.target.value)}
                placeholder="5" className="h-10" />
            </div>
            <Button type="submit" disabled={criando || !novoNome.trim()} className="gap-2 h-10">
              {criando ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
              Adicionar
            </Button>
          </form>
        </CardContent>
      </Card>

      {/* Lista */}
      <Card>
        <CardHeader><CardTitle className="text-base">Equipe de Vendas</CardTitle></CardHeader>
        <CardContent>
          {carregando ? (
            <div className="space-y-3">
              {Array.from({ length: 3 }).map((_, i) => (
                <div key={i} className="h-10 bg-gray-100 rounded animate-pulse" />
              ))}
            </div>
          ) : vendedoras.length === 0 ? (
            <div className="text-center py-16 text-gray-400">
              <Users className="w-14 h-14 mx-auto mb-4 opacity-25" />
              <p className="text-base font-medium text-gray-500">Nenhuma vendedora cadastrada</p>
              <p className="text-sm mt-1">Adicione a primeira vendedora acima.</p>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Nome</TableHead>
                  <TableHead className="text-center">Comissão</TableHead>
                  <TableHead className="text-center">Status</TableHead>
                  <TableHead className="text-right">Ações</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {vendedoras.map((v) => (
                  <TableRow key={v.id}>
                    <TableCell className="font-medium">{v.nome}</TableCell>
                    <TableCell className="text-center">
                      {(v.taxaComissao * 100).toFixed(1)}%
                    </TableCell>
                    <TableCell className="text-center">
                      {v.ativo ? (
                        <span className="inline-flex items-center rounded-full bg-green-100 text-green-800 border border-green-200 px-2 py-0.5 text-xs font-medium">Ativa</span>
                      ) : (
                        <span className="inline-flex items-center rounded-full bg-gray-100 text-gray-600 border border-gray-200 px-2 py-0.5 text-xs font-medium">Inativa</span>
                      )}
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex items-center justify-end gap-2">
                        <Button variant="outline" size="sm" className="gap-1"
                          onClick={() => { setEditando(v); setEditNome(v.nome); setEditTaxa(String(v.taxaComissao * 100)) }}>
                          <Pencil className="w-3.5 h-3.5" />
                          Editar
                        </Button>
                        <Button variant={v.ativo ? 'outline' : 'default'} size="sm"
                          onClick={() => handleToggleAtivo(v)}>
                          {v.ativo ? 'Desativar' : 'Ativar'}
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {/* Dialog edição */}
      <Dialog open={!!editando} onOpenChange={(open) => !open && setEditando(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Editar Vendedora</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-1.5">
              <Label>Nome</Label>
              <Input value={editNome} onChange={(e) => setEditNome(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label>Taxa de Comissão (%)</Label>
              <Input type="number" step="0.1" min="0" max="100"
                value={editTaxa} onChange={(e) => setEditTaxa(e.target.value)} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditando(null)}>Cancelar</Button>
            <Button onClick={handleSalvarEdicao} disabled={salvando || !editNome.trim()} className="gap-2">
              {salvando && <Loader2 className="w-4 h-4 animate-spin" />}
              Salvar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
