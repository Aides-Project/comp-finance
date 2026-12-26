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
function run(id,input,rows=[],revision=7,inspect=()=>{}) {
  const source = readFileSync(new URL('../component/connector/scripts/'+id+'.js',import.meta.url),'utf8')
  const context = {timeZone:'Australia/Melbourne',today:'2026-12-16'}
  const answers = [], calls=[]
  function cents(value) {
    const [whole,frac=''] = value.split('.')
    return BigInt(whole+frac.padEnd(2,'0'))
  }
  function amount(list) {
    const total=list.reduce((n,row)=>n+cents(row.amount),0n)
    const raw=String(total<0n?-total:total).padStart(3,'0')
    return (total<0n?'-':'')+raw.slice(0,-2)+'.'+raw.slice(-2)
  }
  const sdk = {context,
    storage:{query(op,args) {
      calls.push({id:op,input:args})
      let response
      if (op==='list') {
        assert.ok(args.ids.length<=32)
        const items=rows.filter(r=>args.ids.includes(r.id))
        response={items,total:items.length,revision}
      } else {
        assert.equal(op,'summary')
        if ('revision' in args) assert.equal(args.revision,revision)
        const list=rows.filter(row=>args.where.every(w=>{
          const x=w.field==='date'?row.date:cents(row.amount)
          const y=w.field==='date'?w.value:cents(w.value)
          return w.op==='gte'?x>=y:w.op==='lte'?x<=y:x<y
        }))
        response={revision,total:list.length,sum:amount(list)}
        if(args.groupBy) {
          assert.ok(['category','date'].includes(args.groupBy))
          response.groups=Object.entries(Object.groupBy(list,r=>r[args.groupBy])).map(([key,items])=>({key,total:items.length,sum:amount(items)}))
        }
      }
      inspect(response,args,calls.length)
      answers.push(response)
      return structuredClone(response)
    }},
    proposals:{create:(collection,records,revision)=>({collection,records,revision})}
  }
  // Only load this repository's test subject, never user-supplied packages.
  const value = JSON.parse(JSON.stringify(runInNewContext(source+'\nmain(input,sdk)',{input,sdk},{timeout:1000})))
  if (process.env.AIDES_RUNNER) {
    const child = spawnSync(process.env.AIDES_RUNNER,[],{encoding:'utf8',
      input:[{source,input,config:{},resources:[],context},...answers].map(x=>JSON.stringify(x)).join('\n')+'\n'})
    assert.equal(child.status,0,'QuickJS exit')
    const lines = child.stdout.trim().split('\n')
    assert.equal(lines.length,id==='weekly'?5:2)
    assert.deepEqual(lines.slice(0,-1).map(x=>JSON.parse(x.slice(1))),JSON.parse(JSON.stringify(calls)))
    assert.deepEqual(JSON.parse(lines.at(-1).slice(1)),value)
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
test('Only a view or Agent may request a commit',()=>{
  assert.deepEqual(connector.operations.filter(op=>op.effects.some(x=>x!=='read')).map(op=>[op.id,op.availability]),[['commit',['view','agent']]])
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

test('Large ledger uses an ID match and grouped local dates. The proposal changes category only',()=>{
  const rows = Array.from({length:20000},(_,i)=>({id:String(i),date:'2026-11-01',amount:'-0.05',category:'old'}))
  const item={...run('preview',{csv}).records[0],version:8}
  rows.push(item)
  assert.equal(run('preview',{csv},rows).duplicates,1)
  assert.equal(run('weekly',{},rows).count,1)
  const input={id:item.id,version:8,category:'housing'}
  const proposal=run('classify',input,rows).proposal
  assert.deepEqual(proposal.input.records,[{...item,category:'housing'}])
  assert.throws(()=>run('classify',{...input,version:7},rows),/changed/)
})

test('Weekly chart shows seven civil dates and reconciles duplicate dates, leap day and net-zero groups',()=>{
  const rows=[
    ['2028-02-24','-55.00','other'],
    ['2028-02-25','-0.01','transport'],
    ['2028-02-29','-2.30','food'],
    ['2028-02-29','2.30','food'],
    ['2028-03-02','100.00','income'],
    ['2028-03-03','76.00','other']
  ].map(([date,amount,category],i)=>({date,amount,category,id:String(i),description:'private'}))
  const result=run('weekly',{through:'2028-03-02'},rows)
  assert.deepEqual(result.days,[
    {through:'2028-02-25',net:'-0.01'}, {through:'2028-02-26',net:'0.00'},
    {through:'2028-02-27',net:'0.00'}, {through:'2028-02-28',net:'0.00'},
    {through:'2028-02-29',net:'0.00'}, {through:'2028-03-01',net:'0.00'},
    {through:'2028-03-02',net:'100.00'}
  ])
  assert.equal(result.timeZone,'Australia/Melbourne')
  assert.equal(result.count,4)
  assert.equal(result.net,'99.99')
  assert.equal(result.income,'102.30')
  assert.equal(result.expenses,'-2.31')
  assert.deepEqual(result.items,[
    {category:'transport',amount:'-0.01'}, {category:'food',amount:'0.00'}, {category:'income',amount:'100.00'}
  ])
  assert.ok(!JSON.stringify(result).includes('private'))
})

test('Independent ledgers and empty weeks stay separate even when revision and category match',()=>{
  const item={date:'2026-12-16',category:'transport'}
  const large='9007199254740993.21'
  const personal=run('weekly',{},[{...item,amount:large}])
  const business=run('weekly',{},[{...item,amount:'-4.77'}])
  assert.equal(personal.days.at(-1).net,large)
  assert.equal(business.days.at(-1).net,'-4.77')
  const empty=run('weekly',{through:'2027-01-02'})
  assert.equal(empty.from,'2026-12-27')
  assert.equal(empty.count,0)
  assert.deepEqual(empty.items,[])
  assert.deepEqual(empty.days.map(d=>d.net),Array(7).fill('0.00'))
})

test('Never fill denied, stale, malformed or incomplete reads with zeros',()=>{
  const rows=[{date:'2026-12-16',category:'transport',amount:'-1.00'}]
  for (const [stage,mutate,error] of [
    [1,result=>delete result.revision,/revision/],
    [2,()=>{throw Error('Access revoked')},/revoked/],
    [2,result=>result.revision++,/Ledger changed/],
    [2,result=>result.groups[0].key='2026-09-16',/outside/],
    [2,result=>result.groups=[],/Incomplete/],
    [2,result=>result.groups.push(result.groups[0]),/Invalid ledger group/],
    [2,result=>result.groups[0].sum='-1.001',/Invalid ledger amount/],
    [2,result=>result.partial=true,/Incomplete/],
    [3,result=>result.revision++,/Ledger changed/],
    [3,result=>result.partial=true,/Incomplete/],
    [4,result=>result.sum='1.00',/Inconsistent/],
    [4,result=>result.revision++,/Ledger changed/]
  ]) {
    const seen=[]
    assert.throws(()=>run('weekly',{},rows,7,(result,args,index)=>{
      if(index>1) assert.equal(args.revision,7)
      seen.push(index)
      if(stage===index) mutate(result)
    }),error)
    assert.equal(seen.length,stage)
  }
  assert.throws(()=>run('weekly',{through:'2026-02-29'},rows),/Invalid calendar date/)
})
