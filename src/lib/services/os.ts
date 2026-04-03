import {
  collection, doc, addDoc, updateDoc, getDocs, getDoc,
  query, orderBy, where, Timestamp, onSnapshot, limit,
  type Unsubscribe
} from 'firebase/firestore'
import { db } from '@/lib/firebase'
import type { OrdemServico, OSInput, StatusOS, FormaPagamentoTipo } from '@/types'

const COLECAO = 'ordens_servico'

export async function criarOS(dados: OSInput): Promise<string> {
  const agora = Timestamp.now()
  const saldoRestante = dados.valorTotal - dados.deposito

  const payload = Object.fromEntries(
    Object.entries({
      ...dados,
      saldoRestante,
      status: 'recebida' as StatusOS,
      criadaEm: agora,
      atualizadaEm: agora,
    }).filter(([, v]) => v !== undefined)
  )

  const ref = await addDoc(collection(db, COLECAO), payload)
  return ref.id
}

export async function buscarOS(limite: number = 50): Promise<OrdemServico[]> {
  const q = query(collection(db, COLECAO), orderBy('criadaEm', 'desc'), limit(limite))
  const snap = await getDocs(q)
  return snap.docs.map(d => ({ id: d.id, ...d.data() } as OrdemServico))
}

export async function buscarOSPorId(id: string): Promise<OrdemServico | null> {
  const snap = await getDoc(doc(db, COLECAO, id))
  if (!snap.exists()) return null
  return { id: snap.id, ...snap.data() } as OrdemServico
}

export function escutarOS(
  callback: (ordens: OrdemServico[]) => void,
  limite: number = 50
): Unsubscribe {
  const q = query(collection(db, COLECAO), orderBy('criadaEm', 'desc'), limit(limite))
  return onSnapshot(q, snap => {
    callback(snap.docs.map(d => ({ id: d.id, ...d.data() } as OrdemServico)))
  })
}

export function escutarOSCliente(
  clienteId: string,
  callback: (ordens: OrdemServico[]) => void
): Unsubscribe {
  const q = query(
    collection(db, COLECAO),
    where('clienteId', '==', clienteId),
    orderBy('criadaEm', 'desc')
  )
  return onSnapshot(q, snap => {
    callback(snap.docs.map(d => ({ id: d.id, ...d.data() } as OrdemServico)))
  })
}

export async function atualizarStatusOS(id: string, status: StatusOS): Promise<void> {
  await updateDoc(doc(db, COLECAO, id), {
    status,
    atualizadaEm: Timestamp.now(),
  })
}

export async function entregarOS(id: string, formaPagamento: FormaPagamentoTipo): Promise<void> {
  await updateDoc(doc(db, COLECAO, id), {
    status: 'entregue' as StatusOS,
    formaPagamentoFinal: formaPagamento,
    saldoRestante: 0,
    entregueEm: Timestamp.now(),
    atualizadaEm: Timestamp.now(),
  })
}

export async function cancelarOS(id: string, motivo: string): Promise<void> {
  await updateDoc(doc(db, COLECAO, id), {
    status: 'cancelada' as StatusOS,
    motivoCancelamento: motivo,
    canceladaEm: Timestamp.now(),
    atualizadaEm: Timestamp.now(),
  })
}

export async function buscarOSAbertas(): Promise<OrdemServico[]> {
  const q = query(
    collection(db, COLECAO),
    where('status', 'in', ['recebida', 'em_andamento', 'pronta']),
    orderBy('criadaEm', 'desc')
  )
  const snap = await getDocs(q)
  return snap.docs.map(d => ({ id: d.id, ...d.data() } as OrdemServico))
}

// Returns open OS whose deadline is within the next `diasAlerta` days (default 5).
// Uses getDocs without orderBy to avoid requiring a composite index — sorted client-side.
export async function buscarOSPrazoProximo(diasAlerta: number = 5): Promise<OrdemServico[]> {
  const agora = new Date()
  agora.setHours(0, 0, 0, 0)
  const limite = new Date(agora)
  limite.setDate(limite.getDate() + diasAlerta)
  limite.setHours(23, 59, 59, 999)

  // Simple query with no orderBy — avoids needing a composite index
  const q = query(
    collection(db, COLECAO),
    where('status', 'in', ['recebida', 'em_andamento', 'pronta'])
  )
  const snap = await getDocs(q)
  return snap.docs
    .map(d => ({ id: d.id, ...d.data() } as OrdemServico))
    .filter(os => {
      if (!os.prazo) return false
      return os.prazo.toDate() <= limite
    })
    .sort((a, b) => a.prazo!.toDate().getTime() - b.prazo!.toDate().getTime())
}
