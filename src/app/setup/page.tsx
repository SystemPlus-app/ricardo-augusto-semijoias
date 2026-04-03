'use client'

// PÁGINA TEMPORÁRIA DE CONFIGURAÇÃO INICIAL
// Acesse /setup UMA VEZ para criar o primeiro usuário do sistema.
// Após o cadastro, esta página pode ser removida.

import { useState } from 'react'
import { createUserWithEmailAndPassword } from 'firebase/auth'
import { doc, setDoc, serverTimestamp } from 'firebase/firestore'
import { auth, db } from '@/lib/firebase'
import { CheckCircle2, Loader2, AlertCircle } from 'lucide-react'

export default function SetupPage() {
  const [status, setStatus] = useState<'idle' | 'loading' | 'done' | 'error'>('idle')
  const [erro, setErro] = useState('')

  async function criarUsuario() {
    setStatus('loading')
    setErro('')
    try {
      const cred = await createUserWithEmailAndPassword(
        auth,
        'silviamaziero@hotmail.com',
        'Malulele1988$'
      )
      await setDoc(doc(db, 'usuarios', cred.user.uid), {
        nome: 'Silvia Maziero',
        email: 'silviamaziero@hotmail.com',
        role: 'admin',
        criadoEm: serverTimestamp(),
      })
      setStatus('done')
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code
      if (code === 'auth/email-already-in-use') {
        setErro('Usuário já existe! Pode ir para /login.')
      } else {
        setErro(`Erro: ${code ?? 'desconhecido'}`)
      }
      setStatus('error')
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50 px-4">
      <div className="w-full max-w-sm bg-white rounded-2xl shadow-lg p-8 space-y-6">
        <div>
          <h1 className="text-xl font-bold text-gray-900">Configuração Inicial</h1>
          <p className="text-sm text-gray-500 mt-1">Cria o primeiro usuário administrador do sistema.</p>
        </div>

        <div className="rounded-lg bg-gray-50 border px-4 py-3 space-y-1">
          <p className="text-sm text-gray-600"><span className="font-medium">E-mail:</span> silviamaziero@hotmail.com</p>
          <p className="text-sm text-gray-600"><span className="font-medium">Perfil:</span> Administrador</p>
        </div>

        {status === 'done' ? (
          <div className="flex items-center gap-2 rounded-lg bg-green-50 border border-green-200 px-4 py-3">
            <CheckCircle2 className="w-5 h-5 text-green-600 shrink-0" />
            <div>
              <p className="text-sm font-semibold text-green-800">Usuário criado com sucesso!</p>
              <a href="/login" className="text-sm text-green-700 underline">Ir para o login →</a>
            </div>
          </div>
        ) : status === 'error' ? (
          <div className="flex items-center gap-2 rounded-lg bg-red-50 border border-red-200 px-4 py-3">
            <AlertCircle className="w-5 h-5 text-red-500 shrink-0" />
            <p className="text-sm text-red-700">{erro}</p>
          </div>
        ) : null}

        {status !== 'done' && (
          <button
            onClick={criarUsuario}
            disabled={status === 'loading'}
            className="w-full rounded-xl bg-gray-900 py-2.5 text-sm font-semibold text-white hover:bg-gray-700 disabled:opacity-50 flex items-center justify-center gap-2 transition"
          >
            {status === 'loading' && <Loader2 className="w-4 h-4 animate-spin" />}
            {status === 'loading' ? 'Criando...' : 'Criar usuário administrador'}
          </button>
        )}

        <p className="text-xs text-gray-400 text-center">
          Remova esta página após o primeiro acesso.
        </p>
      </div>
    </div>
  )
}
