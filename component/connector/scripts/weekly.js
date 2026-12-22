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
  if (!/^-?\d+(\.\d{1,2})?$/.test(raw)) throw new Error('Invalid ledger amount')
  const [whole,fraction=''] = raw.split('.')
  return whole + '.' + fraction.padEnd(2,'0')
}
function main(input,sdk) {
  const through = input.through || sdk.context.today
  const from = shiftDay(through,-6)
  const where = [{field:'date',op:'gte',value:from},{field:'date',op:'lte',value:through}]
  const report = sdk.storage.query('summary',{where,groupBy:'category'})
  const revision = report.revision
  function signed(op) {
    const part = sdk.storage.query('summary',{revision,where:[...where,{field:'amount',op,value:'0'}]})
    if (part.revision !== revision) throw new Error('Ledger changed')
    return money(part.sum)
  }
  const items = report.groups.map(item=>({category:item.key,amount:money(item.sum)}))
  return {from,through,timeZone:sdk.context.timeZone,count:report.total,
    net:money(report.sum),income:signed('gte'),expenses:signed('lt'),items,revision}
}
