'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { ArrowLeft, Loader2, AlertCircle } from 'lucide-react'
import { toast } from 'sonner'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button, buttonVariants } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { criarCliente } from '@/lib/services/clientes'

export default function NovoClientePage() {
  const router = useRouter()

  const [nome, setNome] = useState('')
  const [telefone, setTelefone] = useState('')
  const [email, setEmail] = useState('')
  const [aniversario, setAniversario] = useState('')
  const [erros, setErros] = useState<Record<string, string>>({})
  const [salvando, setSalvando] = useState(false)

  function formatarTelefoneInput(valor: string): string {
    const nums = valor.replace(/\D/g, '').slice(0, 11)
    if (nums.length <= 10) {
      return nums
        .replace(/^(\d{2})(\d)/, '($1) $2')
        .replace(/(\d{4})(\d)/, '$1-$2')
    }
    return nums
      .replace(/^(\d{2})(\d)/, '($1) $2')
      .replace(/(\d{5})(\d)/, '$1-$2')
  }

  function validar(): boolean {
    const novosErros: Record<string, string> = {}
    if (!nome.trim()) novosErros.nome = 'Informe o nome do cliente'
    const nums = telefone.replace(/\D/g, '')
    if (!nums) {
      novosErros.telefone = 'Informe o telefone'
    } else if (nums.length < 10 || nums.length > 11) {
      novosErros.telefone = 'Telefone inválido (10 ou 11 dígitos)'
    }
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      novosErros.email = 'E-mail inválido'
    }
    if (aniversario && !/^\d{2}\/\d{2}$/.test(aniversario)) {
      novosErros.aniversario = 'Use o formato DD/MM'
    }
    setErros(novosErros)
    return Object.keys(novosErros).length === 0
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!validar()) return
    setSalvando(true)
    try {
      const id = await criarCliente({
        nome: nome.trim(),
        telefone: telefone.replace(/\D/g, ''),
        ...(email.trim() ? { email: email.trim() } : {}),
        ...(aniversario.trim() ? { aniversario: aniversario.trim() } : {}),
      })
      toast.success('Cliente cadastrado com sucesso!')
      router.push(`/clientes/${id}`)
    } catch (erro) {
      console.error('Erro ao cadastrar cliente:', erro)
      toast.error('Erro ao cadastrar cliente. Tente novamente.')
    } finally {
      setSalvando(false)
    }
  }

  return (
    <div className="max-w-lg mx-auto space-y-6">
      {/* Cabeçalho */}
      <div className="flex items-center gap-3">
        <Link href="/clientes" className={buttonVariants({ variant: 'outline', size: 'icon' })}>
          <ArrowLeft className="w-4 h-4" />
        </Link>
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Novo Cliente</h1>
          <p className="text-sm text-gray-500 mt-0.5">Cadastre um novo cliente</p>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-5">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base">Dados do Cliente</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {/* Nome */}
            <div className="space-y-1.5">
              <Label htmlFor="nome">
                Nome <span className="text-red-500">*</span>
              </Label>
              <Input
                id="nome"
                value={nome}
                onChange={(e) => {
                  setNome(e.target.value)
                  setErros((err) => { const n = { ...err }; delete n.nome; return n })
                }}
                placeholder="Nome completo"
                className="h-10"
                aria-invalid={!!erros.nome}
              />
              {erros.nome && (
                <p className="text-sm text-red-600 flex items-center gap-1">
                  <AlertCircle className="w-3.5 h-3.5" />
                  {erros.nome}
                </p>
              )}
            </div>

            {/* Telefone */}
            <div className="space-y-1.5">
              <Label htmlFor="telefone">
                Telefone / WhatsApp <span className="text-red-500">*</span>
              </Label>
              <Input
                id="telefone"
                value={telefone}
                onChange={(e) => {
                  setTelefone(formatarTelefoneInput(e.target.value))
                  setErros((err) => { const n = { ...err }; delete n.telefone; return n })
                }}
                placeholder="(11) 99999-9999"
                inputMode="numeric"
                className="h-10"
                aria-invalid={!!erros.telefone}
              />
              {erros.telefone && (
                <p className="text-sm text-red-600 flex items-center gap-1">
                  <AlertCircle className="w-3.5 h-3.5" />
                  {erros.telefone}
                </p>
              )}
            </div>

            {/* Email */}
            <div className="space-y-1.5">
              <Label htmlFor="email">
                E-mail <span className="text-gray-400 font-normal text-xs">(opcional)</span>
              </Label>
              <Input
                id="email"
                type="email"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value)
                  setErros((err) => { const n = { ...err }; delete n.email; return n })
                }}
                placeholder="cliente@email.com"
                className="h-10"
                aria-invalid={!!erros.email}
              />
              {erros.email && (
                <p className="text-sm text-red-600 flex items-center gap-1">
                  <AlertCircle className="w-3.5 h-3.5" />
                  {erros.email}
                </p>
              )}
            </div>

            {/* Aniversário */}
            <div className="space-y-1.5">
              <Label htmlFor="aniversario">
                Aniversário <span className="text-gray-400 font-normal text-xs">(opcional, DD/MM)</span>
              </Label>
              <Input
                id="aniversario"
                value={aniversario}
                onChange={(e) => {
                  let v = e.target.value.replace(/\D/g, '').slice(0, 4)
                  if (v.length > 2) v = v.slice(0, 2) + '/' + v.slice(2)
                  setAniversario(v)
                  setErros((err) => { const n = { ...err }; delete n.aniversario; return n })
                }}
                placeholder="Ex: 15/03"
                className="h-10"
                aria-invalid={!!erros.aniversario}
              />
              {erros.aniversario && (
                <p className="text-sm text-red-600 flex items-center gap-1">
                  <AlertCircle className="w-3.5 h-3.5" />
                  {erros.aniversario}
                </p>
              )}
            </div>
          </CardContent>
        </Card>

        <div className="flex gap-3 justify-end pb-6">
          <Link href="/clientes" className={buttonVariants({ variant: 'outline' })}>
            Cancelar
          </Link>
          <Button type="submit" disabled={salvando} className="gap-2 min-w-[150px]">
            {salvando && <Loader2 className="w-4 h-4 animate-spin" />}
            {salvando ? 'Cadastrando...' : 'Cadastrar Cliente'}
          </Button>
        </div>
      </form>
    </div>
  )
}
