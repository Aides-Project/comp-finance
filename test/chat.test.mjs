import {test} from 'node:test'
import assert from 'node:assert/strict'
import {spawnSync} from 'node:child_process'
import {cpSync, mkdtempSync, rmSync, writeFileSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import page from '../component/views/ledger.json' with {type:'json'}
import manifest from '../component/component.json' with {type:'json'}
import ledger from '../component/connector/ledger.json' with {type:'json'}
import widget from '../component/widgets/balance.json' with {type:'json'}
import en from '../component/locales/en.json' with {type:'json'}
import zh from '../component/locales/zh-Hans.json' with {type:'json'}

test('Only read-only aggregate fields are eligible for the Ledger cards',()=>{
  assert.deepEqual(page.chat,[
    {mode:'summary',connector:'ledger',operation:'weekly',layout:'chart',fields:[
      'from','through','timeZone','count','income','expenses','net',
      'days.through','days.net','items.category','items.amount'
    ]},
    {mode:'summary',connector:'ledger',operation:'summary',layout:'table',fields:['total','sum']}
  ])
  assert.equal(widget.chat,undefined)
  assert.deepEqual(manifest.views[0].requires,['connector:ledger'])
  for (const card of page.chat) {
    const op=ledger.operations.find(operation=>operation.id===card.operation)
    assert.deepEqual(op.effects,['read'])
    assert.ok(op.availability.includes('agent') && op.availability.includes('view'))
    assert.equal(op.execution.proposes,undefined)
  }
  const weekly=ledger.operations.find(operation=>operation.id==='weekly')
  assert.deepEqual(weekly.execution.reads,['summary'])
  assert.equal(ledger.datasets[0].version,1)
})

test('Every card field has a localized native label and all amounts use signed two-place decimals',()=>{
  const controls=page.layout.flatMap(node=>node.children && node.type==='row' ? node.children : [node])
  const credit=controls.find(node=>node.text?.endsWith('.credit'))
  for (const locale of [en,zh]) {
    const translated=reference=>assert.ok(locale[reference.slice('@l10n:'.length)],reference)
    for (const key of [page.title,page.emptyState,page.errorState,credit.text]) translated(key)
    for (const card of page.chat) {
      const source=page.dataSources.find(source=>source.operation===card.operation)
      const columns=Object.assign({},...controls.filter(c=>c.source===source.id).map(c=>c.columns))
      for (const path of card.fields) {
        const key=path.split('.').at(-1)
        const column=columns[key]
        translated(column.label)
        if (['from','through'].includes(key)) assert.equal(column.format,'date')
        if (['amount','sum','net','income','expenses'].includes(key)) {
          assert.equal(column.format,'decimal')
          assert.equal(column.scale,2)
          assert.equal(column.signed,true)
        }
      }
    }
  }
})

test('CLI refuses cross-ledger lookups, transaction fields, automatic actions and older hosts',t=>{
  const cli=process.env.AIDES_COMPONENT_CLI || '.aides-tools/cli/index.mts'
  const dir=mkdtempSync(join(tmpdir(),'ledger-card-'))
  t.after(()=>rmSync(dir,{recursive:true,force:true}))
  const root=join(dir,'component')
  cpSync(new URL('../component',import.meta.url),root,{recursive:true})
  function inspect(error) {
    const result=spawnSync(process.execPath,[cli,'inspect',root,'--json'],{encoding:'utf8'})
    assert.equal(result.status,error ? 1 : 0,result.stderr)
    const reply=JSON.parse(error ? result.stderr : result.stdout)
    if (error) assert.equal(reply.code,error,result.stderr)
    return reply
  }
  assert.deepEqual(inspect().hostRequirements,{chatSummary:1})
  const target=join(root,manifest.views[0].entry)
  for (const [change,code] of [
    [{connector:'another'},'dependency'],
    [{operation:'preview'},'dependency'],
    [{fields:['items.description']},'chat'],
    [{fields:['days']},'chat'],
    [{fields:['groups.key'],operation:'summary'},'chat'],
    [{onOpen:'save'},'unknownField'],
    [{action:'unknown'},'dependency']
  ]) {
    writeFileSync(target,JSON.stringify({...page,chat:[{...page.chat[0],...change}]}))
    assert.match(inspect(code).field,/views\/ledger\.json.*chat/)
  }
  writeFileSync(target,JSON.stringify(page))
  writeFileSync(join(root,'component.json'),JSON.stringify({...manifest,minAidesVersion:'0.8.2'}))
  inspect('version')
})
