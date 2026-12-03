import { requireOperator } from '@/lib/session'
import { dataOrThrow, field, period, type Report } from '@/lib/operations/data'

const headers = (name: string, type: string) => ({
  'Content-Type': type + '; charset=utf-8',
  'Content-Disposition': 'attachment; filename="' + name + '"',
  'Cache-Control': 'private, no-store',
  'X-Content-Type-Options': 'nosniff',
})

function csvRow(values: (number | string | null)[]) {
  return (
    values
      .map((value) => {
        let text = String(value ?? '')
        if (typeof value === 'string' && /^[\s]*[=+@-]/.test(text))
          text = "'" + text
        return '"' + text.replaceAll('"', '""') + '"'
      })
      .join(',') + '\r\n'
  )
}

type InvoiceBatchRow = {
  created_at: string
  id: string
  invoice_number: string
  membership_code: string
  created_ist: string
  finalized_ist: string | null
  eligible_gold_value_paise: number
  making_charges_paise: number
  milestone_number: number
  discount_rate: number
  discount_amount_paise: number
  final_making_charges_paise: number
  status: string
}

export async function GET(req: Request) {
  const op = await requireOperator(true)
  const query = Object.fromEntries(new URL(req.url).searchParams)
  const id = field(query, 'member')
  if (id) {
    if (!/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(id))
      return new Response('Invalid membership ID.', { status: 400 })
    const result = await op.client.rpc('ops_member_export', {
      p_store: op.storeId,
      p_member: id,
    })
    if (result.error)
      return new Response('Member export unavailable for this store.', {
        status: 404,
      })
    return new Response(JSON.stringify(result.data, null, 2), {
      headers: headers('suvarn-labh-member.json', 'application/json'),
    })
  }
  if (query.report === 'summary') {
    let range
    try {
      range = period(query)
    } catch {
      return new Response('Invalid report period.', { status: 400 })
    }
    const report = dataOrThrow<Report>(
      await op.client.rpc('ops_report', {
        p_store: op.storeId,
        p_from: range.start,
        p_to: range.end,
      }),
    )
    const rows = [
      ['From (IST)', range.from],
      ['Through (IST)', range.to],
      ['Registered members (all time)', report.customers],
      ['New registrations', report.registrations],
      ['Active memberships (current)', report.active],
      ['Eligible invoices', report.purchases],
      ['Eligible gold (paise)', report.gold],
      ['Invoiced savings (paise)', report.savings],
      ['Average eligible gold (paise)', report.average],
      ['Stamps issued', report.issued],
      ['Stamps reversed', report.reversed],
      ['Fifth stamps issued', report.completed],
      ['Unique buyers', report.buyers],
      ['Repeat buyers', report.repeatBuyers],
      [
        'Repeat purchase rate (%)',
        report.buyers ? (report.repeatBuyers * 100) / report.buyers : '',
      ],
      ...report.milestones.map((n, i) => ['Purchases at stamp ' + (i + 1), n]),
      ...report.months.map((m) => ['Purchases in ' + m.month, m.purchases]),
    ]
    return new Response(
      '\uFEFF' + csvRow(['Measure', 'Value']) + rows.map(csvRow).join(''),
      { headers: headers('suvarn-labh-report.csv', 'text/csv') },
    )
  }
  let range: { start: string; end: string } | undefined
  try {
    if (query.from || query.to) range = period(query)
  } catch {
    return new Response('Invalid invoice period.', { status: 400 })
  }

  const filterQuery = field(query, 'q').slice(0, 64)
  const filterStatus = field(query, 'status')
  const head = [
    'Invoice',
    'Member ID',
    'Created (IST)',
    'Finalized (IST)',
    'Eligible gold (paise)',
    'Making charges (paise)',
    'Milestone',
    'Discount (%)',
    'Savings (paise)',
    'Final making charges (paise)',
    'Status',
  ]

  const batchSize = 1000
  const encoder = new TextEncoder()
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      try {
        controller.enqueue(encoder.encode('\uFEFF' + csvRow(head)))
        let cursorCreated: string | null = null
        let cursorId: string | null = null
        while (true) {
          const rows: InvoiceBatchRow[] = dataOrThrow<InvoiceBatchRow[]>(
            await op.client.rpc('ops_invoice_export_batch', {
              p_store: op.storeId,
              p_query: filterQuery,
              p_status: filterStatus,
              p_from: range?.start ?? null,
              p_to: range?.end ?? null,
              p_cursor_created: cursorCreated,
              p_cursor_id: cursorId,
              p_limit: batchSize,
            }),
          )
          if (!rows.length) break
          let chunk = ''
          for (const row of rows) {
            chunk += csvRow([
              row.invoice_number,
              row.membership_code,
              row.created_ist,
              row.finalized_ist,
              row.eligible_gold_value_paise,
              row.making_charges_paise,
              row.milestone_number,
              row.discount_rate,
              row.discount_amount_paise,
              row.final_making_charges_paise,
              row.status,
            ])
          }
          controller.enqueue(encoder.encode(chunk))
          if (rows.length < batchSize) break
          const last = rows[rows.length - 1]
          cursorCreated = last.created_at
          cursorId = last.id
        }
        controller.close()
      } catch (err) {
        controller.error(err)
      }
    },
  })

  return new Response(stream, {
    headers: headers('suvarn-labh-invoices.csv', 'text/csv'),
  })
}
