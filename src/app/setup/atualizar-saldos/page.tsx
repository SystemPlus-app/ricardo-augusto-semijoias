'use client'

import { useEffect, useState } from 'react'
import { toast } from 'sonner'
import { doc, updateDoc } from 'firebase/firestore'
import { db } from '@/lib/firebase'
import { buscarClientes } from '@/lib/services/clientes'
import { formatarMoeda } from '@/lib/utils'
import type { Cliente } from '@/types'

// Saldos extraídos da planilha "CLIENTES 25 e 26.xlsx"
const SALDOS_PLANILHA: Array<{ nomePlanilha: string; saldo: number }> = [
  { nomePlanilha: 'Tatiane',              saldo: 8090.00  },
  { nomePlanilha: 'Isabela',              saldo: 5287.00  },
  { nomePlanilha: 'Livia',               saldo: 1479.00  },
  { nomePlanilha: 'Silvia Rippi',         saldo: 1000.00  },
  { nomePlanilha: 'Cristina Esp',         saldo: 835.00   },
  { nomePlanilha: 'Julia',               saldo: 746.00   },
  { nomePlanilha: 'Kesley rodolfo',       saldo: 410.00   },
  { nomePlanilha: 'Aleteia',             saldo: 384.00   },
  { nomePlanilha: 'Jessica',             saldo: 350.00   },
  { nomePlanilha: 'Jucemar',             saldo: 314.00   },
  { nomePlanilha: 'Erika costa',          saldo: 282.50   },
  { nomePlanilha: 'Andreia bolt',         saldo: 280.00   },
  { nomePlanilha: 'Marisa Celia',         saldo: 260.00   },
  { nomePlanilha: 'greice',              saldo: 260.00   },
  { nomePlanilha: 'angela',              saldo: 230.00   },
  { nomePlanilha: 'roberta sabeh',        saldo: 216.00   },
  { nomePlanilha: 'Joice',               saldo: 144.00   },
  { nomePlanilha: 'Elaine Marcos',        saldo: 100.00   },
  { nomePlanilha: 'REGINA CELIA',         saldo: 80.00    },
  { nomePlanilha: 'Jennifer',            saldo: 60.00    },
  { nomePlanilha: 'rita faria',           saldo: 60.00    },
  { nomePlanilha: 'Adriana fernandes',    saldo: 50.00    },
  { nomePlanilha: 'Ari',                 saldo: 20.00    },
]

function normalizar(s: string) {
  return s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim()
}

function melhorMatch(nomePlanilha: string, clientes: Cliente[]): Cliente | null {
  const alvo = normalizar(nomePlanilha)
  // Tenta match exato primeiro
  let match = clientes.find(c => normalizar(c.nome) === alvo)
  if (match) return match
  // Tenta match por qualquer palavra-chave (todas as palavras do nome da planilha presentes no nome do cliente)
  const palavras = alvo.split(/\s+/).filter(p => p.length > 2)
  match = clientes.find(c => {
    const n = normalizar(c.nome)
    return palavras.every(p => n.includes(p))
  })
  if (match) return match
  // Tenta ao menos a primeira palavra (para nomes simples como "Ari", "Joice")
  const primeira = alvo.split(/\s+/)[0]
  if (primeira.length > 2) {
    match = clientes.find(c => normalizar(c.nome).startsWith(primeira))
  }
  return match ?? null
}

type Linha = {
  nomePlanilha: string
  saldo: number
  cliente: Cliente | null
  status: 'pendente' | 'ok' | 'erro' | 'nao_encontrado'
}

export default function AtualizarSaldosPage() {
  const [linhas, setLinhas] = useState<Linha[]>([])
  const [carregando, setCarregando] = useState(true)
  const [aplicando, setAplicando] = useState(false)
  const [concluido, setConcluido] = useState(false)

  useEffect(() => {
    buscarClientes()
      .then(clientes => {
        const mapeadas: Linha[] = SALDOS_PLANILHA.map(({ nomePlanilha, saldo }) => ({
          nomePlanilha,
          saldo,
          cliente: melhorMatch(nomePlanilha, clientes),
          status: 'pendente',
        }))
        setLinhas(mapeadas)
      })
      .catch(() => toast.error('Erro ao carregar clientes'))
      .finally(() => setCarregando(false))
  }, [])

  function ajustarCliente(idx: number, clienteId: string, todosClientes: Cliente[]) {
    const cliente = todosClientes.find(c => c.id === clienteId) ?? null
    setLinhas(prev => prev.map((l, i) => i === idx ? { ...l, cliente } : l))
  }

  async function aplicarTodos() {
    const comCliente = linhas.filter(l => l.cliente !== null)
    if (comCliente.length === 0) {
      toast.error('Nenhum cliente encontrado para atualizar')
      return
    }

    setAplicando(true)
    let ok = 0
    let erro = 0

    for (let i = 0; i < linhas.length; i++) {
      const l = linhas[i]
      if (!l.cliente) {
        setLinhas(prev => prev.map((x, j) => j === i ? { ...x, status: 'nao_encontrado' } : x))
        continue
      }
      try {
        await updateDoc(doc(db, 'clientes', l.cliente.id), { saldo: l.saldo })
        setLinhas(prev => prev.map((x, j) => j === i ? { ...x, status: 'ok' } : x))
        ok++
      } catch {
        setLinhas(prev => prev.map((x, j) => j === i ? { ...x, status: 'erro' } : x))
        erro++
      }
    }

    setAplicando(false)
    setConcluido(true)
    toast.success(`${ok} saldos atualizados${erro > 0 ? `, ${erro} com erro` : ''}`)
  }

  const encontrados = linhas.filter(l => l.cliente !== null).length
  const naoEncontrados = linhas.filter(l => l.cliente === null).length

  return (
    <div className="max-w-4xl mx-auto space-y-6 py-8 px-4">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Atualizar Saldos — Planilha 25/26</h1>
        <p className="text-sm text-gray-500 mt-1">
          Aplica os saldos devedores extraídos da planilha <strong>CLIENTES 25 e 26.xlsx</strong> nos clientes cadastrados.
        </p>
      </div>

      {carregando ? (
        <div className="space-y-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="h-10 bg-gray-100 rounded animate-pulse" />
          ))}
        </div>
      ) : (
        <>
          <div className="flex items-center gap-4 text-sm">
            <span className="text-green-700 font-medium">{encontrados} clientes encontrados</span>
            {naoEncontrados > 0 && (
              <span className="text-amber-700 font-medium">{naoEncontrados} não encontrados (serão ignorados)</span>
            )}
          </div>

          <div className="overflow-x-auto rounded-xl border border-gray-200">
            <table className="w-full text-sm">
              <thead className="bg-gray-50 text-gray-500 text-xs uppercase tracking-wide">
                <tr>
                  <th className="px-4 py-3 text-left">Nome (planilha)</th>
                  <th className="px-4 py-3 text-left">Cliente no sistema</th>
                  <th className="px-4 py-3 text-right">Saldo</th>
                  <th className="px-4 py-3 text-center">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {linhas.map((l, i) => (
                  <tr key={i} className={l.status === 'ok' ? 'bg-green-50' : l.status === 'erro' ? 'bg-red-50' : ''}>
                    <td className="px-4 py-2.5 font-medium text-gray-800">{l.nomePlanilha}</td>
                    <td className="px-4 py-2.5">
                      {l.cliente ? (
                        <span className="text-gray-700">{l.cliente.nome}</span>
                      ) : (
                        <span className="text-amber-600 italic">Não encontrado</span>
                      )}
                    </td>
                    <td className="px-4 py-2.5 text-right font-semibold text-orange-700">
                      {formatarMoeda(l.saldo)}
                    </td>
                    <td className="px-4 py-2.5 text-center">
                      {l.status === 'pendente' && <span className="text-gray-400">–</span>}
                      {l.status === 'ok' && <span className="text-green-700 font-semibold">✓ Atualizado</span>}
                      {l.status === 'erro' && <span className="text-red-700 font-semibold">✗ Erro</span>}
                      {l.status === 'nao_encontrado' && <span className="text-amber-600">Ignorado</span>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {!concluido && (
            <button
              onClick={aplicarTodos}
              disabled={aplicando || encontrados === 0}
              className="px-6 py-2.5 bg-gray-900 text-white rounded-lg font-semibold text-sm hover:bg-gray-800 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
            >
              {aplicando ? 'Atualizando...' : `Aplicar ${encontrados} saldos no Firebase`}
            </button>
          )}

          {concluido && (
            <div className="rounded-xl bg-green-50 border border-green-200 px-5 py-4">
              <p className="text-green-800 font-semibold">Concluído! Saldos atualizados com sucesso.</p>
              <p className="text-green-700 text-sm mt-1">Você pode fechar esta página.</p>
            </div>
          )}
        </>
      )}
    </div>
  )
}
