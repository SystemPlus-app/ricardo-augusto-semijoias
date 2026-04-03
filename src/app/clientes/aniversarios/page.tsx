'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { Gift, Users, UserPlus, MessageCircle } from 'lucide-react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { buscarClientes } from '@/lib/services/clientes'
import { formatarTelefone } from '@/lib/utils'
import type { Cliente } from '@/types'

const hoje = new Date()
const diaHoje = String(hoje.getDate()).padStart(2, '0')
const mesHoje = String(hoje.getMonth() + 1).padStart(2, '0')
const diaHojeStr = `${diaHoje}/${mesHoje}`
const mesHojeStr = `/${mesHoje}`

const NOMES_MESES = [
  'Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho',
  'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro',
]
const nomeMesAtual = NOMES_MESES[hoje.getMonth()]

function linkWhatsApp(cliente: Cliente): string {
  const texto = encodeURIComponent(
    `Feliz aniversário, ${cliente.nome}! 🎉 A equipe Ricardo Augusto Semijoias deseja a você um dia muito especial! ✨`
  )
  const numero = cliente.telefone.replace(/\D/g, '')
  return `https://wa.me/55${numero}?text=${texto}`
}

export default function AniversariosPage() {
  const [clientes, setClientes] = useState<Cliente[]>([])
  const [carregando, setCarregando] = useState(true)

  useEffect(() => {
    buscarClientes().then((lista) => {
      setClientes(lista)
      setCarregando(false)
    })
  }, [])

  const comAniversario = clientes.filter((c) => c.aniversario)

  const aniversariantesHoje = comAniversario.filter(
    (c) => c.aniversario === diaHojeStr
  )

  const aniversariantesMes = comAniversario.filter(
    (c) =>
      c.aniversario?.endsWith(mesHojeStr) && c.aniversario !== diaHojeStr
  )

  const nenhumNoMes = aniversariantesHoje.length === 0 && aniversariantesMes.length === 0

  return (
    <div className="space-y-6">
      {/* Cabeçalho */}
      <div className="flex items-start justify-between flex-wrap gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Aniversariantes</h1>
          <p className="text-sm text-gray-500 mt-1">
            Clientes que fazem aniversário em {nomeMesAtual}
          </p>
        </div>
        <div className="flex gap-2 no-print">
          <Link href="/clientes">
            <Button variant="outline" className="gap-2">
              <Users className="w-4 h-4" />
              Ver todos os clientes
            </Button>
          </Link>
          <Link href="/clientes/novo">
            <Button variant="outline" className="gap-2">
              <UserPlus className="w-4 h-4" />
              Cadastrar clientes
            </Button>
          </Link>
        </div>
      </div>

      {/* Skeleton */}
      {carregando && (
        <Card>
          <CardContent className="pt-6">
            <div className="space-y-3">
              {Array.from({ length: 5 }).map((_, i) => (
                <div key={i} className="h-14 bg-gray-100 rounded animate-pulse" />
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Estado vazio */}
      {!carregando && nenhumNoMes && (
        <Card>
          <CardContent className="py-16 text-center text-gray-400">
            <Gift className="w-14 h-14 mx-auto mb-4 opacity-25" />
            <p className="text-base font-medium text-gray-500">
              Nenhum aniversariante em {nomeMesAtual}
            </p>
            <p className="text-sm mt-1 mb-5">
              Cadastre a data de aniversário dos seus clientes para aparecerem aqui.
            </p>
            <div className="flex gap-2 justify-center">
              <Link href="/clientes">
                <Button variant="outline">Ver todos os clientes</Button>
              </Link>
              <Link href="/clientes/novo">
                <Button variant="outline">Cadastrar cliente</Button>
              </Link>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Seção: Hoje */}
      {!carregando && aniversariantesHoje.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2">
              <Gift className="w-5 h-5 text-pink-500" />
              Hoje — {diaHojeStr}
              <span className="ml-2 inline-flex items-center rounded-full bg-pink-100 text-pink-700 border border-pink-200 px-2.5 py-0.5 text-xs font-medium">
                {aniversariantesHoje.length} aniversariante{aniversariantesHoje.length !== 1 ? 's' : ''}
              </span>
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {aniversariantesHoje.map((cliente) => (
                <div
                  key={cliente.id}
                  className="flex items-center justify-between gap-4 rounded-xl border border-pink-100 bg-pink-50 px-4 py-3"
                >
                  <div>
                    <p className="font-semibold text-gray-900">{cliente.nome}</p>
                    <p className="text-xs text-gray-500 mt-0.5">
                      {formatarTelefone(cliente.telefone)} · Aniversário: {cliente.aniversario}
                    </p>
                  </div>
                  <a
                    href={linkWhatsApp(cliente)}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    <Button size="sm" className="gap-2 bg-green-600 hover:bg-green-700 text-white">
                      <MessageCircle className="w-4 h-4" />
                      WhatsApp
                    </Button>
                  </a>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Seção: Este Mês */}
      {!carregando && aniversariantesMes.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2">
              Este Mês — {nomeMesAtual}
              <span className="ml-2 inline-flex items-center rounded-full bg-blue-100 text-blue-700 border border-blue-200 px-2.5 py-0.5 text-xs font-medium">
                {aniversariantesMes.length} aniversariante{aniversariantesMes.length !== 1 ? 's' : ''}
              </span>
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {aniversariantesMes.map((cliente) => (
                <div
                  key={cliente.id}
                  className="flex items-center justify-between gap-4 rounded-xl border border-gray-100 bg-gray-50 px-4 py-3"
                >
                  <div>
                    <p className="font-semibold text-gray-900">{cliente.nome}</p>
                    <p className="text-xs text-gray-500 mt-0.5">
                      {formatarTelefone(cliente.telefone)} · Aniversário: {cliente.aniversario}
                    </p>
                  </div>
                  <a
                    href={linkWhatsApp(cliente)}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    <Button size="sm" variant="outline" className="gap-2 border-green-300 text-green-700 hover:bg-green-50">
                      <MessageCircle className="w-4 h-4" />
                      WhatsApp
                    </Button>
                  </a>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  )
}
