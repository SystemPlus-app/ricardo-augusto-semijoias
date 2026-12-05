import { db } from '@/lib/firebase'
import { collection, query, where, getDocs, Timestamp } from 'firebase/firestore'
import { criarVenda } from './vendas'
import type { FormaPagamentoTipo } from '@/types'

export interface TransacaoMaquina {
  id: string
  tipo: FormaPagamentoTipo // 'getnet' | 'rede' | 'pixnet' | 'cielo'
  valor: number            // BRL, e.g. 150.00
  data: Date
  descricao: string
  parcelas?: number
}

export async function verificarJaImportada(origemExternaId: string): Promise<boolean> {
  const q = query(
    collection(db, 'vendas'),
    where('origemExternaId', '==', origemExternaId)
  )
  const snap = await getDocs(q)
  return !snap.empty
}

export async function importarTransacao(
  transacao: TransacaoMaquina,
  vendedor: string
): Promise<{ importada: boolean; vendaId?: string }> {
  const jaImportada = await verificarJaImportada(transacao.id)
  if (jaImportada) return { importada: false }

  const vendaId = await criarVenda({
    data: Timestamp.fromDate(transacao.data),
    vendedor,
    descricao: transacao.descricao,
    subtotal: transacao.valor,
    desconto: 0,
    total: transacao.valor,
    formasPagamento: [{ tipo: transacao.tipo, valor: transacao.valor }],
    temMarcado: false,
    origemExternaId: transacao.id,
  })
  return { importada: true, vendaId }
}
