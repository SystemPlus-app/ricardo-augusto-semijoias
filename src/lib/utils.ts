import { clsx, type ClassValue } from 'clsx'
import { twMerge } from 'tailwind-merge'

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

export function formatarMoeda(valor: number): string {
  return valor.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
}

export function formatarData(data: Date): string {
  return data.toLocaleDateString('pt-BR')
}

export function formatarDataHora(data: Date): string {
  return data.toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })
}

export function formatarTelefone(telefone: string): string {
  const nums = telefone.replace(/\D/g, '')
  if (nums.length === 11) {
    return `(${nums.slice(0,2)}) ${nums.slice(2,7)}-${nums.slice(7)}`
  }
  if (nums.length === 10) {
    return `(${nums.slice(0,2)}) ${nums.slice(2,6)}-${nums.slice(6)}`
  }
  return telefone
}

export function labelFormaPagamento(tipo: string): string {
  const labels: Record<string, string> = {
    dinheiro: 'Dinheiro',
    getnet: 'Getnet',
    rede: 'Rede',
    pixnet: 'Pixnet',
    cielo: 'Cielo',
    getnet_recebido: 'Getnet Recebido',
    rede_recebido: 'Rede Recebido',
    pixnet_recebido: 'Pixnet Recebido',
    cielo_recebido: 'Cielo Recebido',
    cartao: 'Cartão',  // legado
    pix: 'Pix',
    marcado: 'Marcar',
  }
  return labels[tipo] ?? tipo
}

export function isMaquininha(tipo: string): boolean {
  return tipo === 'getnet' || tipo === 'rede' || tipo === 'cielo'
}

// Formas que têm taxa (valorLiquido diferente do valor bruto) — legado
export function temTaxa(tipo: string): boolean {
  return tipo === 'getnet' || tipo === 'rede' || tipo === 'pixnet' || tipo === 'cielo'
}

// Formas que contam no total do dia (caixa recebido)
export function contaNoTotalDia(tipo: string): boolean {
  return (
    tipo === 'dinheiro' ||
    tipo === 'getnet_recebido' ||
    tipo === 'rede_recebido' ||
    tipo === 'pixnet_recebido' ||
    tipo === 'cielo_recebido' ||
    tipo === 'pix'
  )
}

// Formas apenas de controle — não contam no total do dia nem na validação da venda
export function apenasControle(tipo: string): boolean {
  return tipo === 'getnet' || tipo === 'rede' || tipo === 'pixnet' || tipo === 'cielo'
}
// Returns days until next birthday (0 = today, negative = already passed this year)
export function diasParaAniversario(aniversario: string): number {
  const [dia, mes] = aniversario.split('/').map(Number)
  const hoje = new Date()
  hoje.setHours(0, 0, 0, 0)
  const anoAtual = hoje.getFullYear()
  let proximo = new Date(anoAtual, mes - 1, dia)
  proximo.setHours(0, 0, 0, 0)
  if (proximo < hoje) proximo = new Date(anoAtual + 1, mes - 1, dia)
  return Math.round((proximo.getTime() - hoje.getTime()) / (1000 * 60 * 60 * 24))
}
