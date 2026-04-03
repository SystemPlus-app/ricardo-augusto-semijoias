import {
  collection, doc, getDocs, updateDoc,
  query, where, orderBy, Timestamp,
  type Transaction,
} from 'firebase/firestore'
import { db } from '@/lib/firebase'
import type { ParcelaFiado, ParcelaFiadoInput } from '@/types'

const COLECAO = 'parcelas_fiado'

/** Called inside a Firestore transaction when creating a sale with marcado */
export function criarParcelasNaTransacao(
  tx: Transaction,
  parcelas: ParcelaFiadoInput[],
  clienteId: string,
  clienteNome: string,
  vendaId: string,
  agora: Timestamp
): void {
  for (const p of parcelas) {
    const ref = doc(collection(db, COLECAO))
    tx.set(ref, {
      clienteId,
      clienteNome,
      vendaId,
      dataVencimento: p.dataVencimento,
      valor: p.valor,
      status: 'pendente',
      criadaEm: agora,
    })
  }
}

export async function buscarParcelasCliente(clienteId: string): Promise<ParcelaFiado[]> {
  const q = query(
    collection(db, COLECAO),
    where('clienteId', '==', clienteId),
    orderBy('dataVencimento', 'asc')
  )
  const snap = await getDocs(q)
  return snap.docs.map(d => ({ id: d.id, ...d.data() } as ParcelaFiado))
}

/** Load all pending parcelas; caller splits into overdue vs. today */
export async function buscarParcelasPendentes(): Promise<ParcelaFiado[]> {
  const q = query(
    collection(db, COLECAO),
    where('status', '==', 'pendente'),
    orderBy('dataVencimento', 'asc')
  )
  const snap = await getDocs(q)
  return snap.docs.map(d => ({ id: d.id, ...d.data() } as ParcelaFiado))
}

export async function pagarParcela(id: string): Promise<void> {
  await updateDoc(doc(db, COLECAO, id), {
    status: 'pago',
    paidAt: Timestamp.now(),
  })
}

export async function cancelarParcela(id: string): Promise<void> {
  await updateDoc(doc(db, COLECAO, id), { status: 'cancelado' })
}
