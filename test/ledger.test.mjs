import english from '../component/locales/en.json' with {type:'json'}
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { runInNewContext } from 'node:vm'
import { spawnSync } from 'node:child_process'
import sample from './fixtures/ledger.json' with {type:'json'}
import connector from '../component/connector/ledger.json' with {type:'json'}

const prefix = 'id,date,amount,description,category\n'
const csv = prefix+'a1,2026-12-15,-1.20,"Lunch, ""home""",\na2,2026-12-16,100.1,Refund,income'
function run(id,input,rows=[],revision=7) {
  const source = readFileSync(new URL('../component/connector/scripts/'+id+'.js',import.meta.url),'utf8')
  const response = {items:rows,revision,total:rows.length}
  const sdk = {
    storage:{query(op,args) {
      assert.equal(op,'list')
      assert.equal(args.offset,0)
      return structuredClone(response)
    }},
    proposals:{create:(collection,records,revision)=>({collection,records,revision})}
  }
  // Only load this repository's test subject, never user-supplied packages.
  const value = JSON.parse(JSON.stringify(runInNewContext(source+'\nmain(input,sdk)',{input,sdk},{timeout:1000})))
  if (process.env.AIDES_RUNNER) {
    const child = spawnSync(process.env.AIDES_RUNNER,[],{encoding:'utf8',
      input:[{source,input,config:{},resources:[]},response].map(x=>JSON.stringify(x)).join('\n')+'\n'})
    assert.equal(child.status,0,'QuickJS exit')
    const lines = child.stdout.trim().split('\n')
    assert.equal(lines.length,2)
    assert.equal(JSON.parse(lines[0].slice(1)).id,'list')
    assert.deepEqual(JSON.parse(lines[1].slice(1)),value)
  }
  return value
}
test('Preview exact amounts, quotes, inferred categories and existing IDs',()=>{
  const first = run('preview',{csv})
  assert.equal(first.revision,7)
  assert.equal(first.records[0].description,'Lunch, "home"')
  assert.equal(first.records[0].category,'food')
  assert.equal(first.records[1].amount,'100.10')
  const second = run('preview',{csv},first.records)
  assert.equal(second.duplicates,2)
  assert.deepEqual(second.records,[])
  const conflict = run('preview',{csv:csv.replace('100.1','9.99')},[first.records[1]])
  assert.deepEqual(conflict.conflicts,['a2'])
  assert.deepEqual(conflict.records,[])
})
test('A bad date, amount or incomplete quoted field aborts the import',()=>{
  for (const value of [csv.replace('12-15','02-30'),csv.replace('100.1','100.101'),csv+'"'])
    assert.throws(()=>run('preview',{csv:value}))
})
test('Rolling report preserves decimal precision and filters outside dates',()=>{
  const records = run('preview',{csv},sample.rows.items).records
  records.push(...sample.rows.items,{id:'old',date:'2026-12-09',amount:'100.50',category:'other'})
  const report = run('weekly',{through:'2026-12-16'},records)
  assert.equal(report.from,'2026-12-10')
  assert.equal(report.count,3)
  assert.equal(report.net,'96.40')
  assert.equal(report.items.length,3)
  const large = run('weekly',{through:'2026-12-16'},[{...records[0],amount:'9007199254740993.21'}])
  assert.equal(large.net,'9007199254740993.21')
})
test('Only the native view may request a commit',()=>{
  assert.deepEqual(connector.operations.filter(op=>op.effects.some(x=>x!=='read')).map(op=>[op.id,op.availability]),[['commit',['view']]])
})

test('Signed categories retain exact zero, negative and high precision cents',()=>{
  const rows=['-0.01','-13','0.00','9007199254740993.21'].map((amount,i)=>({
    id:'a'+i, amount,date:'2026-12-16',category:'group'+i
  }))
  const report = items=>run('weekly',{through:'2026-12-16'},items)
  assert.equal(report(rows.slice(0,2)).expenses,'-13.01')
  assert.equal(report(rows.slice(0,2)).income,'0.00')
  assert.equal(report([rows[2]]).net,'0.00')
  assert.equal(report(rows).net,'9007199254740980.20')
  assert.equal(report(rows).income,'9007199254740993.21')
})

test('Review metadata and singular and plural counts are declared by the ledger',()=>{
  const page=JSON.parse(readFileSync('component/views/ledger.json'))
  const balance=JSON.parse(readFileSync('component/widgets/balance.json'))
  const count=balance.layout.find(node=>node.type==='text').columns.total
  assert.equal(count.unit,'@l10n:balance.transactionCount')
  assert.deepEqual(english['balance.transactionCount'],{one:'{count} transaction',other:'{count} transactions'})
  const review=page.layout.find(node=>node.type==='sheet')
  assert.ok(review.children.some(node=>node.action==='preview' && node.fields?.includes('conflicts')))
})
