import { readFileSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
const tools = process.env.AIDES_COMPONENT_CLI ? resolve(dirname(process.env.AIDES_COMPONENT_CLI),'..') : resolve('../components')
const shared = readFileSync(resolve(tools,'sdk/typescript/civil-date.mjs'),'utf8').replace('export function','function')
const files = ['weekly']
for (const name of files) {
  const path = 'component/connector/scripts/'+name+'.js'
  const raw = readFileSync(path,'utf8')
  const marker = '// End of SDK date helper\n'
  const output = shared + marker + raw.split(marker).at(-1)
  if (process.argv.includes('--check')) {
    if (raw !== output) throw new Error('Run node scripts/sync-date.mjs')
  } else writeFileSync(path,output)
}
