import type { NextRequest } from 'next/server'

const REDE_BASE = 'https://api.userede.com.br/redelabs'

interface RedeTransaction {
  tid: string
  returnCode: string
  amount: number
  installments: number
  kind: string
  dateTime: string
  authorizationCode?: string
  cardBrand?: string
  nsu?: string
}

interface RedeTransactionsResponse {
  transactions?: RedeTransaction[]
  results?: RedeTransaction[]
}

async function listarTransacoes(
  pv: string,
  token: string,
  dataInicio: string,
  dataFim: string
): Promise<RedeTransaction[]> {
  const credentials = Buffer.from(`${pv}:${token}`).toString('base64')
  const params = new URLSearchParams({
    startDate: dataInicio,
    endDate: dataFim,
    page: '0',
    size: '200',
  })

  const res = await fetch(
    `${REDE_BASE}/merchant-statement/v1/transactions?${params}`,
    {
      headers: {
        Authorization: `Basic ${credentials}`,
        'Content-Type': 'application/json',
      },
    }
  )
  if (!res.ok) {
    const err = await res.text()
    throw new Error(`Rede API failed: ${res.status} ${err}`)
  }
  const data: RedeTransactionsResponse = await res.json()
  return data.transactions ?? data.results ?? []
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const { pv, token, dataInicio, dataFim } = body

    if (!pv || !token) {
      return Response.json({ erro: 'Credenciais incompletas' }, { status: 400 })
    }

    const items = await listarTransacoes(pv, token, dataInicio, dataFim)

    // Only approved (returnCode === '00') transactions
    const aprovadas = items.filter((t) => t.returnCode === '00')

    const transacoes = aprovadas.map((t) => ({
      id: t.tid,
      valor: t.amount / 100,
      data: t.dateTime,
      descricao: `Rede ${t.kind ?? 'cartão'} ${t.cardBrand ? `(${t.cardBrand}) ` : ''}#${(t.nsu ?? t.tid).slice(-8)}`,
      parcelas: t.installments ?? 1,
    }))

    return Response.json({ transacoes })
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Erro desconhecido'
    return Response.json({ erro: msg }, { status: 500 })
  }
}
