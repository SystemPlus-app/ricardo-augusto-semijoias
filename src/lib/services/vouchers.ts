import {
  collection, addDoc, updateDoc, doc, query, where,
  onSnapshot, getDocs, Timestamp, serverTimestamp,
  type Unsubscribe,
} from 'firebase/firestore'
import { db } from '@/lib/firebase'
import type { Voucher, VoucherInput, TipoVoucher } from '@/types'

const COLECAO = 'vouchers'

export function gerarCodigo(clienteNome: string, tipo: TipoVoucher): string {
  const parte = clienteNome.split(' ')[0].toUpperCase().replace(/[^A-Z]/g, '').slice(0, 6)
  const mes = String(new Date().getMonth() + 1).padStart(2, '0')
  const ano = String(new Date().getFullYear()).slice(-2)
  const prefixo =
    tipo === 'aniversario_pre' ? 'ANIV15' :
    tipo === 'aniversario_dia' ? 'ANIV5' : 'PROMO'
  return `${prefixo}-${parte}-${mes}${ano}`
}

export function calcularExpiracao(tipo: TipoVoucher): Date {
  const d = new Date()
  d.setHours(23, 59, 59, 0)
  if (tipo === 'aniversario_pre') d.setDate(d.getDate() + 15)
  else if (tipo === 'aniversario_dia') d.setDate(d.getDate() + 5)
  else d.setDate(d.getDate() + 30)
  return d
}

export async function criarVoucher(dados: VoucherInput): Promise<string> {
  const ref = await addDoc(collection(db, COLECAO), {
    ...dados,
    criadoEm: serverTimestamp(),
  })
  return ref.id
}

export async function marcarUsado(id: string): Promise<void> {
  await updateDoc(doc(db, COLECAO, id), {
    usado: true,
    usadoEm: Timestamp.now(),
  })
}

export function escutarVouchersCliente(
  clienteId: string,
  cb: (lista: Voucher[]) => void
): Unsubscribe {
  const q = query(collection(db, COLECAO), where('clienteId', '==', clienteId))
  return onSnapshot(q, snap => {
    const lista = snap.docs
      .map(d => ({ id: d.id, ...d.data() } as Voucher))
      .sort((a, b) => b.criadoEm?.toMillis() - a.criadoEm?.toMillis())
    cb(lista)
  })
}

// Vouchers not yet used, expiring today
export async function buscarVouchersVencendoHoje(): Promise<Voucher[]> {
  const hoje = new Date()
  hoje.setHours(0, 0, 0, 0)
  const fimHoje = new Date(hoje)
  fimHoje.setHours(23, 59, 59, 999)

  const q = query(
    collection(db, COLECAO),
    where('usado', '==', false),
    where('dataExpiracao', '>=', Timestamp.fromDate(hoje)),
    where('dataExpiracao', '<=', Timestamp.fromDate(fimHoje))
  )
  const snap = await getDocs(q)
  return snap.docs.map(d => ({ id: d.id, ...d.data() } as Voucher))
}
