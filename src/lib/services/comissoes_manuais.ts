import { db } from '@/lib/firebase'
import {
  collection,
  doc,
  addDoc,
  updateDoc,
  deleteDoc,
  onSnapshot,
  query,
  where,
  orderBy,
  serverTimestamp,
} from 'firebase/firestore'
import type { ComissaoManual, ComissaoManualInput } from '@/types'

const col = () => collection(db, 'comissoes_manuais')

export async function criarComissaoManual(dados: ComissaoManualInput): Promise<string> {
  const ref = await addDoc(col(), {
    ...dados,
    criadoEm: serverTimestamp(),
  })
  return ref.id
}

export async function atualizarComissaoManual(
  id: string,
  dados: { descricao?: string; valor?: number; taxaComissao?: number; dia?: number }
): Promise<void> {
  await updateDoc(doc(db, 'comissoes_manuais', id), dados)
}

export async function excluirComissaoManual(id: string): Promise<void> {
  await deleteDoc(doc(db, 'comissoes_manuais', id))
}

export function escutarComissoesManuais(
  anoMes: string,
  cb: (list: ComissaoManual[]) => void
): () => void {
  const q = query(
    col(),
    where('anoMes', '==', anoMes),
    orderBy('criadoEm', 'desc')
  )
  return onSnapshot(q, (snap) => {
    cb(snap.docs.map((d) => ({ id: d.id, ...d.data() } as ComissaoManual)))
  })
}
