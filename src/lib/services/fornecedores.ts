import {
  collection, doc, addDoc, updateDoc, getDocs, getDoc,
  query, orderBy, where, Timestamp,
} from 'firebase/firestore'
import { db } from '@/lib/firebase'
import type { Fornecedor, FornecedorInput, ContaPagar, ContaPagarInput } from '@/types'

const COL_FORNECEDORES = 'fornecedores'
const COL_CONTAS = 'contas_pagar'

// ── Fornecedores ──────────────────────────────────────────────────────────────

export async function criarFornecedor(dados: FornecedorInput): Promise<string> {
  const agora = Timestamp.now()
  const ref = await addDoc(collection(db, COL_FORNECEDORES), {
    ...dados,
    ativo: true,
    criadoEm: agora,
    atualizadoEm: agora,
  })
  return ref.id
}

export async function buscarFornecedores(): Promise<Fornecedor[]> {
  const q = query(collection(db, COL_FORNECEDORES), orderBy('nome'))
  const snap = await getDocs(q)
  return snap.docs.map(d => ({ id: d.id, ...d.data() } as Fornecedor))
}

export async function atualizarFornecedor(id: string, dados: Partial<FornecedorInput>): Promise<void> {
  await updateDoc(doc(db, COL_FORNECEDORES, id), { ...dados, atualizadoEm: Timestamp.now() })
}

export async function desativarFornecedor(id: string): Promise<void> {
  await updateDoc(doc(db, COL_FORNECEDORES, id), { ativo: false, atualizadoEm: Timestamp.now() })
}

// ── Contas a Pagar ────────────────────────────────────────────────────────────

export async function criarContaPagar(dados: ContaPagarInput): Promise<string> {
  const agora = Timestamp.now()
  const payload = Object.fromEntries(
    Object.entries({ ...dados, status: 'pendente', criadoEm: agora, atualizadoEm: agora })
      .filter(([, v]) => v !== undefined)
  )
  const ref = await addDoc(collection(db, COL_CONTAS), payload)
  return ref.id
}

export async function buscarContasPagar(): Promise<ContaPagar[]> {
  const q = query(collection(db, COL_CONTAS), orderBy('dataVencimento', 'asc'))
  const snap = await getDocs(q)
  return snap.docs.map(d => ({ id: d.id, ...d.data() } as ContaPagar))
}

export async function pagarConta(id: string): Promise<void> {
  await updateDoc(doc(db, COL_CONTAS, id), {
    status: 'pago',
    paidAt: Timestamp.now(),
    atualizadoEm: Timestamp.now(),
  })
}

export async function cancelarConta(id: string): Promise<void> {
  await updateDoc(doc(db, COL_CONTAS, id), {
    status: 'cancelado',
    atualizadoEm: Timestamp.now(),
  })
}

/** Returns pending accounts; caller can filter for due today / overdue */
export async function buscarContasPagarPendentes(): Promise<ContaPagar[]> {
  const q = query(
    collection(db, COL_CONTAS),
    where('status', '==', 'pendente'),
    orderBy('dataVencimento', 'asc')
  )
  const snap = await getDocs(q)
  return snap.docs.map(d => ({ id: d.id, ...d.data() } as ContaPagar))
}
