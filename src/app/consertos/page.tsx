'use client'

import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import {
  Wrench, Plus, Search, Download, Loader2,
  GripVertical, LayoutGrid, List,
} from 'lucide-react'
import { toast } from 'sonner'
import { Button, buttonVariants } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { escutarOS, atualizarStatusOS } from '@/lib/services/os'
import { formatarMoeda, formatarData } from '@/lib/utils'
import { exportToExcel, type ColumnConfig } from '@/lib/utils/exportExcel'
import type { OrdemServico, StatusOS } from '@/types'

/* ─── Tipos ─── */
type Visualizacao = 'kanban' | 'lista'
type FiltroLista = 'abertas' | 'fabricacao' | 'prontas' | 'entregues' | 'todas'

/* ─── Colunas do Kanban ─── */
type Coluna = {
  status: StatusOS
  label: string
  cor: string
  cabecalho: string
  borda: string
}

const COLUNAS: Coluna[] = [
  { status: 'recebida',    label: 'Abertas',       cor: 'bg-blue-100 text-blue-800',   cabecalho: 'bg-blue-50 border-blue-200',   borda: 'border-blue-200' },
  { status: 'em_andamento',label: 'Em Fabricação', cor: 'bg-yellow-100 text-yellow-800',cabecalho: 'bg-yellow-50 border-yellow-200',borda: 'border-yellow-200' },
  { status: 'pronta',      label: 'Prontas',        cor: 'bg-green-100 text-green-800', cabecalho: 'bg-green-50 border-green-200', borda: 'border-green-200' },
  { status: 'entregue',    label: 'Entregues',      cor: 'bg-gray-100 text-gray-600',   cabecalho: 'bg-gray-50 border-gray-200',   borda: 'border-gray-200' },
]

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

/* ─── Utilitários ─── */
function StatusBadge({ status }: { status: StatusOS }) {
  return (
    <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-semibold ${COR_STATUS[status]}`}>
      {LABEL_STATUS[status]}
    </span>
  )
}

/* ─── Skeleton ─── */
function SkeletonKanban() {
  return (
    <div className="flex gap-4 overflow-x-auto pb-4">
      {COLUNAS.map(c => (
        <div key={c.status} className="min-w-[260px] flex-1 space-y-2">
          <div className="h-10 rounded-xl bg-gray-100 animate-pulse" />
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="h-24 rounded-xl bg-gray-100 animate-pulse" />
          ))}
        </div>
      ))}
    </div>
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

/* ─── Card do Kanban ─── */
function OSCard({
  os,
  onDragStart,
}: {
  os: OrdemServico
  onDragStart: (id: string) => void
}) {
  return (
    <div
      draggable
      onDragStart={() => onDragStart(os.id)}
      className="group relative bg-white rounded-xl border border-gray-200 shadow-sm p-3 cursor-grab active:cursor-grabbing hover:shadow-md transition-shadow"
    >
      <GripVertical className="absolute top-3 right-2 w-3.5 h-3.5 text-gray-300 opacity-0 group-hover:opacity-100 transition-opacity" />
      <div className="flex items-center gap-1.5 mb-1.5">
        <span className="text-[10px] font-mono text-gray-400">#{os.id.slice(-6).toUpperCase()}</span>
        <StatusBadge status={os.status} />
      </div>
      <Link
        href={`/consertos/${os.id}`}
        onClick={e => e.stopPropagation()}
        className="block text-sm font-semibold text-gray-900 hover:text-orange-600 transition-colors leading-tight"
      >
        {os.clienteNome}
      </Link>
      {os.descricao && (
        <p className="text-xs text-gray-500 mt-0.5 line-clamp-2">{os.descricao}</p>
      )}
      <div className="flex items-center justify-between mt-2 pt-2 border-t border-gray-100">
        {os.saldoRestante > 0 ? (
          <span className="text-xs font-bold text-orange-600">{formatarMoeda(os.saldoRestante)}</span>
        ) : (
          <span className="text-xs font-semibold text-gray-400">{formatarMoeda(os.valorTotal)}</span>
        )}
        <span className="text-[10px] text-gray-400">{formatarData(os.criadaEm.toDate())}</span>
      </div>
    </div>
  )
}

/* ─── Coluna do Kanban ─── */
function KanbanColuna({
  coluna,
  ordens,
  total,
  isDragOver,
  onDragOver,
  onDragLeave,
  onDrop,
  onDragStart,
  onVerTodas,
}: {
  coluna: Coluna
  ordens: OrdemServico[]
  total: number
  isDragOver: boolean
  onDragOver: (e: React.DragEvent) => void
  onDragLeave: () => void
  onDrop: (status: StatusOS) => void
  onDragStart: (id: string) => void
  onVerTodas?: () => void
}) {
  const ocultados = total - ordens.length

  return (
    <div className="flex flex-col min-w-[260px] flex-1">
      <div className={`flex items-center justify-between px-3 py-2.5 rounded-t-xl border ${coluna.cabecalho}`}>
        <span className="text-sm font-semibold text-gray-700">{coluna.label}</span>
        <span className={`text-xs font-bold px-2 py-0.5 rounded-full ${coluna.cor}`}>{total}</span>
      </div>
      <div
        onDragOver={onDragOver}
        onDragLeave={onDragLeave}
        onDrop={() => onDrop(coluna.status)}
        className={`flex-1 min-h-[200px] rounded-b-xl border border-t-0 p-2 space-y-2 transition-colors ${coluna.borda} ${
          isDragOver ? 'bg-orange-50 border-orange-300' : 'bg-gray-50/50'
        }`}
      >
        {/* Botão "ver todas" para Entregues — acima dos cards */}
        {onVerTodas && (
          <button
            onClick={onVerTodas}
            className="w-full text-center text-xs text-gray-500 hover:text-orange-600 font-semibold py-2 rounded-lg hover:bg-orange-50 border border-dashed border-gray-300 hover:border-orange-300 transition-all"
          >
            {ocultados > 0 ? `+ ${ocultados} ocultas — ` : ''}Ver todas as entregues
          </button>
        )}
        {ordens.length === 0 && !isDragOver && (
          <div className="flex flex-col items-center justify-center h-32 text-gray-300">
            <Wrench className="w-8 h-8 mb-1 opacity-40" />
            <span className="text-xs">Nenhuma OS</span>
          </div>
        )}
        {ordens.map(os => (
          <OSCard key={os.id} os={os} onDragStart={onDragStart} />
        ))}
        {isDragOver && (
          <div className="h-16 border-2 border-dashed border-orange-300 rounded-xl bg-orange-50/50 flex items-center justify-center">
            <span className="text-xs text-orange-400 font-medium">Soltar aqui</span>
          </div>
        )}
      </div>
    </div>
  )
}

/* ─── Página principal ─── */
export default function ConsertosPage() {
  const [ordens, setOrdens] = useState<OrdemServico[]>([])
  const [carregando, setCarregando] = useState(true)
  const [busca, setBusca] = useState('')
  const [exportando, setExportando] = useState(false)
  const [visualizacao, setVisualizacao] = useState<Visualizacao>('kanban')
  const [filtroLista, setFiltroLista] = useState<FiltroLista>('abertas')
  const [dragOverColuna, setDragOverColuna] = useState<StatusOS | null>(null)
  const dragIdRef = useRef<string | null>(null)

  const COLUNAS_EXPORT: ColumnConfig[] = [
    { header: 'ID', key: 'id' },
    { header: 'Cliente', key: 'cliente' },
    { header: 'Descrição', key: 'descricao' },
    { header: 'Status', key: 'status' },
    { header: 'Valor Total', key: 'valorTotal' },
    { header: 'Depósito', key: 'deposito' },
    { header: 'Saldo Restante', key: 'saldoRestante' },
    { header: 'Data', key: 'data' },
  ]

  useEffect(() => {
    const cancelar = escutarOS(novasOrdens => {
      setOrdens(novasOrdens)
      setCarregando(false)
    }, 200)
    return () => cancelar()
  }, [])

  const abertas = ordens.filter(o => ['recebida', 'em_andamento', 'pronta'].includes(o.status))
  const valorEmAberto = abertas.reduce((sum, o) => sum + o.saldoRestante, 0)

  /* ─── Kanban: ordens por coluna ─── */
  function ordensParaColuna(status: StatusOS): OrdemServico[] {
    return ordens
      .filter(o => {
        if (o.status !== status) return false
        if (busca.trim()) return o.clienteNome.toLowerCase().includes(busca.trim().toLowerCase())
        return true
      })
      .sort((a, b) => a.clienteNome.localeCompare(b.clienteNome, 'pt-BR'))
  }

  /* ─── Lista: ordens filtradas ─── */
  const contadores: Record<FiltroLista, number> = {
    abertas:    ordens.filter(o => o.status === 'recebida').length,
    fabricacao: ordens.filter(o => o.status === 'em_andamento').length,
    prontas:    ordens.filter(o => o.status === 'pronta').length,
    entregues:  ordens.filter(o => o.status === 'entregue').length,
    todas:      ordens.filter(o => o.status !== 'cancelada').length,
  }

  const ordensFiltradas = ordens
    .filter(o => {
      const termo = busca.trim().toLowerCase()
      if (termo) {
        if (o.status === 'cancelada') return false
        return o.clienteNome.toLowerCase().includes(termo)
      }
      if (filtroLista === 'abertas'    && o.status !== 'recebida')    return false
      if (filtroLista === 'fabricacao' && o.status !== 'em_andamento') return false
      if (filtroLista === 'prontas'    && o.status !== 'pronta')       return false
      if (filtroLista === 'entregues'  && o.status !== 'entregue')     return false
      if (filtroLista === 'todas'      && o.status === 'cancelada')    return false
      return true
    })
    .sort((a, b) => a.clienteNome.localeCompare(b.clienteNome, 'pt-BR'))

  const filtrosPrincipais: { key: FiltroLista; label: string; cor: string }[] = [
    { key: 'abertas',    label: 'Abertas',      cor: 'bg-blue-100 text-blue-800 border-blue-300' },
    { key: 'fabricacao', label: 'Em Fabricação', cor: 'bg-yellow-100 text-yellow-800 border-yellow-300' },
    { key: 'prontas',    label: 'Prontas',       cor: 'bg-green-100 text-green-800 border-green-300' },
    { key: 'entregues',  label: 'Entregues',     cor: 'bg-gray-100 text-gray-600 border-gray-300' },
  ]

  /* ─── Export ─── */
  function handleExportar() {
    setExportando(true)
    try {
      const dados = (visualizacao === 'lista' ? ordensFiltradas : ordens.filter(o => o.status !== 'cancelada'))
        .map(os => ({
          id: '#' + os.id.slice(-6).toUpperCase(),
          cliente: os.clienteNome,
          descricao: os.descricao,
          status: LABEL_STATUS[os.status],
          valorTotal: formatarMoeda(os.valorTotal),
          deposito: formatarMoeda(os.deposito),
          saldoRestante: formatarMoeda(os.saldoRestante),
          data: formatarData(os.criadaEm.toDate()),
        }))
      exportToExcel(dados, 'consertos', COLUNAS_EXPORT)
      toast.success('Excel exportado com sucesso!')
    } catch {
      toast.error('Erro ao exportar')
    } finally {
      setExportando(false)
    }
  }

  /* ─── Drag & Drop ─── */
  function handleDragStart(id: string) { dragIdRef.current = id }

  function handleDragOver(e: React.DragEvent, status: StatusOS) {
    e.preventDefault()
    setDragOverColuna(status)
  }

  function handleDragLeave() { setDragOverColuna(null) }

  async function handleDrop(novoStatus: StatusOS) {
    setDragOverColuna(null)
    const id = dragIdRef.current
    if (!id) return
    dragIdRef.current = null
    const os = ordens.find(o => o.id === id)
    if (!os || os.status === novoStatus) return
    if (novoStatus === 'entregue' && os.saldoRestante > 0) {
      toast.warning('Para marcar como entregue, acesse a OS e registre o pagamento final.')
      return
    }
    setOrdens(prev => prev.map(o => o.id === id ? { ...o, status: novoStatus } : o))
    try {
      await atualizarStatusOS(id, novoStatus)
      toast.success(`OS movida para "${LABEL_STATUS[novoStatus]}"`)
    } catch {
      toast.error('Erro ao atualizar status')
      setOrdens(prev => prev.map(o => o.id === id ? { ...o, status: os.status } : o))
    }
  }

  /* ─── Ver todas entregues ─── */
  function verTodasEntregues() {
    setVisualizacao('lista')
    setFiltroLista('entregues')
  }

  return (
    <div className="space-y-5">
      {/* Cabeçalho */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Consertos</h1>
          <p className="text-sm text-gray-500 mt-0.5">Ordens de serviço de consertos de semijoias</p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            className="gap-2"
            onClick={handleExportar}
            disabled={exportando || ordens.length === 0}
          >
            {exportando ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
            Exportar Excel
          </Button>
          <Link href="/consertos/nova" className={buttonVariants({ variant: 'default' }) + ' gap-2'}>
            <Plus className="w-4 h-4" />
            Nova OS
          </Link>
        </div>
      </div>

      {/* Resumo */}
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

      {/* Toggle de visualização + busca */}
      <div className="flex items-center gap-3">
        {/* Toggle Kanban / Lista */}
        <div className="flex items-center bg-gray-100 rounded-xl p-1 shrink-0">
          <button
            onClick={() => setVisualizacao('kanban')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-semibold transition-all ${
              visualizacao === 'kanban'
                ? 'bg-white text-gray-900 shadow-sm'
                : 'text-gray-500 hover:text-gray-700'
            }`}
          >
            <LayoutGrid className="w-4 h-4" />
            Kanban
          </button>
          <button
            onClick={() => setVisualizacao('lista')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-semibold transition-all ${
              visualizacao === 'lista'
                ? 'bg-white text-gray-900 shadow-sm'
                : 'text-gray-500 hover:text-gray-700'
            }`}
          >
            <List className="w-4 h-4" />
            Lista
          </button>
        </div>

        {/* Barra de busca */}
        <div className="relative flex-1">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
          <input
            type="text"
            value={busca}
            onChange={e => setBusca(e.target.value)}
            placeholder="Buscar por nome do cliente..."
            className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-gray-300 bg-white text-sm
              shadow-[0_1px_4px_rgba(0,0,0,0.12)]
              focus:outline-none focus:border-gray-500 focus:shadow-[0_0_0_3px_rgba(0,0,0,0.08)]
              placeholder:text-gray-400 transition-all"
          />
          {busca && (
            <button
              onClick={() => setBusca('')}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-gray-400 hover:text-gray-600 bg-gray-100 hover:bg-gray-200 rounded-full px-2 py-0.5 transition-colors"
            >
              limpar
            </button>
          )}
        </div>
      </div>

      {/* ── Visualização Kanban ── */}
      {visualizacao === 'kanban' && (
        carregando ? <SkeletonKanban /> : (
          <div className="flex gap-4 overflow-x-auto pb-4">
            {COLUNAS.map(coluna => {
              const todasDaColuna = ordensParaColuna(coluna.status)
              const isEntregues = coluna.status === 'entregue'
              const exibidas = isEntregues ? todasDaColuna.slice(0, 5) : todasDaColuna
              return (
                <KanbanColuna
                  key={coluna.status}
                  coluna={coluna}
                  ordens={exibidas}
                  total={todasDaColuna.length}
                  isDragOver={dragOverColuna === coluna.status}
                  onDragStart={handleDragStart}
                  onDragOver={e => handleDragOver(e, coluna.status)}
                  onDragLeave={handleDragLeave}
                  onDrop={handleDrop}
                  onVerTodas={isEntregues ? verTodasEntregues : undefined}
                />
              )
            })}
          </div>
        )
      )}

      {/* ── Visualização Lista ── */}
      {visualizacao === 'lista' && (
        <div className="space-y-4">
          {/* Filtros de aba */}
          <div className="flex gap-2 flex-wrap items-center">
            {filtrosPrincipais.map(f => (
              <button
                key={f.key}
                onClick={() => setFiltroLista(f.key)}
                className={`rounded-full px-4 py-1.5 text-sm font-semibold transition-all border flex items-center gap-1.5 ${
                  filtroLista === f.key
                    ? 'bg-gray-900 text-white border-gray-900'
                    : 'bg-white text-gray-600 border-gray-200 hover:border-gray-400'
                }`}
              >
                {f.label}
                {contadores[f.key] > 0 && (
                  <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded-full ${
                    filtroLista === f.key ? 'bg-white/20 text-white' : f.cor
                  }`}>
                    {contadores[f.key]}
                  </span>
                )}
              </button>
            ))}
            <button
              onClick={() => setFiltroLista('todas')}
              className={`rounded-full px-4 py-1.5 text-sm font-semibold transition-all border ${
                filtroLista === 'todas'
                  ? 'bg-gray-900 text-white border-gray-900'
                  : 'bg-white text-gray-500 border-gray-200 hover:border-gray-400'
              }`}
            >
              Todas ({contadores.todas})
            </button>
          </div>

          {/* Lista de OS */}
          <Card>
            <CardHeader>
              <CardTitle className="text-base">
                {filtroLista === 'todas' ? 'Todas as OS' :
                 filtroLista === 'fabricacao' ? 'Em Fabricação' :
                 filtrosPrincipais.find(f => f.key === filtroLista)?.label}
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
                    {filtroLista === 'todas'
                      ? 'Comece registrando a primeira ordem de serviço.'
                      : 'Nenhuma OS neste filtro no momento.'}
                  </p>
                  {filtroLista === 'todas' && (
                    <Link href="/consertos/nova" className={buttonVariants({ variant: 'outline' })}>
                      Criar primeira OS
                    </Link>
                  )}
                </div>
              ) : (
                <div className="divide-y divide-gray-100">
                  {ordensFiltradas.map(os => (
                    <Link
                      key={os.id}
                      href={`/consertos/${os.id}`}
                      className="flex items-center justify-between py-3 px-1 hover:bg-gray-50 rounded-lg transition-colors gap-4 group"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2 mb-0.5">
                          <span className="text-xs font-mono text-gray-400">#{os.id.slice(-6).toUpperCase()}</span>
                          <StatusBadge status={os.status} />
                        </div>
                        <p className="text-sm font-semibold text-gray-900">{os.clienteNome}</p>
                        <p className="text-xs text-gray-500 truncate">{os.descricao}</p>
                      </div>
                      <div className="text-right shrink-0">
                        {os.saldoRestante > 0 ? (
                          <p className="text-sm font-bold text-orange-600">{formatarMoeda(os.saldoRestante)}</p>
                        ) : (
                          <p className="text-sm font-semibold text-gray-400">{formatarMoeda(os.valorTotal)}</p>
                        )}
                        <p className="text-xs text-gray-400 mt-0.5">{formatarData(os.criadaEm.toDate())}</p>
                      </div>
                    </Link>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  )
}
