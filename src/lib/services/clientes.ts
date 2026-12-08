import {
  collection, doc, addDoc, updateDoc, deleteDoc, getDocs, getDoc,
  query, orderBy, Timestamp, where, runTransaction, deleteField,
  onSnapshot, type Unsubscribe
} from 'firebase/firestore'
import { db } from '@/lib/firebase'
import type { Cliente, ClienteInput, TransacaoCliente } from '@/types'

const COLECAO = 'clientes'
const COLECAO_TRANSACOES = 'transacoes_clientes'

export async function criarCliente(dados: ClienteInput): Promise<string> {
  const agora = Timestamp.now()
  const ref = await addDoc(collection(db, COLECAO), {
    ...dados,
    saldo: 0,
    ativo: true,
    criadoEm: agora,
    atualizadoEm: agora,
  })
  return ref.id
}

export async function atualizarSaldoCliente(id: string, novoSaldo: number): Promise<void> {
  await updateDoc(doc(db, COLECAO, id), { saldo: novoSaldo, atualizadoEm: Timestamp.now() })
}

export async function atualizarCliente(id: string, dados: Partial<ClienteInput>): Promise<void> {
  // Replace undefined optional fields with deleteField() so Firestore removes them cleanly
  const payload: Record<string, unknown> = { atualizadoEm: Timestamp.now() }
  for (const [k, v] of Object.entries(dados)) {
    payload[k] = v === undefined ? deleteField() : v
  }
  await updateDoc(doc(db, COLECAO, id), payload)
}

export async function deletarCliente(id: string): Promise<void> {
  await deleteDoc(doc(db, COLECAO, id))
}

export async function buscarClientes(): Promise<Cliente[]> {
  const q = query(collection(db, COLECAO), orderBy('nome'))
  const snap = await getDocs(q)
  return snap.docs.map(d => ({ id: d.id, ...d.data() } as Cliente))
}

export async function buscarClientePorId(id: string): Promise<Cliente | null> {
  const snap = await getDoc(doc(db, COLECAO, id))
  if (!snap.exists()) return null
  return { id: snap.id, ...snap.data() } as Cliente
}

export function escutarClientes(
  callback: (clientes: Cliente[]) => void,
  onError?: (error: Error) => void
): Unsubscribe {
  const q = query(collection(db, COLECAO), orderBy('nome'))
  return onSnapshot(
    q,
    snap => {
      callback(snap.docs.map(d => ({ id: d.id, ...d.data() } as Cliente)))
    },
    error => {
      onError?.(error)
    }
  )
}

export function escutarCliente(id: string, callback: (cliente: Cliente | null) => void): Unsubscribe {
  return onSnapshot(doc(db, COLECAO, id), snap => {
    if (!snap.exists()) { callback(null); return }
    callback({ id: snap.id, ...snap.data() } as Cliente)
  })
}

export async function buscarTransacoesCliente(clienteId: string): Promise<TransacaoCliente[]> {
  const q = query(
    collection(db, COLECAO_TRANSACOES),
    where('clienteId', '==', clienteId),
    orderBy('data', 'desc')
  )
  const snap = await getDocs(q)
  return snap.docs.map(d => ({ id: d.id, ...d.data() } as TransacaoCliente))
}

export function escutarTransacoesCliente(clienteId: string, callback: (transacoes: TransacaoCliente[]) => void): Unsubscribe {
  const q = query(
    collection(db, COLECAO_TRANSACOES),
    where('clienteId', '==', clienteId),
    orderBy('data', 'desc')
  )
  return onSnapshot(q, snap => {
    callback(snap.docs.map(d => ({ id: d.id, ...d.data() } as TransacaoCliente)))
  })
}

// Register a payment (reduces client's saldo)
export async function registrarPagamento(
  clienteId: string,
  valor: number,
  descricao: string = 'Pagamento'
): Promise<void> {
  const agora = Timestamp.now()
  await runTransaction(db, async (tx) => {
    const clienteRef = doc(db, COLECAO, clienteId)
    const clienteSnap = await tx.get(clienteRef)
    if (!clienteSnap.exists()) throw new Error('Cliente não encontrado')
    const cliente = clienteSnap.data() as Cliente

    tx.update(clienteRef, {
      saldo: cliente.saldo - valor,
      atualizadoEm: agora,
    })

    const transacaoRef = doc(collection(db, COLECAO_TRANSACOES))
    tx.set(transacaoRef, {
      clienteId,
      tipo: 'pagamento',
      valor,
      descricao,
      data: agora,
      status: 'ativa',
      criadaEm: agora,
    })
  })
}

export async function registrarDebitoCliente(
  clienteId: string,
  valor: number,
  descricao: string = 'Compra marcada'
): Promise<void> {
  const agora = Timestamp.now()
  await runTransaction(db, async (tx) => {
    const clienteRef = doc(db, COLECAO, clienteId)
    const clienteSnap = await tx.get(clienteRef)
    if (!clienteSnap.exists()) throw new Error('Cliente não encontrado')
    const cliente = clienteSnap.data() as Cliente

    tx.update(clienteRef, {
      saldo: cliente.saldo + valor,
      atualizadoEm: agora,
    })

    const transacaoRef = doc(collection(db, COLECAO_TRANSACOES))
    tx.set(transacaoRef, {
      clienteId,
      tipo: 'compra',
      valor,
      descricao,
      data: agora,
      status: 'ativa',
      criadaEm: agora,
    })
  })
}

export async function registrarCreditoCliente(
  clienteId: string,
  valor: number,
  descricao: string = 'Crédito'
): Promise<void> {
  const agora = Timestamp.now()
  await runTransaction(db, async (tx) => {
    const clienteRef = doc(db, COLECAO, clienteId)
    const clienteSnap = await tx.get(clienteRef)
    if (!clienteSnap.exists()) throw new Error('Cliente não encontrado')
    const cliente = clienteSnap.data() as Cliente

    tx.update(clienteRef, {
      saldo: cliente.saldo - valor,
      atualizadoEm: agora,
    })

    const transacaoRef = doc(collection(db, COLECAO_TRANSACOES))
    tx.set(transacaoRef, {
      clienteId,
      tipo: 'pagamento',
      valor,
      descricao,
      data: agora,
      status: 'ativa',
      criadaEm: agora,
    })
  })
}

// Add a debt transaction (increases client's saldo) — called when a "marcado" sale is made
export async function adicionarDebitoCliente(
  tx: Parameters<Parameters<typeof runTransaction>[1]>[0],
  clienteId: string,
  valor: number,
  descricao: string,
  vendaId: string,
  agora: Timestamp
): Promise<void> {
  const clienteRef = doc(db, COLECAO, clienteId)
  const clienteSnap = await tx.get(clienteRef)
  if (!clienteSnap.exists()) throw new Error('Cliente não encontrado')
  const cliente = clienteSnap.data() as Cliente

  tx.update(clienteRef, {
    saldo: cliente.saldo + valor,
    atualizadoEm: agora,
  })

  const transacaoRef = doc(collection(db, COLECAO_TRANSACOES))
  tx.set(transacaoRef, {
    clienteId,
    tipo: 'compra',
    valor,
    descricao,
    vendaId,
    data: agora,
    status: 'ativa',
    criadaEm: agora,
  })
}
