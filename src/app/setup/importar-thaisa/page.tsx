'use client'

import { useState } from 'react'
import { collection, addDoc, getDocs, query, where, Timestamp } from 'firebase/firestore'
import { db } from '@/lib/firebase'
import { CheckCircle2, Loader2, Upload, AlertTriangle } from 'lucide-react'

// ── Dados extraídos das planilhas ─────────────────────────────────────────────
// Fonte: Thaisa 2023.xlsx, Thaisa - 24 atual.xlsx, Thaisa/Thaisa - 25 em uso.xlsx (2025), Thaisa - 25 em uso.xlsx raiz (2026)
// Comissão: 3% sobre total de vendas do mês
const HISTORICO: { anoMes: string; descricao: string; total: number }[] = [
  // 2023 — Thaisa 2023.xlsx (maio a dezembro)
  { anoMes: '2023-05', descricao: 'Vendas — Maio 2023',     total: 28256.00 },
  { anoMes: '2023-06', descricao: 'Vendas — Junho 2023',    total: 24014.00 },
  { anoMes: '2023-07', descricao: 'Vendas — Julho 2023',    total: 28466.00 },
  { anoMes: '2023-08', descricao: 'Vendas — Agosto 2023',   total: 24073.00 },
  { anoMes: '2023-09', descricao: 'Vendas — Setembro 2023', total: 26474.00 },
  { anoMes: '2023-10', descricao: 'Vendas — Outubro 2023',  total: 31368.00 },
  { anoMes: '2023-11', descricao: 'Vendas — Novembro 2023', total: 27195.00 },
  { anoMes: '2023-12', descricao: 'Vendas — Dezembro 2023', total: 43758.00 },
  // 2024 — Thaisa - 24 atual.xlsx (versão revisada) + Thaisa - 24 em uso.xlsx (nov/dez)
  { anoMes: '2024-01', descricao: 'Vendas — Janeiro 2024',    total: 26421.00 },
  { anoMes: '2024-02', descricao: 'Vendas — Fevereiro 2024',  total: 23494.00 },
  { anoMes: '2024-03', descricao: 'Vendas — Março 2024',      total: 24482.00 },
  { anoMes: '2024-04', descricao: 'Vendas — Abril 2024',      total: 28514.50 },
  { anoMes: '2024-05', descricao: 'Vendas — Maio 2024',       total: 31051.00 },
  { anoMes: '2024-06', descricao: 'Vendas — Junho 2024',      total: 37994.00 },
  { anoMes: '2024-07', descricao: 'Vendas — Julho 2024',      total: 29473.00 },
  { anoMes: '2024-08', descricao: 'Vendas — Agosto 2024',     total: 36086.00 },
  { anoMes: '2024-09', descricao: 'Vendas — Setembro 2024',   total: 31546.00 },
  { anoMes: '2024-10', descricao: 'Vendas — Outubro 2024',    total: 42706.00 },
  { anoMes: '2024-11', descricao: 'Vendas — Novembro 2024',   total: 36009.00 },
  { anoMes: '2024-12', descricao: 'Vendas — Dezembro 2024',   total: 38528.00 },
  // 2025 — Thaisa - 25 em uso.xlsx (janeiro a dezembro)
  { anoMes: '2025-01', descricao: 'Vendas — Janeiro 2025',    total: 21490.90 },
  { anoMes: '2025-02', descricao: 'Vendas — Fevereiro 2025',  total: 23968.00 },
  { anoMes: '2025-03', descricao: 'Vendas — Março 2025',      total: 34187.00 },
  { anoMes: '2025-04', descricao: 'Vendas — Abril 2025',      total: 24588.50 },
  { anoMes: '2025-05', descricao: 'Vendas — Maio 2025',       total: 36678.00 },
  { anoMes: '2025-06', descricao: 'Vendas — Junho 2025',      total: 22564.00 },
  { anoMes: '2025-07', descricao: 'Vendas — Julho 2025',      total: 27477.00 },
  { anoMes: '2025-08', descricao: 'Vendas — Agosto 2025',     total: 39489.00 },
  { anoMes: '2025-09', descricao: 'Vendas — Setembro 2025',   total: 23103.00 },
  { anoMes: '2025-10', descricao: 'Vendas — Outubro 2025',    total: 33935.00 },
  { anoMes: '2025-11', descricao: 'Vendas — Novembro 2025',   total: 40338.00 },
  { anoMes: '2025-12', descricao: 'Vendas — Dezembro 2025',   total: 42217.00 },
  // 2026 — Thaisa - 25 em uso.xlsx (arquivo raiz, em uso atual)
  { anoMes: '2026-01', descricao: 'Vendas — Janeiro 2026',    total: 27257.00 },
  { anoMes: '2026-02', descricao: 'Vendas — Fevereiro 2026',  total: 23050.00 },
  { anoMes: '2026-03', descricao: 'Vendas — Março 2026',      total: 35157.50 },
]

const TAXA_COMISSAO = 0.03

function formatarMoeda(v: number) {
  return v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
}

type StatusLinha = 'aguardando' | 'importando' | 'ok' | 'ja_existe' | 'erro'

export default function ImportarThaisaPage() {
  const [rodando, setRodando] = useState(false)
  const [concluido, setConcluido] = useState(false)
  const [statusLinha, setStatusLinha] = useState<Record<string, StatusLinha>>({})
  const [resumo, setResumo] = useState({ importados: 0, jaExistiam: 0, erros: 0 })
  const [vendedoraCriada, setVendedoraCriada] = useState<'aguardando' | 'ok' | 'ja_existe' | 'erro'>('aguardando')

  async function handleImportar() {
    setRodando(true)

    // ── 1. Criar vendedora Thaisa (se não existir) ────────────────────────────
    try {
      const q = query(collection(db, 'vendedoras'), where('nome', '==', 'Thaisa'))
      const snap = await getDocs(q)
      if (snap.empty) {
        const agora = Timestamp.now()
        await addDoc(collection(db, 'vendedoras'), {
          nome: 'Thaisa',
          ativo: true,
          taxaComissao: TAXA_COMISSAO,
          criadaEm: agora,
          atualizadoEm: agora,
        })
        setVendedoraCriada('ok')
      } else {
        setVendedoraCriada('ja_existe')
      }
    } catch {
      setVendedoraCriada('erro')
    }

    // ── 2. Importar comissões mensais ─────────────────────────────────────────
    let importados = 0
    let jaExistiam = 0
    let erros = 0

    const statusInicial: Record<string, StatusLinha> = {}
    HISTORICO.forEach(h => { statusInicial[h.anoMes] = 'aguardando' })
    setStatusLinha(statusInicial)

    for (const entrada of HISTORICO) {
      setStatusLinha(prev => ({ ...prev, [entrada.anoMes]: 'importando' }))
      try {
        // Verifica se já existe entrada para esse mês/vendedor
        const q = query(
          collection(db, 'comissoes_manuais'),
          where('vendedor', '==', 'Thaisa'),
          where('anoMes', '==', entrada.anoMes)
        )
        const snap = await getDocs(q)

        if (!snap.empty) {
          setStatusLinha(prev => ({ ...prev, [entrada.anoMes]: 'ja_existe' }))
          jaExistiam++
        } else {
          await addDoc(collection(db, 'comissoes_manuais'), {
            vendedor: 'Thaisa',
            valor: entrada.total,
            taxaComissao: TAXA_COMISSAO,
            descricao: entrada.descricao,
            anoMes: entrada.anoMes,
            criadoEm: Timestamp.now(),
          })
          setStatusLinha(prev => ({ ...prev, [entrada.anoMes]: 'ok' }))
          importados++
        }
      } catch {
        setStatusLinha(prev => ({ ...prev, [entrada.anoMes]: 'erro' }))
        erros++
      }
    }

    setResumo({ importados, jaExistiam, erros })
    setRodando(false)
    setConcluido(true)
  }

  const totalGeral = HISTORICO.reduce((s, h) => s + h.total, 0)
  const comissaoTotal = totalGeral * TAXA_COMISSAO

  return (
    <div className="min-h-screen bg-gray-50 flex items-center justify-center px-4 py-12">
      <div className="w-full max-w-2xl bg-white rounded-2xl shadow-lg overflow-hidden">

        {/* Header */}
        <div className="px-6 py-5 border-b">
          <div className="flex items-center gap-3">
            <Upload className="w-5 h-5 text-gray-500" />
            <div>
              <h1 className="text-lg font-bold text-gray-900">Importar histórico — Thaisa</h1>
              <p className="text-sm text-gray-500 mt-0.5">
                {HISTORICO.length} meses · Maio/2023 a Março/2026 · Taxa de comissão: 3%
              </p>
            </div>
          </div>
        </div>

        <div className="px-6 py-5 space-y-5">

          {/* Resumo do que será importado */}
          {!rodando && !concluido && (
            <div className="grid grid-cols-3 gap-3 text-center">
              <div className="rounded-xl border bg-gray-50 py-3 px-2">
                <p className="text-xs text-gray-500">Meses</p>
                <p className="text-2xl font-bold text-gray-900">{HISTORICO.length}</p>
              </div>
              <div className="rounded-xl border bg-gray-50 py-3 px-2">
                <p className="text-xs text-gray-500">Total vendas</p>
                <p className="text-lg font-bold text-gray-900">{formatarMoeda(totalGeral)}</p>
              </div>
              <div className="rounded-xl border bg-gray-50 py-3 px-2">
                <p className="text-xs text-gray-500">Total comissão</p>
                <p className="text-lg font-bold text-gray-900">{formatarMoeda(comissaoTotal)}</p>
              </div>
            </div>
          )}

          {/* Aviso */}
          {!concluido && (
            <div className="flex items-start gap-2 rounded-xl bg-amber-50 border border-amber-200 px-4 py-3 text-sm text-amber-800">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-500" />
              <p>A importação não duplica: se um mês já existir, será pulado.</p>
            </div>
          )}

          {/* Tabela de progresso */}
          {(rodando || concluido) && (
            <div className="rounded-xl border overflow-hidden text-sm max-h-96 overflow-y-auto">
              {/* Vendedora */}
              <div className="flex items-center justify-between px-4 py-2.5 bg-gray-50 border-b gap-3">
                <span className="font-medium text-gray-700">Vendedora: Thaisa</span>
                {vendedoraCriada === 'aguardando' && <Loader2 className="w-4 h-4 animate-spin text-gray-300" />}
                {vendedoraCriada === 'ok'        && <span className="text-xs text-green-700 flex items-center gap-1"><CheckCircle2 className="w-3.5 h-3.5" />Criada</span>}
                {vendedoraCriada === 'ja_existe' && <span className="text-xs text-gray-400">Já existia</span>}
                {vendedoraCriada === 'erro'      && <span className="text-xs text-red-600">Erro</span>}
              </div>
              {/* Linhas de meses */}
              {HISTORICO.map(h => {
                const s = statusLinha[h.anoMes]
                const comissao = h.total * TAXA_COMISSAO
                return (
                  <div key={h.anoMes} className="flex items-center gap-3 px-4 py-2 border-b last:border-0">
                    <span className="text-gray-600 w-36 shrink-0">{h.descricao.replace('Vendas — ', '')}</span>
                    <span className="text-gray-400 text-xs flex-1">{formatarMoeda(h.total)} → comissão {formatarMoeda(comissao)}</span>
                    <span className="shrink-0">
                      {!s || s === 'aguardando' ? <span className="text-xs text-gray-300">—</span> : null}
                      {s === 'importando'  ? <Loader2 className="w-3.5 h-3.5 animate-spin text-gray-400" /> : null}
                      {s === 'ok'         ? <span className="text-xs text-green-700 flex items-center gap-1"><CheckCircle2 className="w-3 h-3" />Importado</span> : null}
                      {s === 'ja_existe'  ? <span className="text-xs text-gray-400">Já existia</span> : null}
                      {s === 'erro'       ? <span className="text-xs text-red-600">Erro</span> : null}
                    </span>
                  </div>
                )
              })}
            </div>
          )}

          {/* Resultado final */}
          {concluido && (
            <div className="rounded-xl bg-green-50 border border-green-200 px-4 py-4 space-y-1">
              <div className="flex items-center gap-2 text-green-800 font-semibold">
                <CheckCircle2 className="w-5 h-5 text-green-600" />
                Importação concluída!
              </div>
              <p className="text-sm text-green-700">
                {resumo.importados} meses importados
                {resumo.jaExistiam > 0 ? ` · ${resumo.jaExistiam} já existiam (pulados)` : ''}
                {resumo.erros > 0 ? ` · ${resumo.erros} com erro` : ''}
              </p>
            </div>
          )}

          {/* Botões */}
          {!concluido && (
            <button
              onClick={handleImportar}
              disabled={rodando}
              className="w-full flex items-center justify-center gap-2 rounded-xl bg-gray-900 py-3 text-sm font-semibold text-white hover:bg-gray-700 disabled:opacity-50 transition"
            >
              {rodando
                ? <><Loader2 className="w-4 h-4 animate-spin" />Importando...</>
                : <><Upload className="w-4 h-4" />Importar {HISTORICO.length} meses de histórico</>
              }
            </button>
          )}

          {concluido && (
            <div className="flex gap-3">
              <a
                href="/comissoes"
                className="flex-1 text-center rounded-xl bg-gray-900 py-3 text-sm font-semibold text-white hover:bg-gray-700 transition"
              >
                Ver Comissões →
              </a>
              <a
                href="/"
                className="flex-1 text-center rounded-xl border py-3 text-sm font-semibold text-gray-700 hover:bg-gray-50 transition"
              >
                Ir para o Painel
              </a>
            </div>
          )}

        </div>
      </div>
    </div>
  )
}
