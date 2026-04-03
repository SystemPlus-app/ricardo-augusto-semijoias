'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { ArrowLeft, Wallet, TrendingUp, TrendingDown, Minus, AlertCircle } from 'lucide-react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { buttonVariants } from '@/components/ui/button'
import { Separator } from '@/components/ui/separator'
import { buscarHistoricoCaixas } from '@/lib/services/caixa'
import { formatarMoeda } from '@/lib/utils'
import type { CaixaDiario } from '@/types'

function formatarDataBR(dataStr: string): string {
  // dataStr = YYYY-MM-DD
  const [ano, mes, dia] = dataStr.split('-')
  return `${dia}/${mes}/${ano}`
}

function formatarDiaSemana(dataStr: string): string {
  const [ano, mes, dia] = dataStr.split('-').map(Number)
  const d = new Date(ano, mes - 1, dia)
  return d.toLocaleDateString('pt-BR', { weekday: 'long' })
}

function SkeletonLinha() {
  return (
    <div className="h-20 bg-gray-100 rounded-xl animate-pulse" />
  )
}

export default function HistoricoCaixaPage() {
  const [caixas, setCaixas] = useState<CaixaDiario[]>([])
  const [carregando, setCarregando] = useState(true)
  const [erro, setErro] = useState(false)

  useEffect(() => {
    buscarHistoricoCaixas(60)
      .then(setCaixas)
      .catch(() => setErro(true))
      .finally(() => setCarregando(false))
  }, [])

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      {/* Cabeçalho */}
      <div className="flex items-center gap-3">
        <Link href="/caixa" className={buttonVariants({ variant: 'outline', size: 'icon' })}>
          <ArrowLeft className="w-4 h-4" />
        </Link>
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Histórico de Caixas</h1>
          <p className="text-sm text-gray-500">Últimos 60 dias</p>
        </div>
      </div>

      {/* Conteúdo */}
      {carregando ? (
        <Card className="shadow-sm">
          <CardContent className="space-y-3 pt-6">
            {Array.from({ length: 5 }).map((_, i) => (
              <SkeletonLinha key={i} />
            ))}
          </CardContent>
        </Card>
      ) : erro ? (
        <Card className="shadow-sm">
          <CardContent className="py-16 text-center">
            <AlertCircle className="w-10 h-10 mx-auto mb-3 text-gray-300" />
            <p className="text-gray-500 font-medium">Erro ao carregar histórico</p>
            <p className="text-sm text-gray-400 mt-1">Tente recarregar a página.</p>
          </CardContent>
        </Card>
      ) : caixas.length === 0 ? (
        <Card className="shadow-sm">
          <CardContent className="py-16 text-center">
            <Wallet className="w-10 h-10 mx-auto mb-3 text-gray-300" />
            <p className="text-gray-500 font-medium">Nenhum caixa registrado</p>
            <p className="text-sm text-gray-400 mt-1">Os caixas aparecerão aqui após serem abertos.</p>
          </CardContent>
        </Card>
      ) : (
        <Card className="shadow-sm">
          <CardHeader className="pb-3">
            <CardTitle className="text-base">{caixas.length} registro{caixas.length !== 1 ? 's' : ''}</CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            {caixas.map((caixa, idx) => {
              const estaFechado = caixa.status === 'fechado'
              const temSaldoFinal = estaFechado && caixa.saldoFinal !== undefined
              const diferenca = temSaldoFinal
                ? (caixa.saldoFinal ?? 0) - caixa.saldoInicial
                : null

              return (
                <div key={caixa.id}>
                  {idx > 0 && <Separator />}
                  <div className="flex items-center justify-between px-6 py-4">
                    {/* Data + status */}
                    <div className="space-y-0.5">
                      <div className="flex items-center gap-2">
                        <p className="text-sm font-semibold text-gray-900">
                          {formatarDataBR(caixa.data)}
                        </p>
                        <span className="text-xs text-gray-400 capitalize">
                          {formatarDiaSemana(caixa.data)}
                        </span>
                        {estaFechado ? (
                          <span className="inline-flex items-center rounded-full bg-gray-100 text-gray-500 border border-gray-200 px-2 py-0.5 text-xs font-medium">
                            Fechado
                          </span>
                        ) : (
                          <span className="inline-flex items-center rounded-full bg-green-100 text-green-700 border border-green-200 px-2 py-0.5 text-xs font-medium">
                            Aberto
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-3 text-xs text-gray-500">
                        <span>Inicial: {formatarMoeda(caixa.saldoInicial)}</span>
                        {temSaldoFinal && (
                          <span>Final: {formatarMoeda(caixa.saldoFinal ?? 0)}</span>
                        )}
                      </div>
                    </div>

                    {/* Diferença */}
                    <div className="text-right shrink-0 ml-4">
                      {temSaldoFinal && diferenca !== null ? (
                        <div className={`flex items-center gap-1 ${
                          diferenca === 0
                            ? 'text-gray-500'
                            : diferenca > 0
                            ? 'text-blue-600'
                            : 'text-red-600'
                        }`}>
                          {diferenca === 0 ? (
                            <Minus className="w-4 h-4" />
                          ) : diferenca > 0 ? (
                            <TrendingUp className="w-4 h-4" />
                          ) : (
                            <TrendingDown className="w-4 h-4" />
                          )}
                          <span className="text-sm font-semibold">
                            {diferenca > 0 ? '+' : ''}
                            {formatarMoeda(diferenca)}
                          </span>
                        </div>
                      ) : (
                        <span className="text-xs text-gray-400">—</span>
                      )}
                      {temSaldoFinal && diferenca !== null && (
                        <p className="text-xs text-gray-400 mt-0.5">
                          {diferenca === 0 ? 'Sem diferença' : diferenca > 0 ? 'Sobra' : 'Falta'}
                        </p>
                      )}
                    </div>
                  </div>
                </div>
              )
            })}
          </CardContent>
        </Card>
      )}
    </div>
  )
}
