import {
  collection, doc, addDoc, updateDoc, deleteDoc, getDocs, getDoc,
  query, orderBy, Timestamp, where, runTransaction,
  onSnapshot, type Unsubscribe, limit
} from 'firebase/firestore'
import { db } from '@/lib/firebase'
import type { Venda, VendaInput, ParcelaFiadoInput } from '@/types'
import { criarParcelasNaTransacao } from './parcelas'

const COLECAO = 'vendas'

export async function criarVenda(dados: VendaInput, parcelas?: ParcelaFiadoInput[], dataVenda?: Date): Promise<string> {
  const agora = dataVenda ? Timestamp.fromDate(dataVenda) : Timestamp.now()

  let vendaId: string = ''

  await runTransaction(db, async (tx) => {
    // ── 1. ALL READS FIRST ──────────────────────────────────────────────────
    let clienteSnap = null
    const valorMarcado = dados.temMarcado && dados.clienteId
      ? dados.formasPagamento.filter(fp => fp.tipo === 'marcado').reduce((sum, fp) => sum + fp.valor, 0)
      : 0

    if (valorMarcado > 0 && dados.clienteId) {
      const clienteRef = doc(db, 'clientes', dados.clienteId)
      clienteSnap = await tx.get(clienteRef)
      if (!clienteSnap.exists()) throw new Error('Cliente não encontrado')
    }

    // ── 2. ALL WRITES AFTER ─────────────────────────────────────────────────
    const vendaRef = doc(collection(db, COLECAO))
    vendaId = vendaRef.id

    const payload = Object.fromEntries(
      Object.entries({ ...dados, data: agora, status: 'ativa', criadaEm: agora })
        .filter(([, v]) => v !== undefined)
    )
    tx.set(vendaRef, payload)

    if (valorMarcado > 0 && dados.clienteId && clienteSnap) {
      const cliente = clienteSnap.data() as { saldo: number }
      const clienteRef = doc(db, 'clientes', dados.clienteId)

      tx.update(clienteRef, {
        saldo: cliente.saldo + valorMarcado,
        atualizadoEm: agora,
      })

      const transacaoRef = doc(collection(db, 'transacoes_clientes'))
      tx.set(transacaoRef, {
        clienteId: dados.clienteId,
        tipo: 'compra',
        valor: valorMarcado,
        descricao: dados.descricao || 'Compra marcada',
        vendaId,
        data: agora,
        status: 'ativa',
        criadaEm: agora,
      })

      // Criar parcelas de vencimento se informadas
      if (parcelas && parcelas.length > 0) {
        criarParcelasNaTransacao(
          tx,
          parcelas,
          dados.clienteId,
          dados.clienteNome ?? '',
          vendaId,
          agora
        )
      }
    }
  })

  return vendaId
}

export async function buscarVendas(limite: number = 50): Promise<Venda[]> {
  const q = query(collection(db, COLECAO), orderBy('criadaEm', 'desc'), limit(limite))
  const snap = await getDocs(q)
  return snap.docs.map(d => ({ id: d.id, ...d.data() } as Venda))
}

export async function buscarVendaPorId(id: string): Promise<Venda | null> {
  const snap = await getDoc(doc(db, COLECAO, id))
  if (!snap.exists()) return null
  return { id: snap.id, ...snap.data() } as Venda
}

export function escutarVendas(callback: (vendas: Venda[]) => void, limite: number = 50): Unsubscribe {
  const q = query(collection(db, COLECAO), orderBy('criadaEm', 'desc'), limit(limite))
  return onSnapshot(q, snap => {
    callback(snap.docs.map(d => ({ id: d.id, ...d.data() } as Venda)))
  })
}

export async function deletarVenda(id: string): Promise<void> {
  await deleteDoc(doc(db, COLECAO, id))
}

export async function cancelarVenda(id: string, motivo: string): Promise<void> {
  await updateDoc(doc(db, COLECAO, id), {
    status: 'cancelada',
    motivoCancelamento: motivo,
    canceladaEm: Timestamp.now(),
  })
}

export async function editarVenda(
  id: string,
  dados: { formasPagamento: { tipo: string; valor: number }[]; total: number; subtotal: number; desconto: number; criadaEm: Date }
): Promise<void> {
  await updateDoc(doc(db, COLECAO, id), {
    formasPagamento: dados.formasPagamento,
    total: dados.total,
    subtotal: dados.subtotal,
    desconto: dados.desconto,
    criadaEm: Timestamp.fromDate(dados.criadaEm),
  })
}

export async function atualizarTaxaComissaoVenda(id: string, taxa: number): Promise<void> {
  await updateDoc(doc(db, COLECAO, id), { taxaComissaoOverride: taxa })
}

export async function buscarVendasPorIntervalo(inicio: Date, fim: Date): Promise<Venda[]> {
  const q = query(
    collection(db, COLECAO),
    where('criadaEm', '>=', Timestamp.fromDate(inicio)),
    where('criadaEm', '<=', Timestamp.fromDate(fim)),
    orderBy('criadaEm', 'desc')
  )
  const snap = await getDocs(q)
  return snap.docs.map(d => ({ id: d.id, ...d.data() } as Venda))
}

export async function buscarVendasHoje(): Promise<Venda[]> {
  const hoje = new Date()
  hoje.setHours(0, 0, 0, 0)
  const q = query(
    collection(db, COLECAO),
    where('criadaEm', '>=', Timestamp.fromDate(hoje)),
    where('status', '==', 'ativa'),
    orderBy('criadaEm', 'desc')
  )
  const snap = await getDocs(q)
  return snap.docs.map(d => ({ id: d.id, ...d.data() } as Venda))
}
