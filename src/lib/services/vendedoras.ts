import { db } from '@/lib/firebase'
import {
  collection, doc, addDoc, updateDoc, getDocs, onSnapshot,
  query, orderBy, serverTimestamp,
} from 'firebase/firestore'
import type { Vendedora, VendedoraInput } from '@/types'

const col = () => collection(db, 'vendedoras')

export async function criarVendedora(dados: VendedoraInput): Promise<string> {
  const ref = await addDoc(col(), {
    ...dados,
    criadaEm: serverTimestamp(),
    atualizadoEm: serverTimestamp(),
  })
  return ref.id
}

export async function atualizarVendedora(id: string, dados: Partial<VendedoraInput>): Promise<void> {
  await updateDoc(doc(db, 'vendedoras', id), {
    ...dados,
    atualizadoEm: serverTimestamp(),
  })
}

export async function buscarVendedoras(): Promise<Vendedora[]> {
  const snap = await getDocs(query(col(), orderBy('nome')))
  return snap.docs.map(d => ({ id: d.id, ...d.data() } as Vendedora))
}

export function escutarVendedoras(cb: (list: Vendedora[]) => void): () => void {
  const q = query(col(), orderBy('nome'))
  return onSnapshot(q, (snap) => {
    cb(snap.docs.map(d => ({ id: d.id, ...d.data() } as Vendedora)))
  })
}
