import * as XLSX from 'xlsx'

export interface ColumnConfig {
  header: string
  key: string
}

export function exportToExcel(
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  data: Record<string, any>[],
  fileName: string,
  columns: ColumnConfig[]
): void {
  if (data.length === 0) return

  const rows = data.map(item => {
    const row: Record<string, unknown> = {}
    columns.forEach(col => {
      row[col.header] = item[col.key] ?? ''
    })
    return row
  })

  const ws = XLSX.utils.json_to_sheet(rows, {
    header: columns.map(c => c.header),
  })

  // Auto-width columns
  ws['!cols'] = columns.map(col => ({
    wch: Math.max(
      col.header.length + 2,
      ...rows.map(r => String(r[col.header] ?? '').length)
    ),
  }))

  const wb = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(wb, ws, 'Dados')
  XLSX.writeFile(wb, `${fileName}.xlsx`)
}
