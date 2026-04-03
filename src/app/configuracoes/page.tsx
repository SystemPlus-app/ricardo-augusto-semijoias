'use client'

import { useState, useEffect } from 'react'
import { format, subDays } from 'date-fns'
import {
  Settings,
  RefreshCw,
  CheckCircle2,
  XCircle,
  ChevronDown,
  ChevronUp,
  AlertCircle,
  Download,
  Loader2,
} from 'lucide-react'
import { toast } from 'sonner'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Separator } from '@/components/ui/separator'
import { escutarVendedoras } from '@/lib/services/vendedoras'
import { importarTransacao } from '@/lib/services/sincronizacao'
import { formatarMoeda } from '@/lib/utils'
import type { Vendedora } from '@/types'

const STORAGE_KEY = 'ra_maquinas_config'

interface ConfigMaquina {
  getnet: { clientId: string; clientSecret: string; sellerId: string; ativo: boolean }
  rede: { pv: string; token: string; ativo: boolean }
}

interface TransacaoPrevia {
  id: string
  tipo: 'getnet' | 'pixnet' | 'rede'
  valor: number
  data: string
  descricao: string
  parcelas: number
  selecionada: boolean
  jaImportada?: boolean
}

function carregarConfig(): ConfigMaquina {
  if (typeof window === 'undefined') return defaultConfig()
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    return raw ? JSON.parse(raw) : defaultConfig()
  } catch {
    return defaultConfig()
  }
}

function defaultConfig(): ConfigMaquina {
  return {
    getnet: { clientId: '', clientSecret: '', sellerId: '', ativo: false },
    rede: { pv: '', token: '', ativo: false },
  }
}

function salvarConfig(c: ConfigMaquina) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(c))
}

// ── Subcomponent: section for a single machine ─────────────────────────────

interface MaquinaCardProps {
  titulo: string
  cor: string
  children: React.ReactNode
  expandido: boolean
  onToggle: () => void
}

function MaquinaCard({ titulo, cor, children, expandido, onToggle }: MaquinaCardProps) {
  return (
    <Card>
      <CardHeader className="pb-3 cursor-pointer select-none" onClick={onToggle}>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className={`w-2.5 h-2.5 rounded-full ${cor}`} />
            <CardTitle className="text-base">{titulo}</CardTitle>
          </div>
          {expandido ? <ChevronUp className="w-4 h-4 text-gray-400" /> : <ChevronDown className="w-4 h-4 text-gray-400" />}
        </div>
      </CardHeader>
      {expandido && <CardContent>{children}</CardContent>}
    </Card>
  )
}

// ── Main page ─────────────────────────────────────────────────────────────

export default function ConfiguracoesPage() {
  const [config, setConfig] = useState<ConfigMaquina>(defaultConfig)
  const [vendedoras, setVendedoras] = useState<Vendedora[]>([])
  const [vendedor, setVendedor] = useState('')
  const [dataInicio, setDataInicio] = useState(format(subDays(new Date(), 7), 'yyyy-MM-dd'))
  const [dataFim, setDataFim] = useState(format(new Date(), 'yyyy-MM-dd'))

  const [expandGetnet, setExpandGetnet] = useState(true)
  const [expandRede, setExpandRede] = useState(true)

  // sync state
  const [buscandoGetnet, setBuscandoGetnet] = useState(false)
  const [buscandoRede, setBuscandoRede] = useState(false)
  const [importando, setImportando] = useState(false)

  const [transacoesGetnet, setTransacoesGetnet] = useState<TransacaoPrevia[]>([])
  const [transacoesRede, setTransacoesRede] = useState<TransacaoPrevia[]>([])

  const [erroGetnet, setErroGetnet] = useState('')
  const [erroRede, setErroRede] = useState('')

  useEffect(() => {
    setConfig(carregarConfig())
    const unsub = escutarVendedoras((vs) => setVendedoras(vs.filter((v) => v.ativo)))
    return () => unsub()
  }, [])

  function updateGetnet(field: string, value: string | boolean) {
    setConfig((c) => ({ ...c, getnet: { ...c.getnet, [field]: value } }))
  }

  function updateRede(field: string, value: string | boolean) {
    setConfig((c) => ({ ...c, rede: { ...c.rede, [field]: value } }))
  }

  function handleSalvar() {
    salvarConfig(config)
    toast.success('Configurações salvas')
  }

  // ── Fetch transactions from Getnet ────────────────────────────────────────

  async function buscarGetnet() {
    setErroGetnet('')
    setTransacoesGetnet([])
    setBuscandoGetnet(true)
    try {
      const res = await fetch('/api/sync/getnet', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          clientId: config.getnet.clientId,
          clientSecret: config.getnet.clientSecret,
          sellerId: config.getnet.sellerId,
          dataInicio,
          dataFim,
        }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.erro ?? 'Erro na busca')
      setTransacoesGetnet(
        data.transacoes.map((t: Omit<TransacaoPrevia, 'selecionada'>) => ({
          ...t,
          selecionada: true,
        }))
      )
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Erro ao buscar transações Getnet'
      setErroGetnet(msg)
    } finally {
      setBuscandoGetnet(false)
    }
  }

  // ── Fetch transactions from Rede ──────────────────────────────────────────

  async function buscarRede() {
    setErroRede('')
    setTransacoesRede([])
    setBuscandoRede(true)
    try {
      const res = await fetch('/api/sync/rede', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          pv: config.rede.pv,
          token: config.rede.token,
          dataInicio,
          dataFim,
        }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.erro ?? 'Erro na busca')
      setTransacoesRede(
        data.transacoes.map((t: Omit<TransacaoPrevia, 'selecionada'>) => ({
          ...t,
          selecionada: true,
        }))
      )
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Erro ao buscar transações Rede'
      setErroRede(msg)
    } finally {
      setBuscandoRede(false)
    }
  }

  // ── Import selected transactions ──────────────────────────────────────────

  async function handleImportar(maquina: 'getnet' | 'rede') {
    const lista = maquina === 'getnet' ? transacoesGetnet : transacoesRede
    const selecionadas = lista.filter((t) => t.selecionada && !t.jaImportada)
    if (selecionadas.length === 0) {
      toast.info('Nenhuma transação selecionada')
      return
    }
    if (!vendedor.trim()) {
      toast.error('Selecione um vendedor antes de importar')
      return
    }

    setImportando(true)
    let importadas = 0
    let duplicadas = 0

    try {
      for (const t of selecionadas) {
        const result = await importarTransacao(
          {
            id: t.id,
            tipo: t.tipo,
            valor: t.valor,
            data: new Date(t.data),
            descricao: t.descricao,
            parcelas: t.parcelas,
          },
          vendedor
        )
        if (result.importada) {
          importadas++
          // Mark as already imported
          if (maquina === 'getnet') {
            setTransacoesGetnet((prev) =>
              prev.map((p) => (p.id === t.id ? { ...p, jaImportada: true, selecionada: false } : p))
            )
          } else {
            setTransacoesRede((prev) =>
              prev.map((p) => (p.id === t.id ? { ...p, jaImportada: true, selecionada: false } : p))
            )
          }
        } else {
          duplicadas++
        }
      }

      if (importadas > 0) {
        toast.success(`${importadas} transação(ões) importada(s) com sucesso`)
      }
      if (duplicadas > 0) {
        toast.info(`${duplicadas} já haviam sido importadas anteriormente`)
      }
    } catch (err) {
      console.error(err)
      toast.error('Erro durante a importação')
    } finally {
      setImportando(false)
    }
  }

  // ── Render helpers ────────────────────────────────────────────────────────

  function TransacoesPreview({
    transacoes,
    onChange,
    maquina,
  }: {
    transacoes: TransacaoPrevia[]
    onChange: (id: string, sel: boolean) => void
    maquina: 'getnet' | 'rede'
  }) {
    if (transacoes.length === 0) return null
    const selecionadas = transacoes.filter((t) => t.selecionada && !t.jaImportada).length
    const total = transacoes
      .filter((t) => t.selecionada && !t.jaImportada)
      .reduce((sum, t) => sum + t.valor, 0)

    return (
      <div className="mt-4 space-y-3">
        <div className="flex items-center justify-between">
          <p className="text-sm font-medium text-gray-700">
            {transacoes.length} transação(ões) encontrada(s)
          </p>
          <p className="text-sm text-gray-500">{selecionadas} selecionadas — {formatarMoeda(total)}</p>
        </div>
        <div className="border rounded-lg overflow-hidden">
          {transacoes.map((t) => (
            <label
              key={t.id}
              className={`flex items-center gap-3 px-4 py-2.5 border-b last:border-0 cursor-pointer transition-colors ${
                t.jaImportada
                  ? 'bg-gray-50 opacity-60'
                  : t.selecionada
                  ? 'bg-green-50 hover:bg-green-100'
                  : 'bg-white hover:bg-gray-50'
              }`}
            >
              <input
                type="checkbox"
                checked={t.selecionada && !t.jaImportada}
                disabled={!!t.jaImportada}
                onChange={(e) => onChange(t.id, e.target.checked)}
                className="w-4 h-4 accent-green-600"
              />
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-gray-800 truncate">{t.descricao}</p>
                <p className="text-xs text-gray-400">
                  {format(new Date(t.data), 'dd/MM/yyyy HH:mm')}
                  {t.parcelas > 1 && ` · ${t.parcelas}x`}
                </p>
              </div>
              <div className="text-right shrink-0">
                <p className="text-sm font-semibold">{formatarMoeda(t.valor)}</p>
                {t.jaImportada && (
                  <p className="text-xs text-green-600 flex items-center gap-1 justify-end">
                    <CheckCircle2 className="w-3 h-3" /> Importada
                  </p>
                )}
              </div>
            </label>
          ))}
        </div>

        <div className="flex items-center gap-2">
          {!vendedor && (
            <p className="text-xs text-amber-600 flex items-center gap-1">
              <AlertCircle className="w-3 h-3" />
              Selecione um vendedor acima para importar
            </p>
          )}
          <Button
            onClick={() => handleImportar(maquina)}
            disabled={importando || selecionadas === 0 || !vendedor}
            className="ml-auto gap-2"
          >
            {importando ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
            Importar {selecionadas > 0 ? `(${selecionadas})` : ''}
          </Button>
        </div>
      </div>
    )
  }

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      {/* Header */}
      <div>
        <div className="flex items-center gap-2">
          <Settings className="w-5 h-5 text-gray-600" />
          <h1 className="text-2xl font-bold text-gray-900">Configurações</h1>
        </div>
        <p className="text-sm text-gray-500 mt-1">Credenciais das maquininhas e sincronização de transações</p>
      </div>

      {/* Período e vendedor */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">Parâmetros de Sincronização</CardTitle>
          <CardDescription>Período e vendedor padrão para as transações importadas</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label>Data Início</Label>
              <Input
                type="date"
                value={dataInicio}
                onChange={(e) => setDataInicio(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label>Data Fim</Label>
              <Input
                type="date"
                value={dataFim}
                onChange={(e) => setDataFim(e.target.value)}
              />
            </div>
          </div>
          <div className="space-y-1.5">
            <Label>Vendedor <span className="text-red-500">*</span></Label>
            {vendedoras.length > 0 ? (
              <select
                value={vendedor}
                onChange={(e) => setVendedor(e.target.value)}
                className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-xs focus:outline-none focus:ring-1 focus:ring-ring"
              >
                <option value="">Selecione a vendedora</option>
                {vendedoras.map((v) => (
                  <option key={v.id} value={v.nome}>{v.nome}</option>
                ))}
              </select>
            ) : (
              <Input
                placeholder="Nome do vendedor"
                value={vendedor}
                onChange={(e) => setVendedor(e.target.value)}
              />
            )}
          </div>
        </CardContent>
      </Card>

      {/* Getnet */}
      <MaquinaCard
        titulo="Getnet"
        cor="bg-blue-500"
        expandido={expandGetnet}
        onToggle={() => setExpandGetnet((v) => !v)}
      >
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-4">
            <div className="space-y-1.5">
              <Label>Client ID</Label>
              <Input
                placeholder="client_id da API Getnet"
                value={config.getnet.clientId}
                onChange={(e) => updateGetnet('clientId', e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label>Client Secret</Label>
              <Input
                type="password"
                placeholder="client_secret da API Getnet"
                value={config.getnet.clientSecret}
                onChange={(e) => updateGetnet('clientSecret', e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label>Seller ID</Label>
              <Input
                placeholder="seller_id da loja"
                value={config.getnet.sellerId}
                onChange={(e) => updateGetnet('sellerId', e.target.value)}
              />
            </div>
          </div>

          <Separator />

          <div className="flex items-center gap-3">
            <Button
              variant="outline"
              onClick={buscarGetnet}
              disabled={buscandoGetnet || !config.getnet.clientId || !config.getnet.clientSecret || !config.getnet.sellerId}
              className="gap-2"
            >
              {buscandoGetnet ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <RefreshCw className="w-4 h-4" />
              )}
              {buscandoGetnet ? 'Buscando...' : 'Buscar Transações'}
            </Button>
            {erroGetnet && (
              <p className="text-sm text-red-600 flex items-center gap-1">
                <XCircle className="w-4 h-4" /> {erroGetnet}
              </p>
            )}
          </div>

          <TransacoesPreview
            transacoes={transacoesGetnet}
            maquina="getnet"
            onChange={(id, sel) =>
              setTransacoesGetnet((prev) =>
                prev.map((t) => (t.id === id ? { ...t, selecionada: sel } : t))
              )
            }
          />
        </div>
      </MaquinaCard>

      {/* Rede */}
      <MaquinaCard
        titulo="Rede"
        cor="bg-purple-500"
        expandido={expandRede}
        onToggle={() => setExpandRede((v) => !v)}
      >
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-4">
            <div className="space-y-1.5">
              <Label>PV (Filiação)</Label>
              <Input
                placeholder="Número de filiação Rede"
                value={config.rede.pv}
                onChange={(e) => updateRede('pv', e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label>Token</Label>
              <Input
                type="password"
                placeholder="Token de integração e.Rede"
                value={config.rede.token}
                onChange={(e) => updateRede('token', e.target.value)}
              />
            </div>
          </div>

          <Separator />

          <div className="flex items-center gap-3">
            <Button
              variant="outline"
              onClick={buscarRede}
              disabled={buscandoRede || !config.rede.pv || !config.rede.token}
              className="gap-2"
            >
              {buscandoRede ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <RefreshCw className="w-4 h-4" />
              )}
              {buscandoRede ? 'Buscando...' : 'Buscar Transações'}
            </Button>
            {erroRede && (
              <p className="text-sm text-red-600 flex items-center gap-1">
                <XCircle className="w-4 h-4" /> {erroRede}
              </p>
            )}
          </div>

          <TransacoesPreview
            transacoes={transacoesRede}
            maquina="rede"
            onChange={(id, sel) =>
              setTransacoesRede((prev) =>
                prev.map((t) => (t.id === id ? { ...t, selecionada: sel } : t))
              )
            }
          />
        </div>
      </MaquinaCard>

      {/* Save button */}
      <div className="flex justify-end">
        <Button onClick={handleSalvar} className="gap-2">
          <CheckCircle2 className="w-4 h-4" />
          Salvar Credenciais
        </Button>
      </div>

      <p className="text-xs text-gray-400 text-center">
        As credenciais são salvas localmente neste dispositivo e nunca enviadas para o servidor.
        Os dados de transações são importados diretamente para o Firebase.
      </p>
    </div>
  )
}
