'use client'

import { useState } from 'react'
import { collection, addDoc, getDocs, query, where, Timestamp } from 'firebase/firestore'
import { db } from '@/lib/firebase'
import { CheckCircle2, Loader2, Users, AlertTriangle } from 'lucide-react'

// ── Dados extraídos de CLIENTES 25 e 26.xlsx ─────────────────────────────────
// 68 clientes · saldos atuais conforme planilha · telefones e aniversários onde constam
const CLIENTES: {
  nome: string
  telefone: string
  saldo: number
  aniversario: string // "DD/MM" ou ""
  observacoes?: string
}[] = [
  // ── Com saldo em aberto ────────────────────────────────────────────────────
  { nome: 'Tatiane',            telefone: '',           saldo: 8090,   aniversario: '' },
  { nome: 'Isabela',            telefone: '',           saldo: 5287,   aniversario: '' },
  { nome: 'Livia',              telefone: '98717-9498', saldo: 1479,   aniversario: '' },
  { nome: 'Silvia Rippi',       telefone: '',           saldo: 1000,   aniversario: '' },
  { nome: 'Cristina Espanhola', telefone: '',           saldo: 835,    aniversario: '' },
  { nome: 'Julia',              telefone: '',           saldo: 746,    aniversario: '' },
  { nome: 'Aleteia',            telefone: '',           saldo: 384,    aniversario: '21/11' },
  { nome: 'Sophia',             telefone: '',           saldo: 152.50, aniversario: '15/09', observacoes: 'Sub-conta vinculada à Aleteia' },
  { nome: 'Jucemar',            telefone: '',           saldo: 314,    aniversario: '' },
  { nome: 'Kesley e Rodolfo',   telefone: '',           saldo: 410,    aniversario: '' },
  { nome: 'Cida Tramontano',    telefone: '',           saldo: 290,    aniversario: '' },
  { nome: 'Erika Costa',        telefone: '',           saldo: 282.50, aniversario: '' },
  { nome: 'Andreia Bolt',       telefone: '',           saldo: 280,    aniversario: '' },
  { nome: 'Greice',             telefone: '',           saldo: 260,    aniversario: '' },
  { nome: 'Marisa Celia',       telefone: '966447254',  saldo: 260,    aniversario: '' },
  { nome: 'Angela',             telefone: '',           saldo: 230,    aniversario: '' },
  { nome: 'Roberta Sabeh',      telefone: '',           saldo: 216,    aniversario: '' },
  { nome: 'Joice',              telefone: '',           saldo: 144,    aniversario: '' },
  { nome: 'Elaine Marcos',      telefone: '',           saldo: 100,    aniversario: '' },
  { nome: 'Andreia',            telefone: '',           saldo: 80,     aniversario: '' },
  { nome: 'Claudia Dantas',     telefone: '',           saldo: 80,     aniversario: '' },
  { nome: 'Regina Celia',       telefone: '95460-0097', saldo: 80,     aniversario: '' },
  { nome: 'Jennifer',           telefone: '',           saldo: 60,     aniversario: '' },
  { nome: 'Rita Faria',         telefone: '',           saldo: 60,     aniversario: '' },
  { nome: 'Adriana Fernandes',  telefone: '972382024',  saldo: 50,     aniversario: '', observacoes: 'Caruana' },
  { nome: 'Ari',                telefone: '',           saldo: 20,     aniversario: '' },
  // ── Saldo zerado (já pagaram) ──────────────────────────────────────────────
  { nome: 'Shirley Barcelos',   telefone: '949138276',  saldo: 0,      aniversario: '' },
  { nome: 'Jessica',            telefone: '960191253',  saldo: 0,      aniversario: '' },
  { nome: 'Amanda',             telefone: '',           saldo: 0,      aniversario: '' },
  { nome: 'Marisa Caru',        telefone: '',           saldo: 0,      aniversario: '' },
  { nome: 'Ana',                telefone: '',           saldo: 0,      aniversario: '' },
  { nome: 'Catarina',           telefone: '',           saldo: 0,      aniversario: '' },
  { nome: 'Rosana Casemiro',    telefone: '',           saldo: 0,      aniversario: '' },
  { nome: 'Mariko',             telefone: '',           saldo: 0,      aniversario: '' },
  { nome: 'Adriana',            telefone: '',           saldo: 0,      aniversario: '' },
  { nome: 'Kawane',             telefone: '',           saldo: 0,      aniversario: '' },
  { nome: 'Fatima Su',          telefone: '',           saldo: 0,      aniversario: '' },
  { nome: 'Rita Maciel',        telefone: '',           saldo: 0,      aniversario: '' },
  { nome: 'Ana Carla',          telefone: '',           saldo: 0,      aniversario: '' },
  { nome: 'Carla Mara',         telefone: '',           saldo: 0,      aniversario: '' },
  { nome: 'Laila',              telefone: '',           saldo: 0,      aniversario: '' },
  { nome: 'Carina Nogura',      telefone: '',           saldo: 0,      aniversario: '' },
  { nome: 'Cintia',             telefone: '',           saldo: 0,      aniversario: '' },
  { nome: 'Thais Candido',      telefone: '',           saldo: 0,      aniversario: '27/02' },
  { nome: 'Samanta',            telefone: '',           saldo: 0,      aniversario: '' },
  { nome: 'Ana Perolas',        telefone: '',           saldo: 0,      aniversario: '' },
  { nome: 'Fatima',             telefone: '',           saldo: 0,      aniversario: '' },
  { nome: 'Daniela Alexandrino',telefone: '963548831',  saldo: 0,      aniversario: '' },
  { nome: 'Marlene Leite',      telefone: '',           saldo: 0,      aniversario: '' },
  { nome: 'Sara Caruana',       telefone: '',           saldo: 0,      aniversario: '' },
  { nome: 'Cris Cunha',         telefone: '968772244',  saldo: 0,      aniversario: '' },
  { nome: 'Camila Colado',      telefone: '',           saldo: 0,      aniversario: '' },
  { nome: 'Milene',             telefone: '959911610',  saldo: 0,      aniversario: '' },
  { nome: 'Carina Caruana',     telefone: '',           saldo: 0,      aniversario: '' },
  { nome: 'Karon',              telefone: '',           saldo: 0,      aniversario: '' },
  { nome: 'Juliana da Regina',  telefone: '981559832',  saldo: 0,      aniversario: '' },
  { nome: 'Lucia Zeus',         telefone: '',           saldo: 0,      aniversario: '' },
  { nome: 'Tania',              telefone: '',           saldo: 0,      aniversario: '21/01' },
  { nome: 'Silvana',            telefone: '',           saldo: 0,      aniversario: '' },
  { nome: 'Cida Senac',         telefone: '',           saldo: 0,      aniversario: '' },
  { nome: 'Greiciane',          telefone: '',           saldo: 0,      aniversario: '' },
  { nome: 'Miriam',             telefone: '',           saldo: 0,      aniversario: '' },
  { nome: 'Robenia Julia',      telefone: '',           saldo: 0,      aniversario: '' },
  { nome: 'Carla Marra',        telefone: '',           saldo: 0,      aniversario: '30/01' },
  { nome: 'Maria Calcante',     telefone: '997108520',  saldo: 0,      aniversario: '' },
  { nome: 'Maria Helena',       telefone: '982124478',  saldo: 0,      aniversario: '' },
  { nome: 'Elke',               telefone: '',           saldo: 0,      aniversario: '' },
  { nome: 'Ana Perola',         telefone: '',           saldo: 0,      aniversario: '' },
  { nome: 'Silene Senac',       telefone: '',           saldo: 0,      aniversario: '' },
  { nome: 'Maria Jose',         telefone: '',           saldo: 0,      aniversario: '' },
  { nome: 'Caroline Leal',      telefone: '984632967',  saldo: 0,      aniversario: '13/03' },
  { nome: 'Clara Gomes',        telefone: '932007719',  saldo: 0,      aniversario: '17/02' },
]

type StatusItem = 'aguardando' | 'importando' | 'ok' | 'ja_existe' | 'erro'

function formatarMoeda(v: number) {
  return v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
}

export default function ImportarClientesPage() {
  const [rodando, setRodando] = useState(false)
  const [concluido, setConcluido] = useState(false)
  const [statusLinha, setStatusLinha] = useState<Record<string, StatusItem>>({})
  const [resumo, setResumo] = useState({ importados: 0, jaExistiam: 0, erros: 0 })

  const totalComSaldo = CLIENTES.filter(c => c.saldo > 0).length
  const totalSemSaldo = CLIENTES.filter(c => c.saldo === 0).length
  const totalDevedores = CLIENTES.reduce((s, c) => s + c.saldo, 0)

  async function handleImportar() {
    setRodando(true)

    const statusInicial: Record<string, StatusItem> = {}
    CLIENTES.forEach(c => { statusInicial[c.nome] = 'aguardando' })
    setStatusLinha(statusInicial)

    let importados = 0, jaExistiam = 0, erros = 0

    for (const cliente of CLIENTES) {
      setStatusLinha(prev => ({ ...prev, [cliente.nome]: 'importando' }))
      try {
        // Verifica duplicata pelo nome
        const q = query(collection(db, 'clientes'), where('nome', '==', cliente.nome))
        const snap = await getDocs(q)

        if (!snap.empty) {
          setStatusLinha(prev => ({ ...prev, [cliente.nome]: 'ja_existe' }))
          jaExistiam++
          continue
        }

        const agora = Timestamp.now()
        const payload: Record<string, unknown> = {
          nome: cliente.nome,
          telefone: cliente.telefone,
          saldo: cliente.saldo,
          ativo: true,
          criadoEm: agora,
          atualizadoEm: agora,
        }
        if (cliente.aniversario) payload.aniversario = cliente.aniversario
        if (cliente.observacoes) payload.observacoes = cliente.observacoes

        const clienteRef = await addDoc(collection(db, 'clientes'), payload)

        // Para clientes com saldo, cria uma transação histórica de referência
        if (cliente.saldo > 0) {
          await addDoc(collection(db, 'transacoes_clientes'), {
            clienteId: clienteRef.id,
            tipo: 'compra',
            valor: cliente.saldo,
            descricao: 'Saldo histórico — importado das planilhas',
            data: agora,
            status: 'ativa',
            criadaEm: agora,
          })
        }

        setStatusLinha(prev => ({ ...prev, [cliente.nome]: 'ok' }))
        importados++
      } catch {
        setStatusLinha(prev => ({ ...prev, [cliente.nome]: 'erro' }))
        erros++
      }
    }

    setResumo({ importados, jaExistiam, erros })
    setRodando(false)
    setConcluido(true)
  }

  return (
    <div className="min-h-screen bg-gray-50 flex items-center justify-center px-4 py-12">
      <div className="w-full max-w-2xl bg-white rounded-2xl shadow-lg overflow-hidden">

        {/* Header */}
        <div className="px-6 py-5 border-b">
          <div className="flex items-center gap-3">
            <Users className="w-5 h-5 text-gray-500" />
            <div>
              <h1 className="text-lg font-bold text-gray-900">Importar Clientes</h1>
              <p className="text-sm text-gray-500 mt-0.5">
                Fonte: CLIENTES 25 e 26.xlsx · {CLIENTES.length} clientes
              </p>
            </div>
          </div>
        </div>

        <div className="px-6 py-5 space-y-5">

          {/* Resumo antes de importar */}
          {!rodando && !concluido && (
            <div className="grid grid-cols-3 gap-3 text-center">
              <div className="rounded-xl border bg-gray-50 py-3 px-2">
                <p className="text-xs text-gray-500">Total clientes</p>
                <p className="text-2xl font-bold text-gray-900">{CLIENTES.length}</p>
              </div>
              <div className="rounded-xl border border-orange-200 bg-orange-50 py-3 px-2">
                <p className="text-xs text-orange-600">Com saldo em aberto</p>
                <p className="text-2xl font-bold text-orange-800">{totalComSaldo}</p>
              </div>
              <div className="rounded-xl border bg-gray-50 py-3 px-2">
                <p className="text-xs text-gray-500">Total a receber</p>
                <p className="text-lg font-bold text-gray-900">{formatarMoeda(totalDevedores)}</p>
              </div>
            </div>
          )}

          <div className="flex items-start gap-2 rounded-xl bg-amber-50 border border-amber-200 px-4 py-3 text-sm text-amber-800">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-500" />
            <p>Não duplica: se um cliente com o mesmo nome já existir, será pulado.</p>
          </div>

          {/* Tabela de progresso */}
          {(rodando || concluido) && (
            <div className="rounded-xl border overflow-hidden text-sm max-h-96 overflow-y-auto">
              {/* Cabeçalho */}
              <div className="flex items-center gap-3 px-4 py-2 bg-gray-50 border-b text-xs font-semibold text-gray-500">
                <span className="flex-1">Cliente</span>
                <span className="w-24 text-right">Saldo</span>
                <span className="w-24 text-right">Status</span>
              </div>
              {CLIENTES.map(c => {
                const s = statusLinha[c.nome]
                return (
                  <div key={c.nome} className="flex items-center gap-3 px-4 py-2 border-b last:border-0">
                    <div className="flex-1 min-w-0">
                      <span className="text-gray-800 font-medium truncate block">{c.nome}</span>
                      {c.telefone && <span className="text-xs text-gray-400">{c.telefone}</span>}
                    </div>
                    <span className={`w-24 text-right text-xs font-medium ${c.saldo > 0 ? 'text-orange-700' : 'text-gray-400'}`}>
                      {c.saldo > 0 ? formatarMoeda(c.saldo) : '—'}
                    </span>
                    <span className="w-24 text-right shrink-0">
                      {!s || s === 'aguardando' ? <span className="text-xs text-gray-300">—</span> : null}
                      {s === 'importando' ? <Loader2 className="w-3.5 h-3.5 animate-spin text-gray-400 inline" /> : null}
                      {s === 'ok'        ? <span className="text-xs text-green-700 flex items-center justify-end gap-1"><CheckCircle2 className="w-3 h-3" />Importado</span> : null}
                      {s === 'ja_existe' ? <span className="text-xs text-gray-400">Já existia</span> : null}
                      {s === 'erro'      ? <span className="text-xs text-red-600">Erro</span> : null}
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
                {resumo.importados} clientes importados
                {resumo.jaExistiam > 0 ? ` · ${resumo.jaExistiam} já existiam (pulados)` : ''}
                {resumo.erros > 0 ? ` · ${resumo.erros} com erro` : ''}
              </p>
            </div>
          )}

          {/* Botões */}
          {!concluido ? (
            <button
              onClick={handleImportar}
              disabled={rodando}
              className="w-full flex items-center justify-center gap-2 rounded-xl bg-gray-900 py-3 text-sm font-semibold text-white hover:bg-gray-700 disabled:opacity-50 transition"
            >
              {rodando
                ? <><Loader2 className="w-4 h-4 animate-spin" />Importando...</>
                : <><Users className="w-4 h-4" />Importar {CLIENTES.length} clientes</>
              }
            </button>
          ) : (
            <div className="flex gap-3">
              <a href="/clientes" className="flex-1 text-center rounded-xl bg-gray-900 py-3 text-sm font-semibold text-white hover:bg-gray-700 transition">
                Ver Clientes →
              </a>
              <a href="/" className="flex-1 text-center rounded-xl border py-3 text-sm font-semibold text-gray-700 hover:bg-gray-50 transition">
                Ir para o Painel
              </a>
            </div>
          )}

        </div>
      </div>
    </div>
  )
}
