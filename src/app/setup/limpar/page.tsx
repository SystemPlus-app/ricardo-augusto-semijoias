'use client'

import { useState } from 'react'
import { collection, getDocs, writeBatch } from 'firebase/firestore'
import { db } from '@/lib/firebase'
import { Trash2, Loader2, CheckCircle2, AlertTriangle, ShieldAlert } from 'lucide-react'

const COLECOES = [
  { id: 'clientes',              label: 'Clientes' },
  { id: 'transacoes_clientes',   label: 'Transações de clientes' },
  { id: 'vendas',                label: 'Vendas' },
  { id: 'ordens_servico',        label: 'Ordens de serviço (consertos)' },
  { id: 'caixa',                 label: 'Caixa diário' },
  { id: 'movimentacoes_caixa',   label: 'Movimentações de caixa' },
  { id: 'despesas',              label: 'Despesas' },
  { id: 'produtos',              label: 'Produtos (estoque)' },
  { id: 'movimentacoes_estoque', label: 'Movimentações de estoque' },
  { id: 'vendedoras',            label: 'Vendedoras' },
  { id: 'comissoes_manuais',     label: 'Comissões manuais' },
  { id: 'vouchers',              label: 'Vouchers' },
  { id: 'parcelas_fiado',        label: 'Parcelas de fiado' },
  { id: 'fornecedores',          label: 'Fornecedores' },
  { id: 'contas_pagar',          label: 'Contas a pagar' },
  { id: 'daily_summary',         label: 'Resumos diários' },
]

type StatusItem = 'aguardando' | 'limpando' | 'ok' | 'vazia' | 'erro'

async function limparColecao(nome: string): Promise<{ deletados: number }> {
  const snap = await getDocs(collection(db, nome))
  if (snap.empty) return { deletados: 0 }

  // Firestore batch suporta até 500 operações por vez
  const chunks: typeof snap.docs[] = []
  for (let i = 0; i < snap.docs.length; i += 500) {
    chunks.push(snap.docs.slice(i, i + 500))
  }

  for (const chunk of chunks) {
    const batch = writeBatch(db)
    chunk.forEach(d => batch.delete(d.ref))
    await batch.commit()
  }

  return { deletados: snap.docs.length }
}

export default function LimparDadosPage() {
  const [confirmacao, setConfirmacao] = useState('')
  const [rodando, setRodando] = useState(false)
  const [concluido, setConcluido] = useState(false)
  const [status, setStatus] = useState<Record<string, StatusItem>>({})
  const [contagens, setContagens] = useState<Record<string, number>>({})
  const [erros, setErros] = useState<Record<string, string>>({})

  const confirmacaoCorreta = confirmacao.trim().toUpperCase() === 'LIMPAR'

  async function handleLimpar() {
    if (!confirmacaoCorreta) return
    setRodando(true)

    const statusInicial: Record<string, StatusItem> = {}
    COLECOES.forEach(c => { statusInicial[c.id] = 'aguardando' })
    setStatus(statusInicial)

    for (const col of COLECOES) {
      setStatus(prev => ({ ...prev, [col.id]: 'limpando' }))
      try {
        const { deletados } = await limparColecao(col.id)
        setContagens(prev => ({ ...prev, [col.id]: deletados }))
        setStatus(prev => ({ ...prev, [col.id]: deletados === 0 ? 'vazia' : 'ok' }))
      } catch (e) {
        const msg = e instanceof Error ? e.message : 'Erro desconhecido'
        setErros(prev => ({ ...prev, [col.id]: msg }))
        setStatus(prev => ({ ...prev, [col.id]: 'erro' }))
      }
    }

    setRodando(false)
    setConcluido(true)
  }

  return (
    <div className="min-h-screen bg-gray-50 flex items-center justify-center px-4 py-12">
      <div className="w-full max-w-lg bg-white rounded-2xl shadow-lg overflow-hidden">

        {/* Header */}
        <div className="bg-red-600 px-6 py-5">
          <div className="flex items-center gap-3">
            <ShieldAlert className="w-6 h-6 text-white shrink-0" />
            <div>
              <h1 className="text-lg font-bold text-white">Limpar dados de teste</h1>
              <p className="text-sm text-red-100 mt-0.5">Esta operação é irreversível.</p>
            </div>
          </div>
        </div>

        <div className="px-6 py-5 space-y-5">

          {!concluido ? (
            <>
              {/* Aviso */}
              <div className="flex items-start gap-3 rounded-xl bg-amber-50 border border-amber-200 px-4 py-3">
                <AlertTriangle className="w-5 h-5 text-amber-500 shrink-0 mt-0.5" />
                <div className="text-sm text-amber-800 space-y-1">
                  <p className="font-semibold">Atenção: todos os dados abaixo serão apagados permanentemente.</p>
                  <p>Os <strong>usuários e senhas</strong> de acesso serão mantidos.</p>
                </div>
              </div>

              {/* Lista de coleções */}
              <div className="rounded-xl border divide-y text-sm">
                {COLECOES.map(col => {
                  const s = status[col.id]
                  return (
                    <div key={col.id} className="flex items-center justify-between px-4 py-2.5 gap-3">
                      <span className="text-gray-700">{col.label}</span>
                      {s === 'limpando' && <Loader2 className="w-4 h-4 animate-spin text-gray-400 shrink-0" />}
                      {s === 'ok' && (
                        <span className="flex items-center gap-1 text-xs text-green-700 shrink-0">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          {contagens[col.id]} apagado{contagens[col.id] !== 1 ? 's' : ''}
                        </span>
                      )}
                      {s === 'vazia' && <span className="text-xs text-gray-400 shrink-0">Já vazia</span>}
                      {s === 'erro' && <span className="text-xs text-red-600 shrink-0">Erro</span>}
                    </div>
                  )
                })}
              </div>

              {/* Confirmação */}
              <div className="space-y-2">
                <label className="text-sm font-medium text-gray-700">
                  Para confirmar, digite <span className="font-bold text-red-600">LIMPAR</span>:
                </label>
                <input
                  type="text"
                  value={confirmacao}
                  onChange={e => setConfirmacao(e.target.value)}
                  disabled={rodando}
                  placeholder="LIMPAR"
                  className="w-full h-10 rounded-lg border border-gray-300 px-3 text-sm focus:outline-none focus:ring-2 focus:ring-red-400 disabled:opacity-50"
                />
              </div>

              <button
                onClick={handleLimpar}
                disabled={!confirmacaoCorreta || rodando}
                className="w-full flex items-center justify-center gap-2 rounded-xl bg-red-600 py-3 text-sm font-semibold text-white hover:bg-red-700 disabled:opacity-40 disabled:cursor-not-allowed transition"
              >
                {rodando
                  ? <><Loader2 className="w-4 h-4 animate-spin" /> Limpando...</>
                  : <><Trash2 className="w-4 h-4" /> Apagar todos os dados de teste</>
                }
              </button>
            </>
          ) : (
            /* Conclusão */
            <div className="space-y-4 py-2">
              <div className="flex items-center gap-3">
                <CheckCircle2 className="w-8 h-8 text-green-500 shrink-0" />
                <div>
                  <p className="font-semibold text-gray-900">Sistema limpo com sucesso!</p>
                  <p className="text-sm text-gray-500 mt-0.5">Pronto para receber os dados reais.</p>
                </div>
              </div>

              <div className="rounded-xl border divide-y text-sm">
                {COLECOES.map(col => {
                  const s = status[col.id]
                  const n = contagens[col.id] ?? 0
                  return (
                    <div key={col.id} className="flex items-center justify-between px-4 py-2 gap-3">
                      <span className="text-gray-600">{col.label}</span>
                      {s === 'ok'    && <span className="text-xs font-medium text-green-700">{n} apagado{n !== 1 ? 's' : ''}</span>}
                      {s === 'vazia' && <span className="text-xs text-gray-400">Vazia</span>}
                      {s === 'erro'  && <span className="text-xs text-red-600">{erros[col.id]}</span>}
                    </div>
                  )
                })}
              </div>

              <a
                href="/"
                className="block w-full text-center rounded-xl bg-gray-900 py-3 text-sm font-semibold text-white hover:bg-gray-700 transition"
              >
                Ir para o painel →
              </a>
            </div>
          )}

        </div>
      </div>
    </div>
  )
}
