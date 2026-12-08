/**
 * Popula o Firebase Emulator com dados de teste.
 * Execute com: node scripts/seed-emulator.mjs
 *
 * Antes de rodar, o emulador deve estar rodando:
 *   firebase emulators:start
 */

import { initializeApp } from 'firebase/app'
import { getFirestore, connectFirestoreEmulator, setDoc, doc } from 'firebase/firestore'
import { getAuth, connectAuthEmulator, createUserWithEmailAndPassword } from 'firebase/auth'

const app = initializeApp({
  apiKey: 'fake-api-key',
  authDomain: 'localhost',
  projectId: 'ricardo-arita-semijoias',
  storageBucket: 'ricardo-arita-semijoias.appspot.com',
  messagingSenderId: '000000000000',
  appId: '1:000000000000:web:0000000000000000',
})

const db = getFirestore(app)
const auth = getAuth(app)

connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true })
connectFirestoreEmulator(db, '127.0.0.1', 8080)

async function seed() {
  console.log('Criando usuario de teste...')

  // Cria usuario admin de teste
  let uid
  try {
    const cred = await createUserWithEmailAndPassword(auth, 'dev@teste.com', 'teste123')
    uid = cred.user.uid
  } catch (e) {
    if (e.code === 'auth/email-already-in-use') {
      console.log('Usuario ja existe, continuando...')
      uid = 'dev-user-uid'
    } else {
      throw e
    }
  }

  await setDoc(doc(db, 'usuarios', uid), {
    nome: 'Dev Teste',
    email: 'dev@teste.com',
    role: 'admin',
  })

  console.log('Criando clientes de teste...')

  const clientes = [
    { nome: 'Maria Silva', telefone: '(11) 99999-0001', email: 'maria@teste.com' },
    { nome: 'Ana Souza',   telefone: '(11) 99999-0002', email: 'ana@teste.com' },
    { nome: 'Paula Lima',  telefone: '(11) 99999-0003', email: 'paula@teste.com' },
  ]

  for (let i = 0; i < clientes.length; i++) {
    await setDoc(doc(db, 'clientes', `cliente-teste-${i + 1}`), {
      ...clientes[i],
      createdAt: new Date().toISOString(),
    })
  }

  console.log('Criando produtos de teste...')

  const produtos = [
    { nome: 'Colar Dourado', preco: 89.90, estoque: 10, categoria: 'colares' },
    { nome: 'Brinco Prata',  preco: 45.00, estoque: 20, categoria: 'brincos' },
    { nome: 'Pulseira Rose', preco: 65.00, estoque: 15, categoria: 'pulseiras' },
  ]

  for (let i = 0; i < produtos.length; i++) {
    await setDoc(doc(db, 'produtos', `produto-teste-${i + 1}`), {
      ...produtos[i],
      createdAt: new Date().toISOString(),
    })
  }

  console.log('')
  console.log('Dados de teste criados com sucesso!')
  console.log('Login: dev@teste.com / senha: teste123')
  process.exit(0)
}

seed().catch((e) => {
  console.error('Erro:', e)
  process.exit(1)
})
