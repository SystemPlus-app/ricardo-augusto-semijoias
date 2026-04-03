'use client'

import { useState } from 'react'
import { doc, setDoc, getDocs, collection, query, where, Timestamp } from 'firebase/firestore'
import { db } from '@/lib/firebase'
import { CheckCircle2, Loader2, Upload, AlertTriangle } from 'lucide-react'

// Faturamento mensal histórico extraído das planilhas de controle
// Fonte: Grafico sheet de cada arquivo de controle (2019–2025) + 2026 controle.xlsx
const HISTORICO: { ano: number; mes: number; descricao: string; total: number }[] = [
  // 2019
  { ano: 2019, mes: 1,  descricao: 'Jan/2019', total: 31489.46 },
  { ano: 2019, mes: 2,  descricao: 'Fev/2019', total: 29956.92 },
  { ano: 2019, mes: 3,  descricao: 'Mar/2019', total: 28736.55 },
  { ano: 2019, mes: 4,  descricao: 'Abr/2019', total: 29435.75 },
  { ano: 2019, mes: 5,  descricao: 'Mai/2019', total: 38130.07 },
  { ano: 2019, mes: 6,  descricao: 'Jun/2019', total: 22559.26 },
  { ano: 2019, mes: 7,  descricao: 'Jul/2019', total: 23171.53 },
  { ano: 2019, mes: 8,  descricao: 'Ago/2019', total: 23287.81 },
  { ano: 2019, mes: 9,  descricao: 'Set/2019', total: 31201.30 },
  { ano: 2019, mes: 10, descricao: 'Out/2019', total: 34224.51 },
  { ano: 2019, mes: 11, descricao: 'Nov/2019', total: 35479.20 },
  { ano: 2019, mes: 12, descricao: 'Dez/2019', total: 62533.02 },
  // 2020
  { ano: 2020, mes: 1,  descricao: 'Jan/2020', total: 34357.89 },
  { ano: 2020, mes: 2,  descricao: 'Fev/2020', total: 30627.97 },
  { ano: 2020, mes: 3,  descricao: 'Mar/2020', total: 17817.47 },
  { ano: 2020, mes: 4,  descricao: 'Abr/2020', total: 4095.71  },
  { ano: 2020, mes: 5,  descricao: 'Mai/2020', total: 5902.10  },
  { ano: 2020, mes: 6,  descricao: 'Jun/2020', total: 15164.63 },
  { ano: 2020, mes: 7,  descricao: 'Jul/2020', total: 21202.83 },
  { ano: 2020, mes: 8,  descricao: 'Ago/2020', total: 28850.48 },
  { ano: 2020, mes: 9,  descricao: 'Set/2020', total: 27921.62 },
  { ano: 2020, mes: 10, descricao: 'Out/2020', total: 34885.12 },
  { ano: 2020, mes: 11, descricao: 'Nov/2020', total: 35752.72 },
  { ano: 2020, mes: 12, descricao: 'Dez/2020', total: 61793.03 },
  // 2021
  { ano: 2021, mes: 1,  descricao: 'Jan/2021', total: 33444.38 },
  { ano: 2021, mes: 2,  descricao: 'Fev/2021', total: 31578.00 },
  { ano: 2021, mes: 3,  descricao: 'Mar/2021', total: 7729.00  },
  { ano: 2021, mes: 4,  descricao: 'Abr/2021', total: 22194.09 },
  { ano: 2021, mes: 5,  descricao: 'Mai/2021', total: 36128.03 },
  { ano: 2021, mes: 6,  descricao: 'Jun/2021', total: 29159.05 },
  { ano: 2021, mes: 7,  descricao: 'Jul/2021', total: 31507.57 },
  { ano: 2021, mes: 8,  descricao: 'Ago/2021', total: 33366.00 },
  { ano: 2021, mes: 9,  descricao: 'Set/2021', total: 35341.24 },
  { ano: 2021, mes: 10, descricao: 'Out/2021', total: 34875.43 },
  { ano: 2021, mes: 11, descricao: 'Nov/2021', total: 36883.02 },
  { ano: 2021, mes: 12, descricao: 'Dez/2021', total: 67544.00 },
  // 2022
  { ano: 2022, mes: 1,  descricao: 'Jan/2022', total: 21844.04 },
  { ano: 2022, mes: 2,  descricao: 'Fev/2022', total: 32505.53 },
  { ano: 2022, mes: 3,  descricao: 'Mar/2022', total: 41935.00 },
  { ano: 2022, mes: 4,  descricao: 'Abr/2022', total: 41369.56 },
  { ano: 2022, mes: 5,  descricao: 'Mai/2022', total: 48109.97 },
  { ano: 2022, mes: 6,  descricao: 'Jun/2022', total: 42380.15 },
  { ano: 2022, mes: 7,  descricao: 'Jul/2022', total: 45695.76 },
  { ano: 2022, mes: 8,  descricao: 'Ago/2022', total: 50832.52 },
  { ano: 2022, mes: 9,  descricao: 'Set/2022', total: 37845.52 },
  { ano: 2022, mes: 10, descricao: 'Out/2022', total: 37834.96 },
  { ano: 2022, mes: 11, descricao: 'Nov/2022', total: 44072.27 },
  { ano: 2022, mes: 12, descricao: 'Dez/2022', total: 65178.63 },
  // 2023
  { ano: 2023, mes: 1,  descricao: 'Jan/2023', total: 36520.07 },
  { ano: 2023, mes: 2,  descricao: 'Fev/2023', total: 30117.29 },
  { ano: 2023, mes: 3,  descricao: 'Mar/2023', total: 44018.28 },
  { ano: 2023, mes: 4,  descricao: 'Abr/2023', total: 32100.00 },
  { ano: 2023, mes: 5,  descricao: 'Mai/2023', total: 51936.84 },
  { ano: 2023, mes: 6,  descricao: 'Jun/2023', total: 40238.37 },
  { ano: 2023, mes: 7,  descricao: 'Jul/2023', total: 52411.29 },
  { ano: 2023, mes: 8,  descricao: 'Ago/2023', total: 48900.00 },
  { ano: 2023, mes: 9,  descricao: 'Set/2023', total: 42271.05 },
  { ano: 2023, mes: 10, descricao: 'Out/2023', total: 46069.54 },
  { ano: 2023, mes: 11, descricao: 'Nov/2023', total: 50882.90 },
  { ano: 2023, mes: 12, descricao: 'Dez/2023', total: 82333.40 },
  // 2024
  { ano: 2024, mes: 1,  descricao: 'Jan/2024', total: 45896.34 },
  { ano: 2024, mes: 2,  descricao: 'Fev/2024', total: 42670.87 },
  { ano: 2024, mes: 3,  descricao: 'Mar/2024', total: 45629.25 },
  { ano: 2024, mes: 4,  descricao: 'Abr/2024', total: 56404.43 },
  { ano: 2024, mes: 5,  descricao: 'Mai/2024', total: 60608.47 },
  { ano: 2024, mes: 6,  descricao: 'Jun/2024', total: 54797.73 },
  { ano: 2024, mes: 7,  descricao: 'Jul/2024', total: 49289.00 },
  { ano: 2024, mes: 8,  descricao: 'Ago/2024', total: 49647.81 },
  { ano: 2024, mes: 9,  descricao: 'Set/2024', total: 39779.00 },
  { ano: 2024, mes: 10, descricao: 'Out/2024', total: 46547.78 },
  { ano: 2024, mes: 11, descricao: 'Nov/2024', total: 69849.51 },
  { ano: 2024, mes: 12, descricao: 'Dez/2024', total: 82551.51 },
  // 2025
  { ano: 2025, mes: 1,  descricao: 'Jan/2025', total: 41832.18 },
  { ano: 2025, mes: 2,  descricao: 'Fev/2025', total: 40812.95 },
  { ano: 2025, mes: 3,  descricao: 'Mar/2025', total: 57811.72 },
  { ano: 2025, mes: 4,  descricao: 'Abr/2025', total: 42572.36 },
  { ano: 2025, mes: 5,  descricao: 'Mai/2025', total: 67068.17 },
  { ano: 2025, mes: 6,  descricao: 'Jun/2025', total: 51297.42 },
  { ano: 2025, mes: 7,  descricao: 'Jul/2025', total: 50140.00 },
  { ano: 2025, mes: 8,  descricao: 'Ago/2025', total: 36974.00 },
  { ano: 2025, mes: 9,  descricao: 'Set/2025', total: 46084.00 },
  { ano: 2025, mes: 10, descricao: 'Out/2025', total: 48422.67 },
  { ano: 2025, mes: 11, descricao: 'Nov/2025', total: 70803.14 },
  { ano: 2025, mes: 12, descricao: 'Dez/2025', total: 90761.61 },
  // 2026 (apenas meses completos)
  { ano: 2026, mes: 1,  descricao: 'Jan/2026', total: 40989.52 },
  { ano: 2026, mes: 2,  descricao: 'Fev/2026', total: 38171.33 },
  { ano: 2026, mes: 3,  descricao: 'Mar/2026', total: 59515.88 },
]

function formatarMoeda(v: number) {
  return v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
}

type StatusLinha = 'aguardando' | 'importando' | 'ok' | 'erro'

export default function ImportarHistoricoPage() {
  const [rodando, setRodando] = useState(false)
  const [concluido, setConcluido] = useState(false)
  const [statusLinha, setStatusLinha] = useState<Record<string, StatusLinha>>({})
  const [resumo, setResumo] = useState({ importados: 0, erros: 0 })

  async function handleImportar() {
    setRodando(true)

    const statusInicial: Record<string, StatusLinha> = {}
    HISTORICO.forEach(h => { statusInicial[`${h.ano}_${h.mes}`] = 'aguardando' })
    setStatusLinha(statusInicial)

    let importados = 0
    let erros = 0

    for (const entrada of HISTORICO) {
      const chave = `${entrada.ano}_${String(entrada.mes).padStart(2, '0')}`
      const key = `${entrada.ano}_${entrada.mes}`
      setStatusLinha(prev => ({ ...prev, [key]: 'importando' }))
      try {
        await setDoc(doc(db, 'faturamento_historico', chave), {
          ano: entrada.ano,
          mes: entrada.mes,
          total: entrada.total,
          importadoEm: Timestamp.now(),
        })
        setStatusLinha(prev => ({ ...prev, [key]: 'ok' }))
        importados++
      } catch {
        setStatusLinha(prev => ({ ...prev, [key]: 'erro' }))
        erros++
      }
    }

    setResumo({ importados, erros })
    setRodando(false)
    setConcluido(true)
  }

  const totalGeral = HISTORICO.reduce((s, h) => s + h.total, 0)
  const anos = [...new Set(HISTORICO.map(h => h.ano))].sort()

  return (
    <div className="min-h-screen bg-gray-50 flex items-center justify-center px-4 py-12">
      <div className="w-full max-w-2xl bg-white rounded-2xl shadow-lg overflow-hidden">

        {/* Header */}
        <div className="px-6 py-5 border-b">
          <div className="flex items-center gap-3">
            <Upload className="w-5 h-5 text-gray-500" />
            <div>
              <h1 className="text-lg font-bold text-gray-900">Importar faturamento histórico</h1>
              <p className="text-sm text-gray-500 mt-0.5">
                {HISTORICO.length} meses · {anos[0]}–{anos[anos.length - 1]} · Planilhas de controle
              </p>
            </div>
          </div>
        </div>

        <div className="px-6 py-5 space-y-5">

          {/* Resumo */}
          {!rodando && !concluido && (
            <div className="grid grid-cols-3 gap-3 text-center">
              <div className="rounded-xl border bg-gray-50 py-3 px-2">
                <p className="text-xs text-gray-500">Meses</p>
                <p className="text-2xl font-bold text-gray-900">{HISTORICO.length}</p>
              </div>
              <div className="rounded-xl border bg-gray-50 py-3 px-2">
                <p className="text-xs text-gray-500">Anos</p>
                <p className="text-2xl font-bold text-gray-900">{anos.length}</p>
              </div>
              <div className="rounded-xl border bg-gray-50 py-3 px-2">
                <p className="text-xs text-gray-500">Faturamento total</p>
                <p className="text-sm font-bold text-gray-900">{formatarMoeda(totalGeral)}</p>
              </div>
            </div>
          )}

          {/* Aviso */}
          {!concluido && (
            <div className="flex items-start gap-2 rounded-xl bg-amber-50 border border-amber-200 px-4 py-3 text-sm text-amber-800">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-500" />
              <p>Se um mês já existir no sistema, ele será sobrescrito com o valor correto.</p>
            </div>
          )}

          {/* Tabela de progresso */}
          {(rodando || concluido) && (
            <div className="rounded-xl border overflow-hidden text-sm max-h-96 overflow-y-auto">
              {HISTORICO.map(h => {
                const key = `${h.ano}_${h.mes}`
                const s = statusLinha[key]
                return (
                  <div key={key} className="flex items-center gap-3 px-4 py-2 border-b last:border-0">
                    <span className="text-gray-600 w-24 shrink-0">{h.descricao}</span>
                    <span className="text-gray-400 text-xs flex-1">{formatarMoeda(h.total)}</span>
                    <span className="shrink-0">
                      {!s || s === 'aguardando' ? <span className="text-xs text-gray-300">—</span> : null}
                      {s === 'importando' ? <Loader2 className="w-3.5 h-3.5 animate-spin text-gray-400" /> : null}
                      {s === 'ok' ? <span className="text-xs text-green-700 flex items-center gap-1"><CheckCircle2 className="w-3 h-3" />OK</span> : null}
                      {s === 'erro' ? <span className="text-xs text-red-600">Erro</span> : null}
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
                : <><Upload className="w-4 h-4" />Importar {HISTORICO.length} meses de faturamento</>
              }
            </button>
          )}

          {concluido && (
            <div className="flex gap-3">
              <a
                href="/relatorios"
                className="flex-1 text-center rounded-xl bg-gray-900 py-3 text-sm font-semibold text-white hover:bg-gray-700 transition"
              >
                Ver Relatórios →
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
