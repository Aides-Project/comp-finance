function decimal(n) {
  const digits = String(n<0n ? -n : n).padStart(3,'0')
  return (n<0n?'-':'') + digits.slice(0,-2) + '.' + digits.slice(-2)
}
function main(input,sdk) {
  const through = input.through || new Date().toISOString().slice(0,10)
  const from = new Date(Date.parse(through) - 6*86400000).toISOString().slice(0,10)
  const totals = new Map()
  let income = 0n, expenses = 0n, net = 0n, count = 0, revision, offset = 0
  for (;;) {
    const page = sdk.storage.query('list',{limit:500,offset})
    if (revision!==undefined && page.revision!==revision) throw new Error('Ledger changed')
    revision = page.revision
    if (page.total>4000) throw new Error('Report needs a smaller ledger')
    for (const row of page.items) {
      if (row.date<from || row.date>through) continue
      const [whole,fraction=''] = row.amount.split('.')
      const cents = BigInt(whole+fraction.padEnd(2,'0'))
      if (cents < 0n) expenses += cents
      else income += cents
      net += cents
      count++
      totals.set(row.category,(totals.get(row.category)||0n)+cents)
    }
    offset += page.items.length
    if (offset>=page.total) break
    if (!page.items.length) throw new Error('Missing page')
  }
  const items = Array.from(totals,([category,n])=>({category,amount:decimal(n)}))
  return {from,through,net:decimal(net),income:decimal(income),expenses:decimal(expenses),count,items,revision}
}
