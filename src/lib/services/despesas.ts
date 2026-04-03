import { db } from '@/lib/firebase'
import {
  collection,
  doc,
  addDoc,
  deleteDoc,
  getDocs,
  onSnapshot,
  query,
  orderBy,
  where,
  serverTimestamp,
  Timestamp,
} from 'firebase/firestore'
import type { Despesa, DespesaInput } from '@/types'

const col = () => collection(db, 'despesas')

function periodoTimestamps(anoMes: string): { inicio: Timestamp; fim: Timestamp } {
  const [ano, mes] = anoMes.split('-').map(Number)
  const ultimoDia = new Date(ano, mes, 0).getDate()
  return {
    inicio: Timestamp.fromDate(new Date(`${anoMes}-01T00:00:00`)),
    fim: Timestamp.fromDate(new Date(`${anoMes}-${String(ultimoDia).padStart(2, '0')}T23:59:59`)),
  }
}

export async function criarDespesa(dados: DespesaInput): Promise<string> {
  const ref = await addDoc(col(), {
    ...dados,
    criadaEm: serverTimestamp(),
  })
  return ref.id
}

export async function excluirDespesa(id: string): Promise<void> {
  await deleteDoc(doc(db, 'despesas', id))
}

export function escutarDespesas(
  anoMes: string,
  cb: (list: Despesa[]) => void
): () => void {
  const { inicio, fim } = periodoTimestamps(anoMes)
  const q = query(col(), where('data', '>=', inicio), where('data', '<=', fim), orderBy('data', 'desc'))
  return onSnapshot(q, (snap) => {
    cb(snap.docs.map((d) => ({ id: d.id, ...d.data() } as Despesa)))
  })
}

export async function buscarDespesasPorPeriodo(anoMes: string): Promise<Despesa[]> {
  const { inicio, fim } = periodoTimestamps(anoMes)
  const snap = await getDocs(
    query(col(), where('data', '>=', inicio), where('data', '<=', fim), orderBy('data', 'desc'))
  )
  return snap.docs.map((d) => ({ id: d.id, ...d.data() } as Despesa))
}
