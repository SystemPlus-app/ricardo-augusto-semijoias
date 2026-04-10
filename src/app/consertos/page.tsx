'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { Wrench, Plus, Search, Download, Loader2 } from 'lucide-react'
import { toast } from 'sonner'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button, buttonVariants } from '@/components/ui/button'
import { escutarOS } from '@/lib/services/os'
import { formatarMoeda, formatarData } from '@/lib/utils'
import { exportToExcel, type ColumnConfig } from '@/lib/utils/exportExcel'
import type { OrdemServico, StatusOS } from '@/types'

type FiltroStatus = 'abertas' | 'fabricacao' | 'prontas' | 'entregues' | 'todas'

const LABEL_STATUS: Record<StatusOS, string> = {
  recebida: 'Recebida',
  em_andamento: 'Em Andamento',
  pronta: 'Pronta',
  entregue: 'Entregue',
  cancelada: 'Cancelada',
}

const COR_STATUS: Record<StatusOS, string> = {
  recebida: 'bg-blue-100 text-blue-800',
  em_andamento: 'bg-yellow-100 text-yellow-800',
  pronta: 'bg-green-100 text-green-800',
  entregue: 'bg-gray-100 text-gray-600',
  cancelada: 'bg-red-100 text-red-700',
}

function StatusBadge({ status }: { status: StatusOS }) {
  return (
    <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ${COR_STATUS[status]}`}>
      {LABEL_STATUS[status]}
    </span>
  )
}

function SkeletonList() {
  return (
    <div className="space-y-3">
      {Array.from({ length: 5 }).map((_, i) => (
        <div key={i} className="h-20 bg-gray-100 rounded-xl animate-pulse" />
      ))}
    </div>
  )
}

export default function ConsertosPage() {
  const [ordens, setOrdens] = useState<OrdemServico[]>([])
  const [carregando, setCarregando] = useState(true)
  const [filtro, setFiltro] = useState<FiltroStatus>('abertas')
  const [busca, setBusca] = useState('')
  const [exportando, setExportando] = useState(false)

  const COLUNAS_CONSERTOS: ColumnConfig[] = [
    { header: 'ID', key: 'id' },
    { header: 'Cliente', key: 'cliente' },
    { header: 'Descrição', key: 'descricao' },
    { header: 'Status', key: 'status' },
    { header: 'Valor Total', key: 'valorTotal' },
    { header: 'Depósito', key: 'deposito' },
    { header: 'Saldo Restante', key: 'saldoRestante' },
    { header: 'Data', key: 'data' },
  ]

  function handleExportarConsertos() {
    setExportando(true)
    try {
      const dados = ordensFiltradas.map(os => ({
        id: '#' + os.id.slice(-6).toUpperCase(),
        cliente: os.clienteNome,
        descricao: os.descricao,
        status: LABEL_STATUS[os.status],
        valorTotal: formatarMoeda(os.valorTotal),
        deposito: formatarMoeda(os.deposito),
        saldoRestante: formatarMoeda(os.saldoRestante),
        data: formatarData(os.criadaEm.toDate()),
      }))
      exportToExcel(dados, `consertos-${filtro}`, COLUNAS_CONSERTOS)
      toast.success('Excel exportado com sucesso!')
    } catch {
      toast.error('Erro ao exportar')
    } finally {
      setExportando(false)
    }
  }

  useEffect(() => {
    const cancelar = escutarOS((novasOrdens) => {
      setOrdens(novasOrdens)
      setCarregando(false)
    }, 100)
    return () => cancelar()
  }, [])

  const abertas = ordens.filter(o => ['recebida', 'em_andamento', 'pronta'].includes(o.status))
  const valorEmAberto = abertas.reduce((sum, o) => sum + o.saldoRestante, 0)

  const ordensFiltradas = ordens.filter(o => {
    if (filtro === 'abertas' && o.status !== 'recebida') return false
    if (filtro === 'fabricacao' && o.status !== 'em_andamento') return false
    if (filtro === 'prontas' && o.status !== 'pronta') return false
    if (filtro === 'entregues' && o.status !== 'entregue') return false
    if (filtro === 'todas' && o.status === 'cancelada') return false
    if (busca.trim()) {
      const termo = busca.trim().toLowerCase()
      return o.clienteNome.toLowerCase().includes(termo)
    }
    return true
  })

  const contadores: Record<FiltroStatus, number> = {
    abertas: ordens.filter(o => o.status === 'recebida').length,
    fabricacao: ordens.filter(o => o.status === 'em_andamento').length,
    prontas: ordens.filter(o => o.status === 'pronta').length,
    entregues: ordens.filter(o => o.status === 'entregue').length,
    todas: ordens.filter(o => o.status !== 'cancelada').length,
  }

  const filtrosPrincipais: { key: FiltroStatus; label: string; cor: string }[] = [
    { key: 'abertas',    label: 'Abertas',       cor: 'bg-blue-100 text-blue-800 border-blue-300' },
    { key: 'fabricacao', label: 'Em Fabricação',  cor: 'bg-yellow-100 text-yellow-800 border-yellow-300' },
    { key: 'prontas',    label: 'Prontas',        cor: 'bg-green-100 text-green-800 border-green-300' },
    { key: 'entregues',  label: 'Entregues',      cor: 'bg-gray-100 text-gray-600 border-gray-300' },
  ]

  return (
    <div className="space-y-6">
      {/* Cabeçalho */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Consertos</h1>
          <p className="text-sm text-gray-500 mt-1">Ordens de serviço de consertos de semijoias</p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            className="gap-2"
            onClick={handleExportarConsertos}
            disabled={exportando || ordensFiltradas.length === 0}
          >
            {exportando ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
            Exportar Excel
          </Button>
          <Link
            href="/consertos/nova"
            className={buttonVariants({ variant: 'default' }) + ' gap-2'}
          >
            <Plus className="w-4 h-4" />
            Nova OS
          </Link>
        </div>
      </div>

      {/* Cards de resumo */}
      <div className="grid grid-cols-2 gap-4">
        <Card>
          <CardContent className="pt-5">
            <p className="text-sm text-gray-500">OS em Aberto</p>
            <p className="text-3xl font-bold text-gray-900 mt-1">{carregando ? '—' : abertas.length}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-5">
            <p className="text-sm text-gray-500">Saldo a Receber</p>
            <p className="text-3xl font-bold text-orange-600 mt-1">
              {carregando ? '—' : formatarMoeda(valorEmAberto)}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Busca */}
      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
        <input
          type="text"
          value={busca}
          onChange={e => setBusca(e.target.value)}
          placeholder="Buscar por nome do cliente..."
          className="w-full pl-9 pr-4 py-2 rounded-lg border border-input bg-background text-sm focus:outline-none focus:ring-2 focus:ring-ring"
        />
      </div>

      {/* Filtros */}
      <div className="flex gap-2 flex-wrap items-center">
        {filtrosPrincipais.map(f => (
          <button
            key={f.key}
            onClick={() => setFiltro(f.key)}
            className={`rounded-full px-4 py-1.5 text-sm font-semibold transition-all border flex items-center gap-1.5 ${
              filtro === f.key
                ? 'bg-gray-900 text-white border-gray-900'
                : 'bg-white text-gray-600 border-gray-200 hover:border-gray-400'
            }`}
          >
            {f.label}
            {contadores[f.key] > 0 && (
              <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded-full ${
                filtro === f.key ? 'bg-white/20 text-white' : f.cor
              }`}>
                {contadores[f.key]}
              </span>
            )}
          </button>
        ))}
        <button
          onClick={() => setFiltro('todas')}
          className={`rounded-full px-4 py-1.5 text-sm font-semibold transition-all border ${
            filtro === 'todas'
              ? 'bg-gray-900 text-white border-gray-900'
              : 'bg-white text-gray-500 border-gray-200 hover:border-gray-400'
          }`}
        >
          Todas ({contadores.todas})
        </button>
      </div>

      {/* Lista */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">
            {filtro === 'todas' ? 'Todas as OS' :
             filtro === 'fabricacao' ? 'Em Fabricação' :
             filtrosPrincipais.find(f => f.key === filtro)?.label}
          </CardTitle>
        </CardHeader>
        <CardContent>
          {carregando ? (
            <SkeletonList />
          ) : ordensFiltradas.length === 0 ? (
            <div className="text-center py-16 text-gray-400">
              <Wrench className="w-14 h-14 mx-auto mb-4 opacity-25" />
              <p className="text-base font-medium text-gray-500">Nenhuma OS encontrada</p>
              <p className="text-sm mt-1 mb-4">
                {filtro === 'todas'
                  ? 'Comece registrando a primeira ordem de serviço.'
                  : 'Nenhuma OS neste filtro no momento.'}
              </p>
              {filtro === 'todas' && (
                <Link href="/consertos/nova" className={buttonVariants({ variant: 'outline' })}>
                  Criar primeira OS
                </Link>
              )}
            </div>
          ) : (
            <div className="divide-y divide-gray-100">
              {ordensFiltradas.map((os) => (
                <Link
                  key={os.id}
                  href={`/consertos/${os.id}`}
                  className="flex items-center justify-between py-3 px-1 hover:bg-gray-50 rounded-lg transition-colors gap-4 group"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 mb-0.5">
                      <span className="text-xs font-mono text-gray-400">
                        #{os.id.slice(-6).toUpperCase()}
                      </span>
                      <StatusBadge status={os.status} />
                    </div>
                    <p className="text-sm font-semibold text-gray-900">{os.clienteNome}</p>
                    <p className="text-xs text-gray-500 truncate">{os.descricao}</p>
                  </div>
                  <div className="text-right shrink-0">
                    {os.saldoRestante > 0 ? (
                      <p className="text-sm font-bold text-orange-600">
                        {formatarMoeda(os.saldoRestante)}
                      </p>
                    ) : (
                      <p className="text-sm font-semibold text-gray-400">
                        {formatarMoeda(os.valorTotal)}
                      </p>
                    )}
                    <p className="text-xs text-gray-400 mt-0.5">
                      {formatarData(os.criadaEm.toDate())}
                    </p>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
