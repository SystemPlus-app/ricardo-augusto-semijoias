import { Timestamp } from 'firebase/firestore'

export type FormaPagamentoTipo =
  | 'dinheiro'
  | 'getnet'           // bruto cobrado do cliente — apenas controle, não entra no total do dia
  | 'rede'             // bruto cobrado do cliente — apenas controle, não entra no total do dia
  | 'pixnet'           // bruto cobrado do cliente — apenas controle, não entra no total do dia
  | 'cielo'           // bruto cobrado do cliente — apenas controle, não entra no total do dia
  | 'getnet_recebido'  // valor líquido creditado pela Getnet — entra no total do dia
  | 'rede_recebido'    // valor líquido creditado pela Rede — entra no total do dia
  | 'pixnet_recebido'  // valor líquido creditado pelo Pixnet — entra no total do dia
  | 'cielo_recebido'  // valor líquido creditado pela Cielo — entra no total do dia
  | 'pix'
  | 'marcado'          // fiado — não entra no total do dia

export interface FormaPagamento {
  tipo: FormaPagamentoTipo
  valor: number
  valorLiquido?: number // legado: usado em registros antigos de getnet/rede/pixnet/cielo
}

export interface Cliente {
  id: string
  nome: string
  telefone: string
  email?: string
  aniversario?: string // format: "DD/MM"
  observacoes?: string
  totalGasto?: number // denormalized: sum of all confirmed purchases
  saldo: number // positive = amount owed; negative = credit available
  ativo: boolean
  vip?: boolean
  criadoEm: Timestamp
  atualizadoEm: Timestamp
}

// ── Vouchers ──────────────────────────────────────────────────────────────────
export type TipoVoucher = 'aniversario_pre' | 'aniversario_dia' | 'promocional'

export interface Voucher {
  id: string
  clienteId: string
  clienteNome: string
  tipo: TipoVoucher
  desconto: number        // percentual, ex: 10 = 10%
  codigo: string
  dataEmissao: Timestamp
  dataExpiracao: Timestamp
  usado: boolean
  usadoEm?: Timestamp
  criadoEm: Timestamp
}

export type VoucherInput = Omit<Voucher, 'id' | 'criadoEm'>

export type ClienteInput = Omit<Cliente, 'id' | 'saldo' | 'ativo' | 'criadoEm' | 'atualizadoEm'>

export type TipoTransacao = 'compra' | 'pagamento'

export interface TransacaoCliente {
  id: string
  clienteId: string
  tipo: TipoTransacao
  valor: number // always positive; tipo determines if it adds or subtracts from balance
  descricao: string
  vendaId?: string
  data: Timestamp
  status: 'ativa' | 'cancelada'
  criadaEm: Timestamp
}

export type StatusVenda = 'ativa' | 'cancelada'

export interface Venda {
  id: string
  data: Timestamp
  clienteId?: string
  clienteNome?: string // denormalized
  vendedor: string
  descricao: string
  subtotal: number
  desconto: number
  total: number // subtotal - desconto
  formasPagamento: FormaPagamento[]
  temMarcado: boolean // true if any payment is 'marcado'
  status: StatusVenda
  motivoCancelamento?: string
  canceladaEm?: Timestamp
  criadaEm: Timestamp
  origemExternaId?: string // transaction ID from card machine (Getnet/Rede) for deduplication
  taxaComissaoOverride?: number // per-sale commission override (decimal, e.g. 0.08 for 8%)
}

export type VendaInput = Omit<Venda, 'id' | 'status' | 'motivoCancelamento' | 'canceladaEm' | 'criadaEm'>

export interface CaixaDiario {
  id: string
  data: string // YYYY-MM-DD
  saldoInicial: number
  saldoFinal?: number
  status: 'aberto' | 'fechado'
  abertoEm: Timestamp
  fechadoEm?: Timestamp
  observacoesFechamento?: string
  criadoEm: Timestamp
}

export type MovimentacaoOrigem = 'despesa' | 'retirada' | 'entrada_manual'

export interface MovimentacaoCaixa {
  id: string
  caixaId: string
  tipo: 'entrada' | 'saida'
  origem: MovimentacaoOrigem
  valor: number
  descricao: string
  data: Timestamp
  criadoEm: Timestamp
}

export type StatusOS = 'recebida' | 'em_andamento' | 'pronta' | 'entregue' | 'cancelada'

export interface OrdemServico {
  id: string
  clienteId: string
  clienteNome: string
  descricao: string          // descrição do item/conserto
  valorTotal: number         // valor total do serviço
  deposito: number           // valor pago na entrada
  saldoRestante: number      // valorTotal - deposito - pagamentosAdicionais
  status: StatusOS
  cortesia?: boolean         // conserto cortesia (sem cobrança)
  garantia?: boolean         // conserto em garantia (sem cobrança)
  observacoes?: string
  motivoCancelamento?: string
  formaPagamentoEntrada?: FormaPagamentoTipo
  formaPagamentoFinal?: FormaPagamentoTipo
  prazo?: Timestamp
  criadaEm: Timestamp
  atualizadaEm: Timestamp
  entregueEm?: Timestamp
  canceladaEm?: Timestamp
}

export type OSInput = Omit<OrdemServico, 'id' | 'saldoRestante' | 'status' | 'criadaEm' | 'atualizadaEm'>

export interface Vendedora {
  id: string
  nome: string
  ativo: boolean
  taxaComissao: number // decimal, e.g. 0.05 for 5%
  criadaEm: Timestamp
  atualizadoEm: Timestamp
}

export type VendedoraInput = Omit<Vendedora, 'id' | 'criadaEm' | 'atualizadoEm'>

// ── Despesas ─────────────────────────────────────────────────────────────────
export type CategoriaDespesa =
  | 'aluguel'
  | 'fornecedor'
  | 'marketing'
  | 'equipamentos'
  | 'pessoal'
  | 'impostos'
  | 'outros'

export interface Despesa {
  id: string
  descricao: string
  valor: number
  categoria: CategoriaDespesa
  data: Timestamp
  observacoes?: string
  criadaEm: Timestamp
}

export type DespesaInput = Omit<Despesa, 'id' | 'criadaEm'>

// ── Estoque ───────────────────────────────────────────────────────────────────
export interface Produto {
  id: string
  nome: string
  categoria: string
  descricao?: string
  precoCompra: number
  precoVenda: number
  quantidade: number  // current stock
  estoqueMinimo: number
  ativo: boolean
  criadoEm: Timestamp
  atualizadoEm: Timestamp
}

export type ProdutoInput = Omit<Produto, 'id' | 'criadoEm' | 'atualizadoEm'>

export type TipoMovimentacao = 'entrada' | 'saida' | 'ajuste'

export interface MovimentacaoEstoque {
  id: string
  produtoId: string
  produtoNome: string
  tipo: TipoMovimentacao
  quantidade: number  // always positive; tipo determines direction
  motivo: string
  criadoEm: Timestamp
}

export type MovimentacaoInput = Omit<MovimentacaoEstoque, 'id' | 'criadoEm'>

// ── Comissões Manuais ─────────────────────────────────────────────────────────
export interface ComissaoManual {
  id: string
  vendedor: string
  valor: number           // valor da venda manual
  taxaComissao?: number   // decimal, e.g. 0.03 = 3%. Se ausente, valor já é a comissão (legado)
  descricao: string
  anoMes: string  // "2025-01"
  dia?: number    // dia do mês (1-31), opcional
  criadoEm: Timestamp
}

export type ComissaoManualInput = Omit<ComissaoManual, 'id' | 'criadoEm'>

// ── Parcelas de Fiado ─────────────────────────────────────────────────────────
export interface ParcelaFiado {
  id: string
  clienteId: string
  clienteNome: string
  vendaId: string
  dataVencimento: string // "YYYY-MM-DD"
  valor: number
  status: 'pendente' | 'pago' | 'cancelado'
  paidAt?: Timestamp
  criadaEm: Timestamp
}

export type ParcelaFiadoInput = {
  dataVencimento: string
  valor: number
}

// ── Fornecedores ──────────────────────────────────────────────────────────────
export interface Fornecedor {
  id: string
  nome: string
  telefone?: string
  email?: string
  observacoes?: string
  ativo: boolean
  criadoEm: Timestamp
  atualizadoEm: Timestamp
}

export type FornecedorInput = Omit<Fornecedor, 'id' | 'ativo' | 'criadoEm' | 'atualizadoEm'>

// ── Contas a Pagar ────────────────────────────────────────────────────────────
export interface ContaPagar {
  id: string
  fornecedorId?: string
  fornecedorNome?: string
  descricao: string
  valor: number
  dataVencimento: string // "YYYY-MM-DD"
  status: 'pendente' | 'pago' | 'cancelado'
  paidAt?: Timestamp
  observacoes?: string
  criadoEm: Timestamp
  atualizadoEm: Timestamp
}

export type ContaPagarInput = Omit<ContaPagar, 'id' | 'status' | 'paidAt' | 'criadoEm' | 'atualizadoEm'>
