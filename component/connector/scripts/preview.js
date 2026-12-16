// Parse text locally. A transaction ID uniquely identifies a source transaction within one ledger.
function parseCSV(text) {
  const rows = []
  let row = [], value = '', quoted = false, closed = false
  for (const c of (text.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n') + '\n')) {
    if (quoted) {
      if (c === '"') { quoted = false; closed = true }
      else value += c
    } else if (c === ',' || c === '\n') {
      row.push(value.trim())
      if (c === '\n') {
        if (row.length > 1 || row[0]) rows.push(row)
        row = []
      }
      value = ''
      closed = false
    } else if (c === '"' && (closed || value === '')) {
      if (closed) value += '"'
      quoted = true
      closed = false
    } else {
      if (closed || c === '"') throw new Error('Invalid quotes')
      value += c
    }
  }
  if (quoted || !rows.length || rows.shift().join(',') !== 'id,date,amount,description,category' || !rows.length || rows.length > 32)
    throw new Error('Use the five-column header and 1–32 data rows')
  return rows
}
function money(s) {
  if (!/^-?(0|[1-9]\d{0,23})(\.\d{1,2})?$/.test(s)) throw new Error('Invalid amount')
  const [whole, fraction = ''] = s.split('.')
  return (/^-0(\.0{1,2})?$/.test(s) ? '0' : whole) + '.' + fraction.padEnd(2,'0')
}
function suggest(description, amount) {
  if (/\b(bus|train|tram|taxi|fuel)\b/i.test(description)) return 'transport'
  if (/\b(cafe|lunch|dinner|market|groceries)\b/i.test(description)) return 'food'
  if (/\b(rent|electricity|water)\b/i.test(description)) return 'housing'
  return amount.startsWith('-') ? 'other' : 'income'
}
function main(input, sdk) {
  const proposed = parseCSV(input.csv).map(row => {
    const [id,date,raw,description,category] = row
    if (row.length!==5 || !id || id.length>80 || category.length>48 || description.length>180 ||
        !/^\d{4}-\d{2}-\d{2}$/.test(date) || !Number.isFinite(Date.parse(date)) ||
        new Date(date).toISOString().slice(0,10)!==date) throw new Error('Invalid transaction')
    const amount = money(raw)
    return {id,date,amount,description,category:category||suggest(description,amount)}
  })
  const known = new Map()
  let revision, offset = 0
  for (;;) {
    const batch = sdk.storage.query('list',{limit:500,offset})
    if (revision!==undefined && revision!==batch.revision) throw new Error('Reload changed ledger')
    revision = batch.revision
    if (batch.total>4000) throw new Error('Preview needs a smaller ledger')
    for (const r of batch.items) known.set(r.id,r)
    offset += batch.items.length
    if (offset>=batch.total) break
    if (!batch.items.length) throw new Error('Missing page')
  }
  const records = [], conflicts = []
  let duplicates = 0
  for (const item of proposed) {
    const old = known.get(item.id)
    if (!old) {
      known.set(item.id,item)
      records.push(item)
    } else if (old.date===item.date && money(old.amount)===item.amount &&
               old.description===item.description && old.category===item.category) duplicates++
    else conflicts.push(item.id)
  }
  return {...sdk.proposals.create('records',conflicts.length ? [] : records, revision),duplicates,conflicts}
}
