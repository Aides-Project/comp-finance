// Use UTC only as an arithmetic grid for date-only strings. Never read the machine clock.
function shiftDay(day, delta) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day) || !Number.isSafeInteger(delta)) throw new Error('Invalid calendar date')
  const date = new Date(day + 'T00:00:00Z')
  if (!Number.isFinite(date.getTime()) || date.toISOString().slice(0,10) !== day) throw new Error('Invalid calendar date')
  date.setUTCDate(date.getUTCDate() + delta)
  const result = date.toISOString()
  if (!/^\d{4}-/.test(result) || result.startsWith('0000')) throw new Error('Unsupported date range')
  return result.slice(0,10)
}
// End of SDK date helper
function money(raw) {
  if (typeof raw !== 'string' || !/^-?(0|[1-9]\d{0,37})(\.\d{1,2})?$/.test(raw))
    throw new Error('Invalid ledger amount')
  const [whole,fraction=''] = raw.split('.')
  return whole + '.' + fraction.padEnd(2,'0')
}
function cents(raw) {
  return BigInt(money(raw).replace('.', ''))
}
function main(input,sdk) {
  const through = input.through ?? sdk.context.today
  const from = shiftDay(through,-6)
  const where = [{field:'date',op:'gte',value:from},{field:'date',op:'lte',value:through}]
  const report = sdk.storage.query('summary',{where,groupBy:'category'})
  const revision = report.revision
  if (!Number.isSafeInteger(revision) || revision < 0 || !Number.isSafeInteger(report.total) || report.total < 0)
    throw new Error('Invalid ledger revision or count')
  function read(args) {
    const part = sdk.storage.query('summary',{revision,where,...args})
    if (part.revision !== revision) throw new Error('Ledger changed')
    if (part.partial || !Number.isSafeInteger(part.total) || part.total < 0)
      throw new Error('Incomplete report')
    return part
  }
  // A missing date means zero only after checking that every entry was included.
  function grouped(part) {
    const values = new Map()
    let entries = 0, total = 0n
    for (const item of part.groups) {
      if (typeof item.key !== 'string' || !item.key || values.has(item.key) ||
          !Number.isSafeInteger(item.total) || item.total < 1) throw new Error('Invalid ledger group')
      values.set(item.key,money(item.sum))
      entries += item.total
      total += cents(item.sum)
    }
    if (part.partial || part.total !== report.total || entries !== report.total ||
        total !== cents(part.sum) || total !== cents(report.sum)) throw new Error('Incomplete report')
    return values
  }
  const items = Array.from(grouped(report), ([category,amount])=>({category,amount}))
  const daily = grouped(read({groupBy:'date'}))
  const days = Array.from({length:7}, (_,offset)=>{
    const date = shiftDay(from,offset)
    const net = daily.get(date) ?? '0.00'
    daily.delete(date)
    return {through:date,net}
  })
  if (daily.size) throw new Error('Date outside report range')
  const signed = op=>read({where:[...where,{field:'amount',op,value:'0'}]})
  const income = signed('gte'), expenses = signed('lt')
  if (income.total + expenses.total !== report.total || cents(income.sum) < 0n ||
      cents(expenses.sum) > 0n || cents(income.sum) + cents(expenses.sum) !== cents(report.sum))
    throw new Error('Inconsistent signed totals')
  return {from,through,timeZone:sdk.context.timeZone,count:report.total,
    net:money(report.sum),income:money(income.sum),expenses:money(expenses.sum),items,days,revision}
}
