import { db } from '@/lib/firebase'
import {
  collection,
  doc,
  addDoc,
  updateDoc,
  getDocs,
  getDoc,
  onSnapshot,
  query,
  orderBy,
  where,
  serverTimestamp,
  runTransaction,
} from 'firebase/firestore'
import type { Produto, ProdutoInput, MovimentacaoEstoque, MovimentacaoInput } from '@/types'

// ── Produtos ─────────────────────────────────────────────────────────────────

const produtosCol = () => collection(db, 'produtos')
const movimentacoesCol = () => collection(db, 'movimentacoes_estoque')

export async function criarProduto(dados: ProdutoInput): Promise<string> {
  const ref = await addDoc(produtosCol(), {
    ...dados,
    criadoEm: serverTimestamp(),
    atualizadoEm: serverTimestamp(),
  })
  return ref.id
}

export async function atualizarProduto(id: string, dados: Partial<ProdutoInput>): Promise<void> {
  await updateDoc(doc(db, 'produtos', id), {
    ...dados,
    atualizadoEm: serverTimestamp(),
  })
}

export async function buscarProdutoPorId(id: string): Promise<Produto | null> {
  const snap = await getDoc(doc(db, 'produtos', id))
  if (!snap.exists()) return null
  return { id: snap.id, ...snap.data() } as Produto
}

export function escutarProdutos(cb: (list: Produto[]) => void): () => void {
  const q = query(produtosCol(), orderBy('nome'))
  return onSnapshot(q, (snap) => {
    cb(snap.docs.map((d) => ({ id: d.id, ...d.data() } as Produto)))
  })
}

// ── Movimentações ─────────────────────────────────────────────────────────────

export async function registrarMovimentacao(dados: MovimentacaoInput): Promise<void> {
  await runTransaction(db, async (tx) => {
    const prodRef = doc(db, 'produtos', dados.produtoId)
    const prodSnap = await tx.get(prodRef)
    if (!prodSnap.exists()) throw new Error('Produto não encontrado')

    const qtdAtual = prodSnap.data().quantidade as number
    let novaQtd: number

    if (dados.tipo === 'entrada') {
      novaQtd = qtdAtual + dados.quantidade
    } else if (dados.tipo === 'saida') {
      novaQtd = qtdAtual - dados.quantidade
      if (novaQtd < 0) throw new Error('Estoque insuficiente')
    } else {
      // ajuste: quantidade é o novo valor absoluto
      novaQtd = dados.quantidade
    }

    tx.update(prodRef, { quantidade: novaQtd, atualizadoEm: serverTimestamp() })

    const movRef = doc(movimentacoesCol())
    tx.set(movRef, {
      ...dados,
      criadoEm: serverTimestamp(),
    })
  })
}

export function escutarMovimentacoes(
  produtoId: string,
  cb: (list: MovimentacaoEstoque[]) => void
): () => void {
  const q = query(
    movimentacoesCol(),
    where('produtoId', '==', produtoId),
    orderBy('criadoEm', 'desc')
  )
  return onSnapshot(q, (snap) => {
    cb(snap.docs.map((d) => ({ id: d.id, ...d.data() } as MovimentacaoEstoque)))
  })
}
