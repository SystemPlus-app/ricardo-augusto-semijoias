import {
  collection, doc, addDoc, updateDoc, getDocs,
  query, orderBy, Timestamp, where, limit,
  onSnapshot, type Unsubscribe
} from 'firebase/firestore'
import { db } from '@/lib/firebase'
import type { CaixaDiario, MovimentacaoCaixa, MovimentacaoOrigem } from '@/types'

const COLECAO_CAIXAS = 'caixas'
const COLECAO_MOVIMENTACOES = 'movimentacoes_caixa'

function hojeStr(): string {
  return new Date().toISOString().slice(0, 10) // YYYY-MM-DD
}

export async function buscarCaixaHoje(): Promise<CaixaDiario | null> {
  const q = query(
    collection(db, COLECAO_CAIXAS),
    where('data', '==', hojeStr()),
    limit(1)
  )
  const snap = await getDocs(q)
  if (snap.empty) return null
  const d = snap.docs[0]
  return { id: d.id, ...d.data() } as CaixaDiario
}

export function escutarCaixaHoje(callback: (caixa: CaixaDiario | null) => void): Unsubscribe {
  const q = query(
    collection(db, COLECAO_CAIXAS),
    where('data', '==', hojeStr()),
    limit(1)
  )
  return onSnapshot(q, (snap) => {
    if (snap.empty) { callback(null); return }
    const d = snap.docs[0]
    callback({ id: d.id, ...d.data() } as CaixaDiario)
  })
}

export async function abrirCaixa(saldoInicial: number): Promise<string> {
  const hoje = hojeStr()
  const existente = await buscarCaixaHoje()
  if (existente) throw new Error('Já existe um caixa aberto para hoje')

  const agora = Timestamp.now()
  const ref = await addDoc(collection(db, COLECAO_CAIXAS), {
    data: hoje,
    saldoInicial,
    status: 'aberto',
    abertoEm: agora,
    criadoEm: agora,
  })
  return ref.id
}

export async function fecharCaixa(
  caixaId: string,
  saldoFinal: number,
  observacoes?: string
): Promise<void> {
  const agora = Timestamp.now()
  const payload: Record<string, unknown> = {
    saldoFinal,
    status: 'fechado',
    fechadoEm: agora,
  }
  if (observacoes?.trim()) payload.observacoesFechamento = observacoes.trim()
  await updateDoc(doc(db, COLECAO_CAIXAS, caixaId), payload)
}

export async function adicionarMovimentacao(
  caixaId: string,
  tipo: 'entrada' | 'saida',
  origem: MovimentacaoOrigem,
  valor: number,
  descricao: string
): Promise<void> {
  const agora = Timestamp.now()
  await addDoc(collection(db, COLECAO_MOVIMENTACOES), {
    caixaId,
    tipo,
    origem,
    valor,
    descricao,
    data: agora,
    criadoEm: agora,
  })
}

export function escutarMovimentacoesCaixa(
  caixaId: string,
  callback: (movs: MovimentacaoCaixa[]) => void
): Unsubscribe {
  const q = query(
    collection(db, COLECAO_MOVIMENTACOES),
    where('caixaId', '==', caixaId),
    orderBy('data', 'desc')
  )
  return onSnapshot(q, (snap) => {
    callback(snap.docs.map(d => ({ id: d.id, ...d.data() } as MovimentacaoCaixa)))
  })
}

export async function buscarHistoricoCaixas(limite: number = 30): Promise<CaixaDiario[]> {
  const q = query(
    collection(db, COLECAO_CAIXAS),
    orderBy('data', 'desc'),
    limit(limite)
  )
  const snap = await getDocs(q)
  return snap.docs.map(d => ({ id: d.id, ...d.data() } as CaixaDiario))
}
