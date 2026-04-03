import { db } from '@/lib/firebase'
import {
  collection,
  doc,
  setDoc,
  getDocs,
  query,
  orderBy,
  Timestamp,
} from 'firebase/firestore'

const COLECAO = 'faturamento_historico'

export interface FaturamentoHistorico {
  id: string
  ano: number
  mes: number
  total: number
  importadoEm: Timestamp
}

export async function salvarFaturamentoHistorico(
  ano: number,
  mes: number,
  total: number
): Promise<void> {
  const id = `${ano}_${String(mes).padStart(2, '0')}`
  await setDoc(doc(db, COLECAO, id), {
    ano,
    mes,
    total,
    importadoEm: Timestamp.now(),
  })
}

export async function buscarFaturamentoHistorico(): Promise<FaturamentoHistorico[]> {
  const q = query(collection(db, COLECAO), orderBy('ano'), orderBy('mes'))
  const snap = await getDocs(q)
  return snap.docs.map((d) => ({ id: d.id, ...d.data() } as FaturamentoHistorico))
}
