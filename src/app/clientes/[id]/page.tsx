'use client'

import { useEffect, useState } from 'react'
import { useParams } from 'next/navigation'
import Link from 'next/link'
import {
  ArrowLeft,
  Loader2,
  AlertCircle,
  TrendingDown,
  TrendingUp,
  Phone,
  Mail,
  Cake,
  Pencil,
  MessageCircle,
  ShoppingBag,
  Star,
  StickyNote,
  Check,
  X,
  Crown,
  Ticket,
  Trash2,
  Receipt,
  BadgeDollarSign,
  CircleDollarSign,
} from 'lucide-react'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button, buttonVariants } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Separator } from '@/components/ui/separator'
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogCancel,
  AlertDialogAction,
} from '@/components/ui/alert-dialog'
import {
  escutarCliente,
  escutarTransacoesCliente,
  registrarPagamento,
  registrarDebitoCliente,
  registrarCreditoCliente,
  atualizarCliente,
  atualizarSaldoCliente,
  deletarCliente,
} from '@/lib/services/clientes'
import {
  criarVoucher,
  gerarCodigo,
  calcularExpiracao,
  escutarVouchersCliente,
  marcarUsado,
} from '@/lib/services/vouchers'
import { formatarMoeda, formatarDataHora, formatarTelefone } from '@/lib/utils'
import type { Cliente, TransacaoCliente, Voucher, TipoVoucher } from '@/types'
import { Timestamp } from 'firebase/firestore'

function whatsappLink(telefone: string, mensagem: string): string {
  const nums = telefone.replace(/\D/g, '')
  const com55 = nums.startsWith('55') ? nums : `55${nums}`
  return `https://wa.me/${com55}?text=${encodeURIComponent(mensagem)}`
}

function SkeletonDetail() {
  return (
    <div className="space-y-4">
      {Array.from({ length: 3 }).map((_, i) => (
        <div key={i} className="h-28 bg-gray-100 rounded-xl animate-pulse" />
      ))}
    </div>
  )
}

export default function ClienteDetalhePage() {
  const params = useParams<{ id: string }>()
  const id = params.id
  const router = useRouter()

  const [cliente, setCliente] = useState<Cliente | null>(null)
  const [transacoes, setTransacoes] = useState<TransacaoCliente[]>([])
  const [carregando, setCarregando] = useState(true)
  const [naoEncontrado, setNaoEncontrado] = useState(false)

  // Dialog pagamento
  const [dialogPagamento, setDialogPagamento] = useState(false)
  const [valorPagamento, setValorPagamento] = useState('')
  const [descPagamento, setDescPagamento] = useState('')
  const [erroPagamento, setErroPagamento] = useState('')
  const [registrando, setRegistrando] = useState(false)

  // Dialog débito/crédito manual
  const [dialogDebito, setDialogDebito] = useState(false)
  const [valorDebito, setValorDebito] = useState('')
  const [descDebito, setDescDebito] = useState('')
  const [registrandoDebito, setRegistrandoDebito] = useState(false)
  const [dialogCredito, setDialogCredito] = useState(false)
  const [valorCredito, setValorCredito] = useState('')
  const [descCredito, setDescCredito] = useState('')
  const [registrandoCredito, setRegistrandoCredito] = useState(false)

  // Edição inline de nome
  const [editandoNome, setEditandoNome] = useState(false)
  const [novoNome, setNovoNome] = useState('')
  const [salvandoNome, setSalvandoNome] = useState(false)

  // Observações
  const [editandoObs, setEditandoObs] = useState(false)
  const [novaObs, setNovaObs] = useState('')
  const [salvandoObs, setSalvandoObs] = useState(false)

  // VIP
  const [salvandoVip, setSalvandoVip] = useState(false)

  // Editar cliente
  const [dialogEditar, setDialogEditar] = useState(false)
  const [editNome, setEditNome] = useState('')
  const [editTelefone, setEditTelefone] = useState('')
  const [editEmail, setEditEmail] = useState('')
  const [editAniversario, setEditAniversario] = useState('')
  const [editObs, setEditObs] = useState('')
  const [salvandoEdicao, setSalvandoEdicao] = useState(false)

  // Deletar cliente
  const [dialogDeletar, setDialogDeletar] = useState(false)
  const [deletando, setDeletando] = useState(false)

  // Dialog mensagem editável
  const [dialogMsg, setDialogMsg] = useState(false)
  const [dialogMsgTitulo, setDialogMsgTitulo] = useState('')
  const [dialogMsgTexto, setDialogMsgTexto] = useState('')

  // Vouchers
  const [vouchers, setVouchers] = useState<Voucher[]>([])
  const [dialogVoucher, setDialogVoucher] = useState(false)
  const [tipoVoucher, setTipoVoucher] = useState<TipoVoucher>('aniversario_pre')
  const [descontoVoucher, setDescontoVoucher] = useState('15')
  const [criandoVoucher, setCriandoVoucher] = useState(false)
  const [dandoBaixa, setDandoBaixa] = useState<string | null>(null)

  // Editar saldo devedor
  const [editandoSaldo, setEditandoSaldo] = useState(false)
  const [novoSaldo, setNovoSaldo] = useState('')
  const [salvandoSaldo, setSalvandoSaldo] = useState(false)

  // Comprovante de pagamento (pós-registro automático)
  const [dialogComprovante, setDialogComprovante] = useState(false)
  const [comprovanteValor, setComprovanteValor] = useState(0)
  const [comprovanteRestante, setComprovanteRestante] = useState(0)
  const [comprovanteData, setComprovanteData] = useState<Date>(new Date())
  const [comprovanteDesc, setComprovanteDesc] = useState('')

  // Comprovante manual (Ações Rápidas)
  const [dialogComprovanteManual, setDialogComprovanteManual] = useState(false)
  const [compManualValor, setCompManualValor] = useState('')
  const [compManualData, setCompManualData] = useState('')
  const [compManualDesc, setCompManualDesc] = useState('')

  useEffect(() => {
    if (!id) return
    const unsubCliente = escutarCliente(id, (c) => {
      if (!c) { setNaoEncontrado(true) } else { setCliente(c); setCarregando(false) }
    })
    const unsubTransacoes = escutarTransacoesCliente(id, (lista) => {
      setTransacoes(lista)
      setCarregando(false)
    })
    const unsubVouchers = escutarVouchersCliente(id, setVouchers)
    return () => { unsubCliente(); unsubTransacoes(); unsubVouchers() }
  }, [id])

  async function handlePagamento() {
    const valor = parseFloat(valorPagamento.replace(',', '.'))
    if (!valor || valor <= 0) { setErroPagamento('Informe um valor válido'); return }
    setRegistrando(true)
    try {
      const restante = (cliente?.saldo ?? 0) - valor
      await registrarPagamento(id, valor, descPagamento.trim() || 'Pagamento')
      setComprovanteValor(valor)
      setComprovanteRestante(restante)
      setComprovanteData(new Date())
      setComprovanteDesc(descPagamento.trim() || 'Pagamento')
      setDialogPagamento(false)
      setValorPagamento('')
      setDescPagamento('')
      setErroPagamento('')
      setDialogComprovante(true)
    } catch {
      toast.error('Erro ao registrar pagamento. Tente novamente.')
    } finally {
      setRegistrando(false)
    }
  }

  async function handleDebitoManual() {
    const valor = parseFloat(valorDebito.replace(',', '.'))
    if (!valor || valor <= 0) {
      toast.error('Informe um valor válido')
      return
    }
    setRegistrandoDebito(true)
    try {
      await registrarDebitoCliente(id, valor, descDebito.trim() || 'Compra marcada')
      toast.success('Marcado lançado no cliente.')
      setDialogDebito(false)
      setValorDebito('')
      setDescDebito('')
    } catch {
      toast.error('Erro ao lançar marcado.')
    } finally {
      setRegistrandoDebito(false)
    }
  }

  async function handleCreditoManual() {
    const valor = parseFloat(valorCredito.replace(',', '.'))
    if (!valor || valor <= 0) {
      toast.error('Informe um valor válido')
      return
    }
    setRegistrandoCredito(true)
    try {
      await registrarCreditoCliente(id, valor, descCredito.trim() || 'Crédito')
      toast.success('Crédito lançado no cliente.')
      setDialogCredito(false)
      setValorCredito('')
      setDescCredito('')
    } catch {
      toast.error('Erro ao lançar crédito.')
    } finally {
      setRegistrandoCredito(false)
    }
  }

  async function handleSalvarSaldo() {
    const valor = parseFloat(novoSaldo.replace(',', '.'))
    if (isNaN(valor) || valor < 0) {
      toast.error('Informe um valor válido')
      return
    }
    setSalvandoSaldo(true)
    try {
      await atualizarSaldoCliente(id, valor)
      toast.success('Saldo atualizado!')
      setEditandoSaldo(false)
    } catch {
      toast.error('Erro ao atualizar saldo.')
    } finally {
      setSalvandoSaldo(false)
    }
  }

  function msgComprovante(): string {
    if (!cliente) return ''
    const nomeFirst = cliente.nome.split(' ')[0]
    const dataFmt = comprovanteData.toLocaleDateString('pt-BR')
    const horaFmt = comprovanteData.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })
    const linhas = [
      `🧾 *Comprovante de Pagamento*`,
      `Ricardo Augusto Semijóias`,
      ``,
      `👤 Cliente: ${cliente.nome}`,
      `💳 Forma: ${comprovanteDesc}`,
      `💰 Valor pago: *${formatarMoeda(comprovanteValor)}*`,
      `📅 Data: ${dataFmt} às ${horaFmt}`,
      comprovanteRestante < 0
        ? `💙 Crédito disponível: ${formatarMoeda(Math.abs(comprovanteRestante))}`
        : comprovanteRestante > 0
          ? `⚠️ Saldo restante: ${formatarMoeda(comprovanteRestante)}`
          : `✅ Débito quitado!`,
      ``,
      `Obrigada, ${nomeFirst}! 💛`,
    ]
    return linhas.join('\n')
  }

  async function handleSalvarNome() {
    if (!novoNome.trim()) return
    setSalvandoNome(true)
    try {
      await atualizarCliente(id, { nome: novoNome.trim() })
      toast.success('Nome atualizado!')
      setEditandoNome(false)
    } catch {
      toast.error('Erro ao atualizar nome.')
    } finally {
      setSalvandoNome(false)
    }
  }

  async function handleSalvarObs() {
    setSalvandoObs(true)
    try {
      await atualizarCliente(id, { observacoes: novaObs.trim() || undefined })
      toast.success('Observações salvas!')
      setEditandoObs(false)
    } catch {
      toast.error('Erro ao salvar observações.')
    } finally {
      setSalvandoObs(false)
    }
  }

  async function handleToggleVip() {
    if (!cliente) return
    setSalvandoVip(true)
    try {
      await atualizarCliente(id, { vip: !cliente.vip })
      toast.success(cliente.vip ? 'VIP removido' : 'Cliente marcado como VIP!')
    } catch {
      toast.error('Erro ao atualizar status VIP.')
    } finally {
      setSalvandoVip(false)
    }
  }

  function abrirDialogMsg(titulo: string, texto: string) {
    setDialogMsgTitulo(titulo)
    setDialogMsgTexto(texto)
    setDialogMsg(true)
  }

  function enviarWhatsapp() {
    if (!cliente) return
    window.open(whatsappLink(cliente.telefone, dialogMsgTexto), '_blank')
    setDialogMsg(false)
  }

  function abrirEdicao() {
    if (!cliente) return
    setEditNome(cliente.nome)
    setEditTelefone(cliente.telefone)
    setEditEmail(cliente.email ?? '')
    setEditAniversario(cliente.aniversario ?? '')
    setEditObs(cliente.observacoes ?? '')
    setDialogEditar(true)
  }

  async function handleSalvarEdicao() {
    if (!editNome.trim() || !editTelefone.trim()) return
    setSalvandoEdicao(true)
    try {
      await atualizarCliente(id, {
        nome: editNome.trim(),
        telefone: editTelefone.trim(),
        email: editEmail.trim() || undefined,
        aniversario: editAniversario.trim() || undefined,
        observacoes: editObs.trim() || undefined,
      })
      toast.success('Cliente atualizado!')
      setDialogEditar(false)
    } catch {
      toast.error('Erro ao salvar. Tente novamente.')
    } finally {
      setSalvandoEdicao(false)
    }
  }

  async function handleDeletar() {
    setDeletando(true)
    try {
      await deletarCliente(id)
      toast.success('Cliente removido.')
      router.push('/clientes')
    } catch {
      toast.error('Erro ao remover cliente.')
      setDeletando(false)
    }
  }

  async function handleCriarVoucher() {
    if (!cliente) return
    const desconto = parseFloat(descontoVoucher)
    if (!desconto || desconto <= 0 || desconto > 100) {
      toast.error('Informe um desconto entre 1 e 100%')
      return
    }
    setCriandoVoucher(true)
    try {
      const agora = Timestamp.now()
      const expiracao = calcularExpiracao(tipoVoucher)
      await criarVoucher({
        clienteId: id,
        clienteNome: cliente.nome,
        tipo: tipoVoucher,
        desconto,
        codigo: gerarCodigo(cliente.nome, tipoVoucher),
        dataEmissao: agora,
        dataExpiracao: Timestamp.fromDate(expiracao),
        usado: false,
      })
      toast.success('Voucher criado!')
      setDialogVoucher(false)
    } catch {
      toast.error('Erro ao criar voucher.')
    } finally {
      setCriandoVoucher(false)
    }
  }

  async function handleDarBaixa(voucherId: string) {
    setDandoBaixa(voucherId)
    try {
      await marcarUsado(voucherId)
      toast.success('Voucher marcado como usado!')
    } catch {
      toast.error('Erro ao dar baixa no voucher.')
    } finally {
      setDandoBaixa(null)
    }
  }

  function whatsappVoucher(v: Voucher): string {
    if (!cliente) return '#'
    const nomeFirst = cliente.nome.split(' ')[0]
    const expira = v.dataExpiracao.toDate().toLocaleDateString('pt-BR')
    const msg = `Olá ${nomeFirst}! 🎉 Aqui está seu voucher exclusivo da Ricardo Augusto Semijóias:\n\n🏷️ Código: *${v.codigo}*\n💰 Desconto: *${v.desconto}%* na sua próxima compra\n📅 Válido até: ${expira}\n\nApresente este código na loja para usar seu desconto. Te esperamos! ✨`
    const numero = cliente.telefone.replace(/\D/g, '')
    const com55 = numero.startsWith('55') ? numero : `55${numero}`
    return `https://wa.me/${com55}?text=${encodeURIComponent(msg)}`
  }

  if (carregando) {
    return (
      <div className="max-w-2xl mx-auto space-y-6">
        <div className="flex items-center gap-3">
          <Link href="/clientes" className={buttonVariants({ variant: 'outline', size: 'icon' })}>
            <ArrowLeft className="w-4 h-4" />
          </Link>
          <div className="h-7 bg-gray-200 rounded w-40 animate-pulse" />
        </div>
        <SkeletonDetail />
      </div>
    )
  }

  if (naoEncontrado || !cliente) {
    return (
      <div className="max-w-2xl mx-auto space-y-6">
        <div className="flex items-center gap-3">
          <Link href="/clientes" className={buttonVariants({ variant: 'outline', size: 'icon' })}>
            <ArrowLeft className="w-4 h-4" />
          </Link>
          <h1 className="text-xl font-bold text-gray-900">Cliente não encontrado</h1>
        </div>
        <Card>
          <CardContent className="py-16 text-center text-gray-400">
            <AlertCircle className="w-12 h-12 mx-auto mb-3 opacity-30" />
            <p className="text-base font-medium text-gray-500">Este cliente não existe ou foi removido.</p>
            <Link href="/clientes" className={buttonVariants({ variant: 'outline' }) + ' mt-4'}>
              Voltar aos Clientes
            </Link>
          </CardContent>
        </Card>
      </div>
    )
  }

  const temDebito = cliente.saldo > 0
  const temCredito = cliente.saldo < 0
  const creditoDisponivel = Math.abs(cliente.saldo)
  const totalGasto = transacoes.filter((t) => t.tipo === 'compra' && t.status === 'ativa').reduce((s, t) => s + t.valor, 0)
  const totalCompras = transacoes.filter((t) => t.tipo === 'compra').length

  // WhatsApp messages
  const nomeFirst = cliente.nome.split(' ')[0]
  const msgCobranca = `Olá ${nomeFirst}! 😊 Passando para lembrar que você tem um saldo de ${formatarMoeda(cliente.saldo)} em aberto na Ricardo Augusto Semijóias. Qualquer dúvida, estamos à disposição! 💛`
  const msgAniversario = `Feliz aniversário, ${nomeFirst}! 🎂🎉 A equipe da Ricardo Augusto Semijóias deseja um dia especial cheio de alegrias! Com carinho, a nossa equipe. 💛`
  const msgPromocao = `Olá ${nomeFirst}! 😍 Temos novidades incríveis aqui na Ricardo Augusto Semijóias! Venha nos visitar e confira nossas peças especiais. Te esperamos! ✨`
  const msgOrcamento = `Olá ${nomeFirst}! Tudo bem? Gostaríamos de saber como foi sua última compra conosco. Sua opinião é muito importante para nós! 💛`

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      {/* Cabeçalho */}
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div className="flex items-center gap-3 min-w-0">
          <Link href="/clientes" className={buttonVariants({ variant: 'outline', size: 'icon' })}>
            <ArrowLeft className="w-4 h-4" />
          </Link>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h1 className="text-2xl font-bold text-gray-900 truncate">{cliente.nome}</h1>
              {cliente.vip && <Crown className="w-5 h-5 text-yellow-500 shrink-0" aria-label="Cliente VIP" />}
            </div>
          </div>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <Button variant="outline" size="sm" onClick={abrirEdicao} className="gap-2">
            <Pencil className="w-4 h-4" />
            Editar
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => setDialogDeletar(true)}
            className="gap-2 text-red-600 border-red-200 hover:bg-red-50 hover:border-red-300"
          >
            <Trash2 className="w-4 h-4" />
            Excluir
          </Button>
          <Link
            href={`/vendas/nova?forma=marcado&clienteId=${id}`}
            className={buttonVariants({ variant: 'outline', size: 'sm' }) + ' gap-2'}
          >
            <ShoppingBag className="w-4 h-4" />
            Adicionar Compra
          </Link>
          <Button
            variant="outline"
            size="sm"
            onClick={() => setDialogDebito(true)}
            className="gap-2 border-orange-200 text-orange-700 hover:bg-orange-50"
          >
            <BadgeDollarSign className="w-4 h-4" />
            Marcar
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => setDialogCredito(true)}
            className="gap-2 border-blue-200 text-blue-700 hover:bg-blue-50"
          >
            <CircleDollarSign className="w-4 h-4" />
            Crédito
          </Button>
          {temDebito && (
            <Button
              onClick={() => setDialogPagamento(true)}
              className="gap-2 shrink-0 bg-green-600 hover:bg-green-700"
            >
              <TrendingDown className="w-4 h-4" />
              Registrar Pagamento
            </Button>
          )}
        </div>
      </div>

      {/* Saldo */}
      {temDebito ? (
        <div className="rounded-xl bg-orange-50 border border-orange-200 px-5 py-4">
          {editandoSaldo ? (
            <div className="space-y-2">
              <p className="text-sm text-orange-600 font-medium">Editar saldo devedor</p>
              <div className="flex items-center gap-2">
                <div className="relative flex-1">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500 text-sm font-medium">R$</span>
                  <Input
                    type="number"
                    inputMode="decimal"
                    step="0.01"
                    min="0"
                    value={novoSaldo}
                    onChange={(e) => setNovoSaldo(e.target.value)}
                    className="pl-9 h-10"
                    autoFocus
                  />
                </div>
                <Button size="sm" onClick={handleSalvarSaldo} disabled={salvandoSaldo} className="gap-1 bg-orange-600 hover:bg-orange-700">
                  {salvandoSaldo ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Check className="w-3.5 h-3.5" />}
                  Salvar
                </Button>
                <Button size="sm" variant="outline" onClick={() => setEditandoSaldo(false)}>
                  <X className="w-3.5 h-3.5" />
                </Button>
              </div>
            </div>
          ) : (
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-orange-600 font-medium">Saldo devedor</p>
                <p className="text-3xl font-bold text-orange-800 mt-0.5">{formatarMoeda(cliente.saldo)}</p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => { setNovoSaldo(cliente.saldo.toFixed(2)); setEditandoSaldo(true) }}
                  className="text-orange-400 hover:text-orange-600 transition-colors"
                  title="Editar valor devedor"
                >
                  <Pencil className="w-4 h-4" />
                </button>
                <AlertCircle className="w-10 h-10 text-orange-400 opacity-60" />
              </div>
            </div>
          )}
        </div>
      ) : temCredito ? (
        <div className="rounded-xl bg-blue-50 border border-blue-200 px-5 py-3 flex items-center gap-3">
          <CircleDollarSign className="w-5 h-5 text-blue-600" />
          <div>
            <p className="text-sm text-blue-700 font-medium">Cliente com crédito disponível</p>
            <p className="text-2xl font-bold text-blue-800 mt-0.5">{formatarMoeda(creditoDisponivel)}</p>
          </div>
        </div>
      ) : (
        <div className="rounded-xl bg-green-50 border border-green-200 px-5 py-3 flex items-center gap-3">
          <TrendingDown className="w-5 h-5 text-green-600" />
          <p className="text-sm text-green-700 font-medium">Cliente sem débitos em aberto</p>
        </div>
      )}

      {/* KPIs do cliente */}
      <div className="grid grid-cols-2 gap-4">
        <Card>
          <CardContent className="pt-4">
            <div className="flex items-center gap-2 text-gray-500 mb-1">
              <ShoppingBag className="w-3.5 h-3.5" />
              <p className="text-xs">Total Comprado</p>
            </div>
            <p className="text-xl font-bold text-gray-900">{formatarMoeda(totalGasto)}</p>
            <p className="text-xs text-gray-400 mt-0.5">{totalCompras} compra{totalCompras !== 1 ? 's' : ''} no total</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4">
            <div className="flex items-center gap-2 text-gray-500 mb-1">
              <Star className="w-3.5 h-3.5" />
              <p className="text-xs">Ticket Médio</p>
            </div>
            <p className="text-xl font-bold text-gray-900">
              {totalCompras > 0 ? formatarMoeda(totalGasto / totalCompras) : '—'}
            </p>
            <p className="text-xs text-gray-400 mt-0.5">por compra</p>
          </CardContent>
        </Card>
      </div>

      {/* Ações Rápidas */}
      <Card>
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <CardTitle className="text-base flex items-center gap-2">
              <MessageCircle className="w-4 h-4 text-green-600" />
              Ações Rápidas
            </CardTitle>
            <button
              onClick={handleToggleVip}
              disabled={salvandoVip}
              title={cliente.vip ? 'Remover VIP' : 'Marcar como VIP'}
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold border transition-colors ${
                cliente.vip
                  ? 'bg-yellow-100 text-yellow-800 border-yellow-300 hover:bg-yellow-200'
                  : 'bg-white text-gray-500 border-gray-200 hover:border-yellow-300 hover:text-yellow-700'
              }`}
            >
              {salvandoVip ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Crown className="w-3.5 h-3.5" />}
              {cliente.vip ? 'VIP' : 'Tornar VIP'}
            </button>
          </div>
        </CardHeader>
        <CardContent className="flex flex-wrap gap-2">
          {temDebito && (
            <a
              href={whatsappLink(cliente.telefone, msgCobranca)}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-full bg-orange-100 text-orange-700 border border-orange-200 px-3 py-1.5 text-xs font-medium hover:bg-orange-200 transition-colors"
            >
              <MessageCircle className="w-3.5 h-3.5" />
              Cobrar saldo
            </a>
          )}
          <button
            onClick={() => abrirDialogMsg('Felicitar aniversário 🎂', msgAniversario)}
            className="inline-flex items-center gap-1.5 rounded-full bg-pink-100 text-pink-700 border border-pink-200 px-3 py-1.5 text-xs font-medium hover:bg-pink-200 transition-colors"
          >
            <Cake className="w-3.5 h-3.5" />
            Feliz aniversário
          </button>
          <button
            onClick={() => abrirDialogMsg('Enviar promoção ✨', msgPromocao)}
            className="inline-flex items-center gap-1.5 rounded-full bg-purple-100 text-purple-700 border border-purple-200 px-3 py-1.5 text-xs font-medium hover:bg-purple-200 transition-colors"
          >
            <Star className="w-3.5 h-3.5" />
            Enviar promoção
          </button>
          <button
            onClick={() => abrirDialogMsg('Pedir feedback 💬', msgOrcamento)}
            className="inline-flex items-center gap-1.5 rounded-full bg-blue-100 text-blue-700 border border-blue-200 px-3 py-1.5 text-xs font-medium hover:bg-blue-200 transition-colors"
          >
            <MessageCircle className="w-3.5 h-3.5" />
            Pedir feedback
          </button>
          <a
            href={`https://wa.me/${cliente.telefone.replace(/\D/g, '').startsWith('55') ? '' : '55'}${cliente.telefone.replace(/\D/g, '')}`}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 rounded-full bg-green-100 text-green-700 border border-green-200 px-3 py-1.5 text-xs font-medium hover:bg-green-200 transition-colors"
          >
            <Phone className="w-3.5 h-3.5" />
            Abrir chat
          </a>
          <button
            onClick={() => {
              const hoje = new Date().toISOString().slice(0, 10)
              setCompManualValor('')
              setCompManualData(hoje)
              setCompManualDesc('')
              setDialogComprovanteManual(true)
            }}
            className="inline-flex items-center gap-1.5 rounded-full bg-teal-100 text-teal-700 border border-teal-200 px-3 py-1.5 text-xs font-medium hover:bg-teal-200 transition-colors"
          >
            <Receipt className="w-3.5 h-3.5" />
            Comprovante
          </button>
          <button
            onClick={() => setDialogVoucher(true)}
            className="inline-flex items-center gap-1.5 rounded-full bg-purple-100 text-purple-700 border border-purple-200 px-3 py-1.5 text-xs font-medium hover:bg-purple-200 transition-colors"
          >
            <Ticket className="w-3.5 h-3.5" />
            Criar Voucher
          </button>
        </CardContent>
      </Card>

      {/* Informações de contato */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">Informações</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="flex items-center gap-3">
            <Phone className="w-4 h-4 text-gray-400 shrink-0" />
            <a href={`tel:${cliente.telefone}`} className="text-sm font-medium text-blue-600 hover:underline">
              {formatarTelefone(cliente.telefone)}
            </a>
          </div>
          {cliente.email && (
            <>
              <Separator />
              <div className="flex items-center gap-3">
                <Mail className="w-4 h-4 text-gray-400 shrink-0" />
                <a href={`mailto:${cliente.email}`} className="text-sm font-medium text-blue-600 hover:underline">
                  {cliente.email}
                </a>
              </div>
            </>
          )}
          {cliente.aniversario && (
            <>
              <Separator />
              <div className="flex items-center gap-3">
                <Cake className="w-4 h-4 text-gray-400 shrink-0" />
                <span className="text-sm font-medium text-gray-700">Aniversário: {cliente.aniversario}</span>
              </div>
            </>
          )}
        </CardContent>
      </Card>

      {/* Observações */}
      <Card>
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between">
            <CardTitle className="text-base flex items-center gap-2">
              <StickyNote className="w-4 h-4" />
              Observações
            </CardTitle>
            {!editandoObs && (
              <button
                onClick={() => { setNovaObs(cliente.observacoes ?? ''); setEditandoObs(true) }}
                className="text-gray-400 hover:text-gray-600 transition-colors"
                title="Editar observações"
              >
                <Pencil className="w-4 h-4" />
              </button>
            )}
          </div>
        </CardHeader>
        <CardContent>
          {editandoObs ? (
            <div className="space-y-2">
              <Textarea
                value={novaObs}
                onChange={(e) => setNovaObs(e.target.value)}
                placeholder="Preferências, histórico, detalhes importantes..."
                className="min-h-20"
                autoFocus
              />
              <div className="flex gap-2 justify-end">
                <Button variant="outline" size="sm" onClick={() => setEditandoObs(false)}>
                  <X className="w-3.5 h-3.5" />
                </Button>
                <Button size="sm" onClick={handleSalvarObs} disabled={salvandoObs} className="gap-1">
                  {salvandoObs ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Check className="w-3.5 h-3.5" />}
                  Salvar
                </Button>
              </div>
            </div>
          ) : cliente.observacoes ? (
            <p className="text-sm text-gray-700 whitespace-pre-wrap">{cliente.observacoes}</p>
          ) : (
            <p className="text-sm text-gray-400 italic">Nenhuma observação. Clique no lápis para adicionar.</p>
          )}
        </CardContent>
      </Card>

      {/* Histórico */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">Histórico de Movimentações</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          {transacoes.length === 0 ? (
            <div className="py-12 text-center text-gray-400">
              <p className="text-sm">Nenhuma movimentação registrada</p>
            </div>
          ) : (
            <div>
              {transacoes.map((t, idx) => {
                const isDebito = t.tipo === 'compra'
                return (
                  <div
                    key={t.id}
                    className={`flex items-center justify-between px-4 py-3 ${idx !== transacoes.length - 1 ? 'border-b' : ''}`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className={`shrink-0 rounded-full p-1.5 ${isDebito ? 'bg-red-100 text-red-600' : 'bg-green-100 text-green-600'}`}>
                        {isDebito ? <TrendingUp className="w-3.5 h-3.5" /> : <TrendingDown className="w-3.5 h-3.5" />}
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-gray-800 truncate">{t.descricao}</p>
                        <p className="text-xs text-gray-400 mt-0.5">
                          {formatarDataHora(t.data.toDate())}
                          {t.vendaId && (
                            <Link href={`/vendas/${t.vendaId}`} className="ml-2 text-blue-500 hover:underline">
                              ver venda
                            </Link>
                          )}
                        </p>
                      </div>
                    </div>
                    <span className={`text-sm font-bold shrink-0 ml-4 ${isDebito ? 'text-red-600' : 'text-green-600'}`}>
                      {isDebito ? '+' : '-'} {formatarMoeda(t.valor)}
                    </span>
                  </div>
                )
              })}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Vouchers */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base flex items-center gap-2">
            <Ticket className="w-4 h-4 text-purple-600" />
            Vouchers
          </CardTitle>
        </CardHeader>
        <CardContent>
          {vouchers.length === 0 ? (
            <p className="text-sm text-gray-400 italic">Nenhum voucher emitido.</p>
          ) : (
            <div className="space-y-2">
              {vouchers.map((v) => {
                const expirado = v.dataExpiracao.toDate() < new Date()
                const ativo = !v.usado && !expirado
                return (
                  <div key={v.id} className={`rounded-lg border px-4 py-3 ${
                    v.usado ? 'border-gray-200 bg-gray-50' : expirado ? 'border-red-200 bg-red-50' : 'border-purple-200 bg-purple-50'
                  }`}>
                    <div className="flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-sm font-semibold font-mono text-gray-800">{v.codigo}</p>
                        <p className="text-xs text-gray-500 mt-0.5">
                          {v.desconto}% de desconto · vence {v.dataExpiracao.toDate().toLocaleDateString('pt-BR')}
                        </p>
                      </div>
                      <span className={`text-xs font-semibold px-2 py-0.5 rounded-full shrink-0 ${
                        v.usado ? 'bg-gray-200 text-gray-600' : expirado ? 'bg-red-100 text-red-700' : 'bg-purple-100 text-purple-700'
                      }`}>
                        {v.usado ? 'Usado' : expirado ? 'Expirado' : 'Ativo'}
                      </span>
                    </div>
                    {ativo && (
                      <div className="flex gap-2 mt-2.5">
                        <a
                          href={whatsappVoucher(v)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 rounded-md border border-green-300 bg-green-50 px-3 py-1.5 text-xs font-medium text-green-800 hover:bg-green-100 transition-colors"
                        >
                          <MessageCircle className="w-3.5 h-3.5" />
                          Enviar no WhatsApp
                        </a>
                        <button
                          onClick={() => handleDarBaixa(v.id)}
                          disabled={dandoBaixa === v.id}
                          className="inline-flex items-center gap-1.5 rounded-md border border-purple-300 bg-white px-3 py-1.5 text-xs font-medium text-purple-700 hover:bg-purple-50 transition-colors disabled:opacity-50"
                        >
                          {dandoBaixa === v.id
                            ? <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            : <Check className="w-3.5 h-3.5" />}
                          Dar baixa
                        </button>
                      </div>
                    )}
                  </div>
                )
              })}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Dialog mensagem editável */}
      <AlertDialog open={dialogMsg} onOpenChange={setDialogMsg}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{dialogMsgTitulo}</AlertDialogTitle>
            <AlertDialogDescription>Edite a mensagem antes de enviar pelo WhatsApp.</AlertDialogDescription>
          </AlertDialogHeader>
          <Textarea
            value={dialogMsgTexto}
            onChange={(e) => setDialogMsgTexto(e.target.value)}
            className="min-h-32 text-sm"
            autoFocus
          />
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={enviarWhatsapp} disabled={!dialogMsgTexto.trim()} className="gap-2 bg-green-600 hover:bg-green-700">
              <MessageCircle className="w-4 h-4" />
              Abrir WhatsApp
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Dialog editar cliente */}
      <AlertDialog open={dialogEditar} onOpenChange={setDialogEditar}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Editar Cliente</AlertDialogTitle>
            <AlertDialogDescription>Atualize os dados de {cliente.nome}</AlertDialogDescription>
          </AlertDialogHeader>
          <div className="space-y-3">
            <div className="space-y-1.5">
              <Label htmlFor="edit-nome">Nome <span className="text-red-500">*</span></Label>
              <Input id="edit-nome" value={editNome} onChange={(e) => setEditNome(e.target.value)} autoFocus />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="edit-tel">Telefone <span className="text-red-500">*</span></Label>
              <Input id="edit-tel" value={editTelefone} onChange={(e) => setEditTelefone(e.target.value)} placeholder="(99) 99999-9999" />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="edit-email">E-mail <span className="text-gray-400 font-normal text-xs">(opcional)</span></Label>
              <Input id="edit-email" type="email" value={editEmail} onChange={(e) => setEditEmail(e.target.value)} placeholder="email@exemplo.com" />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="edit-aniv">Aniversário <span className="text-gray-400 font-normal text-xs">(DD/MM — opcional)</span></Label>
              <Input id="edit-aniv" value={editAniversario} onChange={(e) => setEditAniversario(e.target.value)} placeholder="15/03" maxLength={5} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="edit-obs">Observações <span className="text-gray-400 font-normal text-xs">(opcional)</span></Label>
              <Textarea id="edit-obs" value={editObs} onChange={(e) => setEditObs(e.target.value)} placeholder="Preferências, histórico..." className="min-h-16" />
            </div>
          </div>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={handleSalvarEdicao} disabled={salvandoEdicao || !editNome.trim() || !editTelefone.trim()} className="gap-2">
              {salvandoEdicao && <Loader2 className="w-4 h-4 animate-spin" />}
              {salvandoEdicao ? 'Salvando...' : 'Salvar'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Dialog confirmar exclusão */}
      <AlertDialog open={dialogDeletar} onOpenChange={setDialogDeletar}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Excluir cliente?</AlertDialogTitle>
            <AlertDialogDescription>
              Tem certeza que deseja excluir <strong>{cliente.nome}</strong>? Esta ação não pode ser desfeita. O histórico de transações permanecerá no sistema.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={handleDeletar} disabled={deletando} className="gap-2 bg-red-600 hover:bg-red-700">
              {deletando && <Loader2 className="w-4 h-4 animate-spin" />}
              {deletando ? 'Excluindo...' : 'Excluir'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Dialog criar voucher */}
      <AlertDialog open={dialogVoucher} onOpenChange={setDialogVoucher}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Criar Voucher</AlertDialogTitle>
            <AlertDialogDescription>
              Emitir voucher de desconto para <strong>{cliente.nome}</strong>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <div className="space-y-4">
            <div className="space-y-1.5">
              <Label>Tipo do voucher</Label>
              <div className="flex flex-col gap-2">
                {([
                  { value: 'aniversario_pre', label: 'Aniversário — antecipado (expira em 15 dias)' },
                  { value: 'aniversario_dia', label: 'Aniversário — no dia (expira em 5 dias)' },
                  { value: 'promocional', label: 'Promocional (expira em 30 dias)' },
                ] as { value: TipoVoucher; label: string }[]).map((opt) => (
                  <label key={opt.value} className={`flex items-center gap-3 rounded-lg border px-3 py-2.5 cursor-pointer transition-colors ${
                    tipoVoucher === opt.value ? 'border-purple-400 bg-purple-50' : 'border-gray-200 hover:border-purple-200'
                  }`}>
                    <input
                      type="radio"
                      name="tipo-voucher"
                      value={opt.value}
                      checked={tipoVoucher === opt.value}
                      onChange={() => setTipoVoucher(opt.value)}
                      className="accent-purple-600"
                    />
                    <span className="text-sm text-gray-700">{opt.label}</span>
                  </label>
                ))}
              </div>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="desconto-voucher">Desconto (%)</Label>
              <Input
                id="desconto-voucher"
                type="number"
                min="1"
                max="100"
                value={descontoVoucher}
                onChange={(e) => setDescontoVoucher(e.target.value)}
                placeholder="Ex: 10"
                className="h-10"
              />
            </div>
            {cliente.nome && descontoVoucher && (
              <div className="rounded-lg border border-dashed border-purple-300 bg-purple-50 px-4 py-3">
                <p className="text-xs text-purple-600 font-medium mb-1">Código gerado:</p>
                <p className="font-mono text-sm font-bold text-purple-800">{gerarCodigo(cliente.nome, tipoVoucher)}</p>
                <p className="text-xs text-purple-600 mt-1">
                  {parseFloat(descontoVoucher) > 0 && `${descontoVoucher}% de desconto · `}
                  Expira em {calcularExpiracao(tipoVoucher).toLocaleDateString('pt-BR')}
                </p>
              </div>
            )}
          </div>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleCriarVoucher}
              disabled={criandoVoucher}
              className="gap-2 bg-purple-600 hover:bg-purple-700"
            >
              {criandoVoucher && <Loader2 className="w-4 h-4 animate-spin" />}
              {criandoVoucher ? 'Criando...' : 'Criar Voucher'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Dialog comprovante */}
      <AlertDialog open={dialogComprovante} onOpenChange={setDialogComprovante}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Comprovante de Pagamento</AlertDialogTitle>
            <AlertDialogDescription>Pagamento registrado com sucesso. Envie o comprovante pelo WhatsApp.</AlertDialogDescription>
          </AlertDialogHeader>
          <div className="rounded-xl border-2 border-dashed border-green-300 bg-green-50 px-5 py-4 space-y-3">
            <div className="text-center border-b border-green-200 pb-3">
              <p className="text-xs text-green-600 font-medium uppercase tracking-wide">Ricardo Augusto Semijóias</p>
              <p className="text-base font-bold text-gray-800 mt-0.5">Comprovante de Pagamento</p>
            </div>
            <div className="space-y-1.5 text-sm">
              <div className="flex justify-between">
                <span className="text-gray-500">Cliente</span>
                <span className="font-medium text-gray-800">{cliente.nome}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-500">Forma</span>
                <span className="font-medium text-gray-800">{comprovanteDesc}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-500">Valor pago</span>
                <span className="font-bold text-green-700">{formatarMoeda(comprovanteValor)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-500">Data</span>
                <span className="font-medium text-gray-800">
                  {comprovanteData.toLocaleDateString('pt-BR')} às {comprovanteData.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}
                </span>
              </div>
              <div className="flex justify-between border-t border-green-200 pt-1.5 mt-1.5">
                <span className="text-gray-500">{comprovanteRestante < 0 ? 'Crédito' : 'Saldo restante'}</span>
                <span className={`font-bold ${comprovanteRestante <= 0 ? 'text-green-700' : 'text-orange-700'}`}>
                  {comprovanteRestante < 0
                    ? formatarMoeda(Math.abs(comprovanteRestante))
                    : comprovanteRestante === 0 ? 'Quitado ✓' : formatarMoeda(comprovanteRestante)}
                </span>
              </div>
            </div>
          </div>
          <AlertDialogFooter className="flex-col sm:flex-row gap-2">
            <AlertDialogCancel>Fechar</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                if (!cliente) return
                const msg = msgComprovante()
                const numero = cliente.telefone.replace(/\D/g, '')
                const com55 = numero.startsWith('55') ? numero : `55${numero}`
                window.open(`https://wa.me/${com55}?text=${encodeURIComponent(msg)}`, '_blank')
                setDialogComprovante(false)
              }}
              className="gap-2 bg-green-600 hover:bg-green-700"
            >
              <MessageCircle className="w-4 h-4" />
              Enviar comprovante no WhatsApp
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Dialog comprovante manual (Ações Rápidas) */}
      <AlertDialog open={dialogComprovanteManual} onOpenChange={setDialogComprovanteManual}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle className="flex items-center gap-2">
              <Receipt className="w-4 h-4 text-teal-600" />
              Gerar Comprovante
            </AlertDialogTitle>
            <AlertDialogDescription>
              Preencha os dados e envie o comprovante para <strong>{cliente.nome}</strong>.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <div className="space-y-3">
            <div className="space-y-1.5">
              <Label htmlFor="comp-valor">Valor pago (R$) <span className="text-red-500">*</span></Label>
              <div className="relative">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500 text-sm font-medium">R$</span>
                <Input
                  id="comp-valor"
                  type="number"
                  inputMode="decimal"
                  step="0.01"
                  min="0.01"
                  value={compManualValor}
                  onChange={(e) => setCompManualValor(e.target.value)}
                  placeholder="0,00"
                  className="h-10 pl-9"
                  autoFocus
                />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="comp-data">Data do pagamento <span className="text-red-500">*</span></Label>
              <Input
                id="comp-data"
                type="date"
                value={compManualData}
                onChange={(e) => setCompManualData(e.target.value)}
                className="h-10"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="comp-desc">Forma de pagamento <span className="text-gray-400 font-normal text-xs">(opcional)</span></Label>
              <Input
                id="comp-desc"
                value={compManualDesc}
                onChange={(e) => setCompManualDesc(e.target.value)}
                placeholder="Ex: Pix, dinheiro, cartão..."
                className="h-10"
              />
            </div>
            {(() => {
              const v = parseFloat(compManualValor.replace(',', '.'))
              if (!v || v <= 0) return null
              const restante = cliente.saldo - v
              return (
                <div className="rounded-xl border-2 border-dashed border-teal-300 bg-teal-50 px-4 py-3 space-y-2">
                  <div className="text-center border-b border-teal-200 pb-2">
                    <p className="text-[10px] text-teal-600 font-semibold uppercase tracking-wide">Ricardo Augusto Semijóias</p>
                    <p className="text-sm font-bold text-gray-800">Comprovante de Pagamento</p>
                  </div>
                  <div className="space-y-1 text-xs">
                    <div className="flex justify-between">
                      <span className="text-gray-500">Cliente</span>
                      <span className="font-medium text-gray-800">{cliente.nome}</span>
                    </div>
                    {compManualDesc && (
                      <div className="flex justify-between">
                        <span className="text-gray-500">Forma</span>
                        <span className="font-medium text-gray-800">{compManualDesc}</span>
                      </div>
                    )}
                    <div className="flex justify-between">
                      <span className="text-gray-500">Valor pago</span>
                      <span className="font-bold text-green-700">{formatarMoeda(v)}</span>
                    </div>
                    {compManualData && (
                      <div className="flex justify-between">
                        <span className="text-gray-500">Data</span>
                        <span className="font-medium text-gray-800">
                          {new Date(compManualData + 'T12:00:00').toLocaleDateString('pt-BR')}
                        </span>
                      </div>
                    )}
                    <div className="flex justify-between border-t border-teal-200 pt-1 mt-1">
                      <span className="text-gray-500">Saldo restante</span>
                      <span className={`font-bold ${restante <= 0 ? 'text-green-700' : 'text-orange-700'}`}>
                        {restante < 0 ? `Crédito ${formatarMoeda(Math.abs(restante))}` : restante === 0 ? 'Quitado ✓' : formatarMoeda(restante)}
                      </span>
                    </div>
                  </div>
                </div>
              )
            })()}
          </div>
          <AlertDialogFooter className="flex-col sm:flex-row gap-2">
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              disabled={!compManualValor || parseFloat(compManualValor) <= 0 || !compManualData}
              onClick={() => {
                const v = parseFloat(compManualValor.replace(',', '.'))
                const restante = cliente.saldo - v
                const dataFmt = new Date(compManualData + 'T12:00:00').toLocaleDateString('pt-BR')
                const nomeFirst = cliente.nome.split(' ')[0]
                const linhas = [
                  `🧾 *Comprovante de Pagamento*`,
                  `Ricardo Augusto Semijóias`,
                  ``,
                  `👤 Cliente: ${cliente.nome}`,
                  compManualDesc ? `💳 Forma: ${compManualDesc}` : null,
                  `💰 Valor pago: *${formatarMoeda(v)}*`,
                  `📅 Data: ${dataFmt}`,
                  restante < 0
                    ? `💙 Crédito disponível: ${formatarMoeda(Math.abs(restante))}`
                    : restante > 0
                      ? `⚠️ Saldo restante: ${formatarMoeda(restante)}`
                      : `✅ Débito quitado!`,
                  ``,
                  `Obrigada, ${nomeFirst}! 💛`,
                ].filter(Boolean).join('\n')
                const numero = cliente.telefone.replace(/\D/g, '')
                const com55 = numero.startsWith('55') ? numero : `55${numero}`
                window.open(`https://wa.me/${com55}?text=${encodeURIComponent(linhas)}`, '_blank')
                setDialogComprovanteManual(false)
              }}
              className="gap-2 bg-teal-600 hover:bg-teal-700"
            >
              <MessageCircle className="w-4 h-4" />
              Enviar no WhatsApp
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Dialog pagamento */}
      <AlertDialog open={dialogPagamento} onOpenChange={setDialogPagamento}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Registrar Pagamento</AlertDialogTitle>
            <AlertDialogDescription>
              Saldo devedor de <strong>{cliente.nome}</strong>:{' '}
              <strong className="text-orange-700">{formatarMoeda(cliente.saldo)}</strong>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <div className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="valor-pagamento">
                Valor pago (R$) <span className="text-red-500">*</span>
              </Label>
              <div className="relative">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500 text-sm font-medium">R$</span>
                <Input
                  id="valor-pagamento"
                  type="number"
                  inputMode="decimal"
                  step="0.01"
                  min="0.01"
                  value={valorPagamento}
                  onChange={(e) => { setValorPagamento(e.target.value); setErroPagamento('') }}
                  placeholder="0,00"
                  className="h-10 pl-9"
                  autoFocus
                  aria-invalid={!!erroPagamento}
                />
              </div>
              {erroPagamento && (
                <p className="text-sm text-red-600 flex items-center gap-1">
                  <AlertCircle className="w-3.5 h-3.5" />{erroPagamento}
                </p>
              )}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="desc-pagamento">
                Descrição <span className="text-gray-400 font-normal text-xs">(opcional)</span>
              </Label>
              <Input
                id="desc-pagamento"
                value={descPagamento}
                onChange={(e) => setDescPagamento(e.target.value)}
                placeholder="Ex: Pix, dinheiro..."
                className="h-10"
              />
            </div>
            {(() => {
              const v = parseFloat(valorPagamento.replace(',', '.'))
              if (!v || v <= 0) return null
              const restante = cliente.saldo - v
              return (
                <div className={`rounded-lg border px-4 py-3 ${restante <= 0 ? 'border-green-300 bg-green-50' : 'border-orange-200 bg-orange-50'}`}>
                  {restante < 0 ? (
                    <>
                      <p className="text-xs text-blue-600 font-medium">Crédito após pagamento</p>
                      <p className="text-lg font-bold text-blue-800">{formatarMoeda(Math.abs(restante))}</p>
                    </>
                  ) : restante === 0 ? (
                    <p className="text-sm text-green-700 font-medium">Débito será quitado integralmente</p>
                  ) : (
                    <>
                      <p className="text-xs text-orange-600 font-medium">Saldo restante após pagamento</p>
                      <p className="text-lg font-bold text-orange-800">{formatarMoeda(restante)}</p>
                    </>
                  )}
                </div>
              )
            })()}
          </div>
          <AlertDialogFooter>
            <AlertDialogCancel onClick={() => { setValorPagamento(''); setDescPagamento(''); setErroPagamento('') }}>
              Cancelar
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={handlePagamento}
              disabled={registrando}
              className="gap-2 bg-green-600 hover:bg-green-700"
            >
              {registrando && <Loader2 className="w-4 h-4 animate-spin" />}
              {registrando ? 'Registrando...' : 'Confirmar Pagamento'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Dialog débito manual */}
      <AlertDialog open={dialogDebito} onOpenChange={setDialogDebito}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Lançar Marcado</AlertDialogTitle>
            <AlertDialogDescription>
              Adicione um valor que {cliente.nome} ficou de pagar depois.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <div className="space-y-3">
            <div className="space-y-1.5">
              <Label htmlFor="valor-debito">Valor marcado (R$)</Label>
              <div className="relative">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500 text-sm font-medium">R$</span>
                <Input
                  id="valor-debito"
                  type="number"
                  inputMode="decimal"
                  step="0.01"
                  min="0.01"
                  value={valorDebito}
                  onChange={(e) => setValorDebito(e.target.value)}
                  placeholder="0,00"
                  className="h-10 pl-9"
                  autoFocus
                />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="desc-debito">Descrição</Label>
              <Input
                id="desc-debito"
                value={descDebito}
                onChange={(e) => setDescDebito(e.target.value)}
                placeholder="Ex: peça marcada para pagar depois"
                className="h-10"
              />
            </div>
          </div>
          <AlertDialogFooter>
            <AlertDialogCancel onClick={() => { setValorDebito(''); setDescDebito('') }}>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDebitoManual}
              disabled={registrandoDebito || !valorDebito || parseFloat(valorDebito) <= 0}
              className="gap-2 bg-orange-600 hover:bg-orange-700"
            >
              {registrandoDebito && <Loader2 className="w-4 h-4 animate-spin" />}
              {registrandoDebito ? 'Lançando...' : 'Lançar Marcado'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Dialog crédito manual */}
      <AlertDialog open={dialogCredito} onOpenChange={setDialogCredito}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Lançar Crédito</AlertDialogTitle>
            <AlertDialogDescription>
              Use quando a cliente pagou a mais ou trocou por uma peça mais barata.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <div className="space-y-3">
            <div className="space-y-1.5">
              <Label htmlFor="valor-credito">Valor do crédito (R$)</Label>
              <div className="relative">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500 text-sm font-medium">R$</span>
                <Input
                  id="valor-credito"
                  type="number"
                  inputMode="decimal"
                  step="0.01"
                  min="0.01"
                  value={valorCredito}
                  onChange={(e) => setValorCredito(e.target.value)}
                  placeholder="0,00"
                  className="h-10 pl-9"
                  autoFocus
                />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="desc-credito">Descrição</Label>
              <Input
                id="desc-credito"
                value={descCredito}
                onChange={(e) => setDescCredito(e.target.value)}
                placeholder="Ex: pagamento a mais, troca por peça mais barata"
                className="h-10"
              />
            </div>
            {(() => {
              const valor = parseFloat(valorCredito.replace(',', '.'))
              if (!valor || valor <= 0) return null
              const novoSaldo = cliente.saldo - valor
              return (
                <div className="rounded-lg border border-blue-200 bg-blue-50 px-4 py-3">
                  <p className="text-xs text-blue-600 font-medium">Depois do lançamento</p>
                  <p className="text-lg font-bold text-blue-800">
                    {novoSaldo < 0 ? `Crédito ${formatarMoeda(Math.abs(novoSaldo))}` : `Saldo ${formatarMoeda(novoSaldo)}`}
                  </p>
                </div>
              )
            })()}
          </div>
          <AlertDialogFooter>
            <AlertDialogCancel onClick={() => { setValorCredito(''); setDescCredito('') }}>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleCreditoManual}
              disabled={registrandoCredito || !valorCredito || parseFloat(valorCredito) <= 0}
              className="gap-2 bg-blue-600 hover:bg-blue-700"
            >
              {registrandoCredito && <Loader2 className="w-4 h-4 animate-spin" />}
              {registrandoCredito ? 'Lançando...' : 'Lançar Crédito'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
