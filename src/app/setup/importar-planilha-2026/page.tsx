'use client'

import { useState } from 'react'
import { collection, addDoc, getDocs, query, where, Timestamp } from 'firebase/firestore'
import { db } from '@/lib/firebase'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { CheckCircle, AlertCircle, Loader2, Upload } from 'lucide-react'
import { formatarMoeda } from '@/lib/utils'

// Dados extraídos da planilha "2026 controle.xlsx"
const DADOS_PLANILHA = [
  {"ano":2026,"mes":1,"dia":2,"total":215.0,"formas":[{"tipo":"getnet_recebido","valor":15.0},{"tipo":"dinheiro","valor":200.0}]},
  {"ano":2026,"mes":1,"dia":3,"total":1084.75,"formas":[{"tipo":"getnet_recebido","valor":370.94},{"tipo":"rede_recebido","valor":513.81},{"tipo":"dinheiro","valor":200.0}]},
  {"ano":2026,"mes":1,"dia":5,"total":2337.55,"formas":[{"tipo":"getnet_recebido","valor":1778.96},{"tipo":"rede_recebido","valor":538.59},{"tipo":"pix","valor":20.0}]},
  {"ano":2026,"mes":1,"dia":6,"total":1858.98,"formas":[{"tipo":"getnet_recebido","valor":589.17},{"tipo":"rede_recebido","valor":119.81},{"tipo":"pix","valor":500.0},{"tipo":"dinheiro","valor":650.0}]},
  {"ano":2026,"mes":1,"dia":7,"total":1073.98,"formas":[{"tipo":"getnet_recebido","valor":677.82},{"tipo":"rede_recebido","valor":396.16}]},
  {"ano":2026,"mes":1,"dia":8,"total":1073.18,"formas":[{"tipo":"getnet_recebido","valor":271.32},{"tipo":"rede_recebido","valor":781.86},{"tipo":"dinheiro","valor":20.0}]},
  {"ano":2026,"mes":1,"dia":9,"total":1570.0,"formas":[{"tipo":"getnet_recebido","valor":1210.0},{"tipo":"rede_recebido","valor":200.0},{"tipo":"dinheiro","valor":160.0}]},
  {"ano":2026,"mes":1,"dia":10,"total":3137.0,"formas":[{"tipo":"getnet_recebido","valor":1656.0},{"tipo":"rede_recebido","valor":691.0},{"tipo":"dinheiro","valor":790.0}]},
  {"ano":2026,"mes":1,"dia":12,"total":1613.27,"formas":[{"tipo":"rede_recebido","valor":178.27},{"tipo":"pix","valor":180.0},{"tipo":"dinheiro","valor":1255.0}]},
  {"ano":2026,"mes":1,"dia":13,"total":931.98,"formas":[{"tipo":"getnet_recebido","valor":408.0},{"tipo":"rede_recebido","valor":163.98},{"tipo":"pix","valor":120.0},{"tipo":"dinheiro","valor":240.0}]},
  {"ano":2026,"mes":1,"dia":14,"total":2336.64,"formas":[{"tipo":"getnet_recebido","valor":535.53},{"tipo":"rede_recebido","valor":261.11},{"tipo":"dinheiro","valor":1540.0}]},
  {"ano":2026,"mes":1,"dia":15,"total":1103.26,"formas":[{"tipo":"getnet_recebido","valor":595.91},{"tipo":"rede_recebido","valor":507.35}]},
  {"ano":2026,"mes":1,"dia":16,"total":1950.0,"formas":[{"tipo":"getnet_recebido","valor":1900.0},{"tipo":"dinheiro","valor":50.0}]},
  {"ano":2026,"mes":1,"dia":17,"total":1892.11,"formas":[{"tipo":"getnet_recebido","valor":1490.36},{"tipo":"rede_recebido","valor":331.75},{"tipo":"pix","valor":70.0}]},
  {"ano":2026,"mes":1,"dia":19,"total":574.45,"formas":[{"tipo":"getnet_recebido","valor":474.45},{"tipo":"dinheiro","valor":100.0}]},
  {"ano":2026,"mes":1,"dia":20,"total":1380.37,"formas":[{"tipo":"getnet_recebido","valor":516.98},{"tipo":"rede_recebido","valor":413.39},{"tipo":"dinheiro","valor":450.0}]},
  {"ano":2026,"mes":1,"dia":21,"total":1501.0,"formas":[{"tipo":"getnet_recebido","valor":826.0},{"tipo":"rede_recebido","valor":495.0},{"tipo":"dinheiro","valor":180.0}]},
  {"ano":2026,"mes":1,"dia":22,"total":1878.0,"formas":[{"tipo":"getnet_recebido","valor":1788.0},{"tipo":"pix","valor":90.0}]},
  {"ano":2026,"mes":1,"dia":23,"total":590.0,"formas":[{"tipo":"pix","valor":390.0},{"tipo":"dinheiro","valor":200.0}]},
  {"ano":2026,"mes":1,"dia":24,"total":4231.0,"formas":[{"tipo":"getnet_recebido","valor":1461.0},{"tipo":"rede_recebido","valor":2720.0},{"tipo":"pix","valor":50.0}]},
  {"ano":2026,"mes":1,"dia":26,"total":924.0,"formas":[{"tipo":"getnet_recebido","valor":608.0},{"tipo":"rede_recebido","valor":316.0}]},
  {"ano":2026,"mes":1,"dia":27,"total":509.0,"formas":[{"tipo":"getnet_recebido","valor":201.0},{"tipo":"rede_recebido","valor":308.0}]},
  {"ano":2026,"mes":1,"dia":28,"total":1084.0,"formas":[{"tipo":"getnet_recebido","valor":724.0},{"tipo":"pix","valor":360.0}]},
  {"ano":2026,"mes":1,"dia":29,"total":1035.0,"formas":[{"tipo":"getnet_recebido","valor":402.0},{"tipo":"rede_recebido","valor":633.0}]},
  {"ano":2026,"mes":1,"dia":30,"total":698.0,"formas":[{"tipo":"pix","valor":500.0},{"tipo":"dinheiro","valor":198.0}]},
  {"ano":2026,"mes":1,"dia":31,"total":4407.0,"formas":[{"tipo":"getnet_recebido","valor":2174.0},{"tipo":"rede_recebido","valor":2153.0},{"tipo":"dinheiro","valor":80.0}]},
  {"ano":2026,"mes":2,"dia":2,"total":510.04,"formas":[{"tipo":"getnet_recebido","valor":111.0},{"tipo":"rede_recebido","valor":99.04},{"tipo":"pix","valor":300.0}]},
  {"ano":2026,"mes":2,"dia":3,"total":1435.04,"formas":[{"tipo":"getnet_recebido","valor":192.16},{"tipo":"rede_recebido","valor":417.88},{"tipo":"dinheiro","valor":825.0}]},
  {"ano":2026,"mes":2,"dia":4,"total":1602.23,"formas":[{"tipo":"getnet_recebido","valor":1122.23},{"tipo":"pix","valor":30.0},{"tipo":"dinheiro","valor":450.0}]},
  {"ano":2026,"mes":2,"dia":5,"total":862.44,"formas":[{"tipo":"getnet_recebido","valor":210.0},{"tipo":"rede_recebido","valor":242.44},{"tipo":"pix","valor":410.0}]},
  {"ano":2026,"mes":2,"dia":6,"total":1150.75,"formas":[{"tipo":"getnet_recebido","valor":1060.75},{"tipo":"pix","valor":90.0}]},
  {"ano":2026,"mes":2,"dia":7,"total":1525.95,"formas":[{"tipo":"rede_recebido","valor":1475.95},{"tipo":"pix","valor":50.0}]},
  {"ano":2026,"mes":2,"dia":9,"total":1646.56,"formas":[{"tipo":"getnet_recebido","valor":217.65},{"tipo":"rede_recebido","valor":916.41},{"tipo":"pix","valor":230.0},{"tipo":"dinheiro","valor":282.5}]},
  {"ano":2026,"mes":2,"dia":10,"total":963.57,"formas":[{"tipo":"getnet_recebido","valor":490.0},{"tipo":"rede_recebido","valor":313.57},{"tipo":"dinheiro","valor":160.0}]},
  {"ano":2026,"mes":2,"dia":11,"total":1599.03,"formas":[{"tipo":"getnet_recebido","valor":1124.03},{"tipo":"rede_recebido","valor":425.0},{"tipo":"dinheiro","valor":50.0}]},
  {"ano":2026,"mes":2,"dia":12,"total":842.73,"formas":[{"tipo":"getnet_recebido","valor":175.36},{"tipo":"rede_recebido","valor":577.37},{"tipo":"pix","valor":90.0}]},
  {"ano":2026,"mes":2,"dia":13,"total":2812.65,"formas":[{"tipo":"rede_recebido","valor":2272.65},{"tipo":"dinheiro","valor":540.0}]},
  {"ano":2026,"mes":2,"dia":14,"total":2301.1,"formas":[{"tipo":"getnet_recebido","valor":2301.1}]},
  {"ano":2026,"mes":2,"dia":18,"total":590.0,"formas":[{"tipo":"getnet_recebido","valor":590.0}]},
  {"ano":2026,"mes":2,"dia":19,"total":1947.36,"formas":[{"tipo":"getnet_recebido","valor":577.36},{"tipo":"rede_recebido","valor":257.5},{"tipo":"pix","valor":300.0},{"tipo":"dinheiro","valor":812.5}]},
  {"ano":2026,"mes":2,"dia":20,"total":2656.52,"formas":[{"tipo":"getnet_recebido","valor":380.0},{"tipo":"rede_recebido","valor":951.52},{"tipo":"dinheiro","valor":1325.0}]},
  {"ano":2026,"mes":2,"dia":21,"total":1969.54,"formas":[{"tipo":"getnet_recebido","valor":1514.54},{"tipo":"rede_recebido","valor":180.0},{"tipo":"pix","valor":275.0}]},
  {"ano":2026,"mes":2,"dia":23,"total":2155.73,"formas":[{"tipo":"getnet_recebido","valor":1431.76},{"tipo":"rede_recebido","valor":523.97},{"tipo":"pix","valor":200.0}]},
  {"ano":2026,"mes":2,"dia":24,"total":985.42,"formas":[{"tipo":"getnet_recebido","valor":399.34},{"tipo":"rede_recebido","valor":198.08},{"tipo":"pix","valor":150.0},{"tipo":"dinheiro","valor":238.0}]},
  {"ano":2026,"mes":2,"dia":25,"total":1837.99,"formas":[{"tipo":"getnet_recebido","valor":537.99},{"tipo":"dinheiro","valor":1300.0}]},
  {"ano":2026,"mes":2,"dia":26,"total":1490.01,"formas":[{"tipo":"getnet_recebido","valor":944.96},{"tipo":"rede_recebido","valor":545.05}]},
  {"ano":2026,"mes":2,"dia":27,"total":3610.0,"formas":[{"tipo":"getnet_recebido","valor":1000.0},{"tipo":"rede_recebido","valor":1000.0},{"tipo":"pix","valor":390.0},{"tipo":"dinheiro","valor":1220.0}]},
  {"ano":2026,"mes":2,"dia":28,"total":3676.67,"formas":[{"tipo":"getnet_recebido","valor":3261.42},{"tipo":"rede_recebido","valor":337.25},{"tipo":"pix","valor":78.0}]},
  {"ano":2026,"mes":3,"dia":2,"total":1669.78,"formas":[{"tipo":"getnet_recebido","valor":1333.04},{"tipo":"rede_recebido","valor":336.74}]},
  {"ano":2026,"mes":3,"dia":3,"total":3467.72,"formas":[{"tipo":"getnet_recebido","valor":716.13},{"tipo":"rede_recebido","valor":2176.59},{"tipo":"dinheiro","valor":575.0}]},
  {"ano":2026,"mes":3,"dia":4,"total":2486.7,"formas":[{"tipo":"getnet_recebido","valor":1503.61},{"tipo":"rede_recebido","valor":463.09},{"tipo":"pix","valor":70.0},{"tipo":"dinheiro","valor":450.0}]},
  {"ano":2026,"mes":3,"dia":5,"total":3206.95,"formas":[{"tipo":"getnet_recebido","valor":2172.91},{"tipo":"rede_recebido","valor":454.04},{"tipo":"pix","valor":90.0},{"tipo":"dinheiro","valor":490.0}]},
  {"ano":2026,"mes":3,"dia":6,"total":8429.38,"formas":[{"tipo":"getnet_recebido","valor":8119.38},{"tipo":"pix","valor":120.0},{"tipo":"dinheiro","valor":190.0}]},
  {"ano":2026,"mes":3,"dia":7,"total":2739.26,"formas":[{"tipo":"rede_recebido","valor":1522.26},{"tipo":"pix","valor":237.0},{"tipo":"dinheiro","valor":980.0}]},
  {"ano":2026,"mes":3,"dia":9,"total":1118.19,"formas":[{"tipo":"getnet_recebido","valor":648.44},{"tipo":"rede_recebido","valor":115.75},{"tipo":"dinheiro","valor":354.0}]},
  {"ano":2026,"mes":3,"dia":10,"total":580.41,"formas":[{"tipo":"getnet_recebido","valor":96.0},{"tipo":"rede_recebido","valor":254.41},{"tipo":"pix","valor":80.0},{"tipo":"dinheiro","valor":150.0}]},
  {"ano":2026,"mes":3,"dia":11,"total":2231.31,"formas":[{"tipo":"getnet_recebido","valor":1666.78},{"tipo":"rede_recebido","valor":564.53}]},
  {"ano":2026,"mes":3,"dia":12,"total":2002.3,"formas":[{"tipo":"getnet_recebido","valor":1427.1},{"tipo":"rede_recebido","valor":495.2},{"tipo":"pix","valor":80.0}]},
  {"ano":2026,"mes":3,"dia":13,"total":1308.5,"formas":[{"tipo":"getnet_recebido","valor":130.0},{"tipo":"rede_recebido","valor":1000.0},{"tipo":"pix","valor":178.5}]},
  {"ano":2026,"mes":3,"dia":14,"total":1087.13,"formas":[{"tipo":"getnet_recebido","valor":445.75},{"tipo":"rede_recebido","valor":471.38},{"tipo":"pix","valor":170.0}]},
  {"ano":2026,"mes":3,"dia":16,"total":234.15,"formas":[{"tipo":"getnet_recebido","valor":115.3},{"tipo":"rede_recebido","valor":118.85}]},
  {"ano":2026,"mes":3,"dia":17,"total":2588.0,"formas":[{"tipo":"getnet_recebido","valor":1539.86},{"tipo":"rede_recebido","valor":468.14},{"tipo":"pix","valor":580.0}]},
  {"ano":2026,"mes":3,"dia":18,"total":2530.24,"formas":[{"tipo":"getnet_recebido","valor":1791.58},{"tipo":"rede_recebido","valor":138.66},{"tipo":"pix","valor":600.0}]},
  {"ano":2026,"mes":3,"dia":19,"total":1306.4,"formas":[{"tipo":"getnet_recebido","valor":357.72},{"tipo":"rede_recebido","valor":538.68},{"tipo":"dinheiro","valor":410.0}]},
  {"ano":2026,"mes":3,"dia":20,"total":2740.0,"formas":[{"tipo":"getnet_recebido","valor":1780.0},{"tipo":"rede_recebido","valor":680.0},{"tipo":"pix","valor":130.0},{"tipo":"dinheiro","valor":150.0}]},
  {"ano":2026,"mes":3,"dia":21,"total":2179.41,"formas":[{"tipo":"getnet_recebido","valor":2009.41},{"tipo":"rede_recebido","valor":170.0}]},
  {"ano":2026,"mes":3,"dia":23,"total":2636.64,"formas":[{"tipo":"getnet_recebido","valor":1279.62},{"tipo":"rede_recebido","valor":557.02},{"tipo":"pix","valor":300.0},{"tipo":"dinheiro","valor":500.0}]},
  {"ano":2026,"mes":3,"dia":24,"total":1184.2,"formas":[{"tipo":"getnet_recebido","valor":460.44},{"tipo":"rede_recebido","valor":723.76}]},
  {"ano":2026,"mes":3,"dia":25,"total":2042.78,"formas":[{"tipo":"getnet_recebido","valor":1686.78},{"tipo":"rede_recebido","valor":206.0},{"tipo":"dinheiro","valor":150.0}]},
  {"ano":2026,"mes":3,"dia":26,"total":3835.85,"formas":[{"tipo":"getnet_recebido","valor":2110.14},{"tipo":"rede_recebido","valor":1315.71},{"tipo":"dinheiro","valor":410.0}]},
  {"ano":2026,"mes":3,"dia":27,"total":2740.0,"formas":[{"tipo":"getnet_recebido","valor":2000.0},{"tipo":"rede_recebido","valor":550.0},{"tipo":"dinheiro","valor":190.0}]},
  {"ano":2026,"mes":3,"dia":28,"total":2127.19,"formas":[{"tipo":"getnet_recebido","valor":1399.08},{"tipo":"rede_recebido","valor":633.11},{"tipo":"dinheiro","valor":95.0}]},
  {"ano":2026,"mes":3,"dia":30,"total":1838.43,"formas":[{"tipo":"getnet_recebido","valor":1838.43}]},
  {"ano":2026,"mes":3,"dia":31,"total":1204.96,"formas":[{"tipo":"getnet_recebido","valor":182.13},{"tipo":"rede_recebido","valor":282.83},{"tipo":"pix","valor":310.0},{"tipo":"dinheiro","valor":430.0}]},
  {"ano":2026,"mes":4,"dia":1,"total":933.01,"formas":[{"tipo":"rede_recebido","valor":823.01},{"tipo":"pix","valor":60.0},{"tipo":"dinheiro","valor":50.0}]},
  {"ano":2026,"mes":4,"dia":2,"total":180.0,"formas":[{"tipo":"dinheiro","valor":180.0}]},
]

const MESES_FULL = ['Janeiro','Fevereiro','Março','Abril','Maio','Junho','Julho','Agosto','Setembro','Outubro','Novembro','Dezembro']

const resumoPorMes = DADOS_PLANILHA.reduce<Record<number, { dias: number; total: number }>>((acc, d) => {
  if (!acc[d.mes]) acc[d.mes] = { dias: 0, total: 0 }
  acc[d.mes].dias++
  acc[d.mes].total += d.total
  return acc
}, {})

type Status = 'idle' | 'verificando' | 'importando' | 'concluido' | 'erro'

export default function ImportarPlanilha2026Page() {
  const [status, setStatus] = useState<Status>('idle')
  const [progresso, setProgresso] = useState(0)
  const [total] = useState(DADOS_PLANILHA.length)
  const [jaExistiam, setJaExistiam] = useState(0)
  const [importados, setImportados] = useState(0)
  const [erro, setErro] = useState('')

  async function iniciarImportacao() {
    setStatus('verificando')
    setProgresso(0)
    setJaExistiam(0)
    setImportados(0)

    try {
      // Verifica quais já foram importados (por origemExternaId)
      const snap = await getDocs(
        query(collection(db, 'vendas'), where('origemExternaId', '>=', 'planilha2026-'), where('origemExternaId', '<=', 'planilha2026-\uf8ff'))
      )
      const jaImportados = new Set(snap.docs.map(d => d.data().origemExternaId as string))
      setJaExistiam(jaImportados.size)

      setStatus('importando')
      let count = 0
      let novos = 0

      for (const item of DADOS_PLANILHA) {
        const id = `planilha2026-${item.ano}-${String(item.mes).padStart(2,'0')}-${String(item.dia).padStart(2,'0')}`

        if (jaImportados.has(id)) {
          count++
          setProgresso(Math.round((count / total) * 100))
          continue
        }

        // Cria timestamp às 12:00 do dia
        const data = new Date(item.ano, item.mes - 1, item.dia, 12, 0, 0)
        const ts = Timestamp.fromDate(data)

        await addDoc(collection(db, 'vendas'), {
          vendedor: '',
          descricao: `Resumo do dia ${item.dia.toString().padStart(2,'0')}/${item.mes.toString().padStart(2,'0')}/${item.ano} (planilha)`,
          subtotal: item.total,
          desconto: 0,
          total: item.total,
          formasPagamento: item.formas,
          temMarcado: false,
          status: 'ativa',
          data: ts,
          criadaEm: ts,
          origemExternaId: id,
        })

        novos++
        count++
        setImportados(novos)
        setProgresso(Math.round((count / total) * 100))
      }

      setStatus('concluido')
    } catch (e: unknown) {
      setErro(e instanceof Error ? e.message : String(e))
      setStatus('erro')
    }
  }

  const totalGeral = DADOS_PLANILHA.reduce((s, d) => s + d.total, 0)

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Importar Planilha 2026</h1>
        <p className="text-sm text-gray-500 mt-1">Alimenta o Firebase com os dados diários da planilha de controle</p>
      </div>

      {/* Resumo do que será importado */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base">O que será importado</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <p className="text-sm text-gray-600">
            <strong>{DADOS_PLANILHA.length} vendas</strong> (uma por dia com movimento) · Total: <strong>{formatarMoeda(totalGeral)}</strong>
          </p>
          <div className="divide-y">
            {Object.entries(resumoPorMes).map(([mes, r]) => (
              <div key={mes} className="flex items-center justify-between py-2 text-sm">
                <span className="text-gray-700">{MESES_FULL[Number(mes) - 1]} 2026</span>
                <span className="text-gray-500">{r.dias} dias · {formatarMoeda(r.total)}</span>
              </div>
            ))}
          </div>
          <p className="text-xs text-gray-400 bg-gray-50 rounded-lg px-3 py-2">
            A importação é segura: usa um ID único por dia para evitar duplicatas. Pode rodar várias vezes sem problema.
          </p>
        </CardContent>
      </Card>

      {/* Ação */}
      <Card>
        <CardContent className="pt-6 space-y-4">
          {status === 'idle' && (
            <Button onClick={iniciarImportacao} className="gap-2 w-full">
              <Upload className="w-4 h-4" />
              Importar dados da planilha 2026
            </Button>
          )}

          {(status === 'verificando' || status === 'importando') && (
            <div className="space-y-3">
              <div className="flex items-center gap-2 text-sm text-gray-600">
                <Loader2 className="w-4 h-4 animate-spin" />
                {status === 'verificando' ? 'Verificando registros existentes...' : `Importando... ${progresso}%`}
              </div>
              <div className="w-full bg-gray-100 rounded-full h-2.5">
                <div className="bg-primary h-2.5 rounded-full transition-all duration-300" style={{ width: `${progresso}%` }} />
              </div>
              {status === 'importando' && (
                <p className="text-xs text-gray-500">{importados} novos · {jaExistiam} já existiam</p>
              )}
            </div>
          )}

          {status === 'concluido' && (
            <div className="space-y-3">
              <div className="flex items-center gap-2 text-green-700">
                <CheckCircle className="w-5 h-5" />
                <span className="font-semibold">Importação concluída!</span>
              </div>
              <div className="text-sm text-gray-600 bg-green-50 rounded-lg px-4 py-3 space-y-1">
                <p><strong>{importados}</strong> vendas criadas no Firebase</p>
                <p><strong>{jaExistiam}</strong> já existiam (puladas)</p>
              </div>
              <p className="text-xs text-gray-500">
                Os dados já aparecem nas abas de Vendas e Relatórios automaticamente.
              </p>
            </div>
          )}

          {status === 'erro' && (
            <div className="flex items-start gap-2 text-red-700 bg-red-50 rounded-lg px-4 py-3">
              <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold">Erro durante a importação</p>
                <p className="text-sm mt-1">{erro}</p>
                <button onClick={iniciarImportacao} className="text-sm underline mt-2">Tentar novamente</button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
