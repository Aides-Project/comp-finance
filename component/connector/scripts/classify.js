function main(input,sdk) {
  const page = sdk.storage.query('list',{ids:[input.id],limit:1})
  const row = page.items[0]
  if (!row || row.version !== input.version || row.id !== input.id) throw new Error('Ledger changed')
  const records = [{...row,category:input.category}]
  return {proposal:{operation:'commit',input:{records,revision:page.revision}}}
}
