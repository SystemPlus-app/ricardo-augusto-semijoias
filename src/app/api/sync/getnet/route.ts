import type { NextRequest } from 'next/server'

const GETNET_BASE = 'https://api.getnet.com.br'

interface GetnetTokenResponse {
  access_token: string
  token_type: string
  expires_in: number
}

interface GetnetPayment {
  payment_id: string
  status: string
  payment_method: {
    payment_type: string
    number_installments: number
  }
  amount: number
  currency: string
  created_at: string
  order_id?: string
  terminal_nsu?: string
}

async function getAccessToken(clientId: string, clientSecret: string, sellerId: string): Promise<string> {
  const credentials = Buffer.from(`${clientId}:${clientSecret}`).toString('base64')
  const res = await fetch(`${GETNET_BASE}/auth/oauth/v2/token`, {
    method: 'POST',
    headers: {
      Authorization: `Basic ${credentials}`,
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: new URLSearchParams({
      grant_type: 'client_credentials',
      scope: 'oob',
    }),
  })
  if (!res.ok) {
    const err = await res.text()
    throw new Error(`Getnet auth failed: ${res.status} ${err}`)
  }
  const data: GetnetTokenResponse = await res.json()
  return data.access_token
}

async function listarPagamentos(
  token: string,
  sellerId: string,
  dataInicio: string,
  dataFim: string
): Promise<GetnetPayment[]> {
  const params = new URLSearchParams({
    start_date: dataInicio,
    end_date: dataFim,
    status: 'APPROVED',
    page: '1',
    limit: '200',
  })
  const res = await fetch(`${GETNET_BASE}/v1/payments?${params}`, {
    headers: {
      Authorization: `Bearer ${token}`,
      seller_id: sellerId,
      'Content-Type': 'application/json',
    },
  })
  if (!res.ok) {
    const err = await res.text()
    throw new Error(`Getnet payments failed: ${res.status} ${err}`)
  }
  const data = await res.json()
  return data.payments ?? data.items ?? []
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const { clientId, clientSecret, sellerId, dataInicio, dataFim } = body

    if (!clientId || !clientSecret || !sellerId) {
      return Response.json({ erro: 'Credenciais incompletas' }, { status: 400 })
    }

    const token = await getAccessToken(clientId, clientSecret, sellerId)
    const pagamentos = await listarPagamentos(token, sellerId, dataInicio, dataFim)

    const transacoes = pagamentos.map((p) => {
      const tipo = p.payment_method?.payment_type?.toUpperCase()
      // PIX processed through Getnet machine → pixnet (has fee like card)
      const formaTipo: 'getnet' | 'pixnet' = tipo === 'PIX' ? 'pixnet' : 'getnet'
      const labelTipo = tipo === 'PIX' ? 'Pix Net' : tipo === 'DEBIT' ? 'Débito' : 'Crédito'

      return {
        id: p.payment_id,
        tipo: formaTipo,
        valor: p.amount / 100,
        data: p.created_at,
        descricao: `Getnet ${labelTipo} #${(p.terminal_nsu ?? p.payment_id).slice(-8)}`,
        parcelas: p.payment_method?.number_installments ?? 1,
      }
    })

    return Response.json({ transacoes })
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Erro desconhecido'
    return Response.json({ erro: msg }, { status: 500 })
  }
}
