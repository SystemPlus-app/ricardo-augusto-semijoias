'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { Plus, Search, Users, AlertCircle, Download, Loader2 } from 'lucide-react'
import { toast } from 'sonner'
import { Card, CardContent } from '@/components/ui/card'
import { Button, buttonVariants } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { escutarClientes } from '@/lib/services/clientes'
import { formatarMoeda, formatarTelefone } from '@/lib/utils'
import { exportToExcel, type ColumnConfig } from '@/lib/utils/exportExcel'
import type { Cliente } from '@/types'

function SkeletonRow() {
  return (
    <div className="flex items-center justify-between px-4 py-3 border-b last:border-0 animate-pulse">
      <div className="space-y-1.5">
        <div className="h-4 bg-gray-200 rounded w-36" />
        <div className="h-3 bg-gray-100 rounded w-24" />
      </div>
      <div className="h-5 bg-gray-200 rounded w-20" />
    </div>
  )
}

export default function ClientesPage() {
  const [clientes, setClientes] = useState<Cliente[]>([])
  const [carregando, setCarregando] = useState(true)
  const [busca, setBusca] = useState('')
  const [apenasDevedores, setApenasDevedores] = useState(false)
  const [exportando, setExportando] = useState(false)

  const COLUNAS_CLIENTES: ColumnConfig[] = [
    { header: 'Nome', key: 'nome' },
    { header: 'Telefone', key: 'telefone' },
    { header: 'Email', key: 'email' },
    { header: 'Saldo Devedor', key: 'saldo' },
    { header: 'VIP', key: 'vip' },
  ]

  const COLUNAS_DIVIDAS: ColumnConfig[] = [
    { header: 'Nome', key: 'nome' },
    { header: 'Telefone', key: 'telefone' },
    { header: 'Email', key: 'email' },
    { header: 'Saldo Devedor', key: 'saldo' },
  ]

  function handleExportarClientes() {
    setExportando(true)
    try {
      const dados = filtrados.map(c => ({
        nome: c.nome,
        telefone: formatarTelefone(c.telefone),
        email: c.email ?? '',
        saldo: c.saldo > 0 ? formatarMoeda(c.saldo) : 'Em dia',
        vip: c.vip ? 'Sim' : 'Não',
      }))
      const nomeArquivo = apenasDevedores ? 'dividas-aberto' : 'clientes'
      const colunas = apenasDevedores ? COLUNAS_DIVIDAS : COLUNAS_CLIENTES
      exportToExcel(dados, nomeArquivo, colunas)
      toast.success('Excel exportado com sucesso!')
    } catch {
      toast.error('Erro ao exportar')
    } finally {
      setExportando(false)
    }
  }

  useEffect(() => {
    const unsub = escutarClientes(
      (lista) => {
        setClientes(lista)
        setCarregando(false)
      },
      (error) => {
        console.error('Erro ao carregar clientes:', error)
        setCarregando(false)
        toast.error('Nao foi possivel carregar clientes. Verifique Firebase, permissoes e variaveis da Vercel.')
      }
    )
    return unsub
  }, [])

  const filtrados = clientes.filter((c) => {
    if (!c.ativo) return false
    if (apenasDevedores && c.saldo <= 0) return false
    if (busca.trim()) {
      const termo = busca.toLowerCase()
      return c.nome.toLowerCase().includes(termo) || c.telefone.includes(termo)
    }
    return true
  })

  const totalDevedores = clientes.filter((c) => c.ativo && c.saldo > 0).length
  const totalDevidoGeral = clientes.filter((c) => c.ativo).reduce((s, c) => s + c.saldo, 0)

  return (
    <div className="space-y-6">
      {/* Cabeçalho */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Clientes</h1>
          <p className="text-sm text-gray-500 mt-0.5">
            {carregando ? '...' : `${clientes.filter(c => c.ativo).length} clientes cadastrados`}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            className="gap-2"
            onClick={handleExportarClientes}
            disabled={exportando || filtrados.length === 0}
          >
            {exportando ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
            {apenasDevedores ? 'Exportar Dívidas' : 'Exportar Excel'}
          </Button>
          <Link href="/clientes/novo" className={buttonVariants({ className: 'gap-2' })}>
            <Plus className="w-4 h-4" />
            Novo Cliente
          </Link>
        </div>
      </div>

      {/* Cards resumo */}
      {!carregando && totalDevedores > 0 && (
        <div className="grid grid-cols-2 gap-4">
          <Card className="border-orange-200 bg-orange-50">
            <CardContent className="px-4 py-3">
              <p className="text-xs text-orange-600 font-medium">Clientes com saldo devedor</p>
              <p className="text-2xl font-bold text-orange-800 mt-0.5">{totalDevedores}</p>
            </CardContent>
          </Card>
          <Card className="border-red-200 bg-red-50">
            <CardContent className="px-4 py-3">
              <p className="text-xs text-red-600 font-medium">Total em aberto</p>
              <p className="text-2xl font-bold text-red-800 mt-0.5">{formatarMoeda(totalDevidoGeral)}</p>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Filtros */}
      <div className="flex gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
          <Input
            placeholder="Buscar por nome ou telefone..."
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
            className="pl-9 h-10"
          />
        </div>
        <Button
          variant={apenasDevedores ? 'default' : 'outline'}
          onClick={() => setApenasDevedores((v) => !v)}
          className="shrink-0 gap-2"
        >
          <AlertCircle className="w-4 h-4" />
          Com débito
        </Button>
      </div>

      {/* Lista */}
      <Card>
        {carregando ? (
          <div>
            {Array.from({ length: 5 }).map((_, i) => <SkeletonRow key={i} />)}
          </div>
        ) : filtrados.length === 0 ? (
          <CardContent className="py-16 text-center">
            <Users className="w-12 h-12 mx-auto mb-3 text-gray-200" />
            <p className="text-base font-medium text-gray-400">
              {busca || apenasDevedores ? 'Nenhum cliente encontrado' : 'Nenhum cliente cadastrado'}
            </p>
            {!busca && !apenasDevedores && (
              <Link href="/clientes/novo" className={buttonVariants({ variant: 'outline', className: 'mt-4' })}>
                Cadastrar primeiro cliente
              </Link>
            )}
          </CardContent>
        ) : (
          <div>
            {filtrados.map((cliente, idx) => (
              <Link
                key={cliente.id}
                href={`/clientes/${cliente.id}`}
                className={`flex items-center justify-between px-4 py-3 hover:bg-gray-50 transition-colors ${
                  idx !== filtrados.length - 1 ? 'border-b' : ''
                }`}
              >
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-gray-900 truncate">{cliente.nome}</p>
                  <p className="text-xs text-gray-500 mt-0.5">{formatarTelefone(cliente.telefone)}</p>
                </div>
                <div className="shrink-0 ml-4 text-right">
                  {cliente.saldo > 0 ? (
                    <Badge variant="destructive" className="text-xs font-semibold">
                      {formatarMoeda(cliente.saldo)}
                    </Badge>
                  ) : (
                    <Badge variant="secondary" className="text-xs text-gray-500">
                      Em dia
                    </Badge>
                  )}
                </div>
              </Link>
            ))}
          </div>
        )}
      </Card>
    </div>
  )
}
