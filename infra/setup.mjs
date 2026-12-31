import { randomBytes } from 'node:crypto'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
for (const dir of ['.', 'frontend', 'backend']) {
  const path = dir + '/.env'
  if (existsSync(path)) continue
  const data = readFileSync(path+'.example','utf8').replace(/^(JWT_SECRET|NEXTAUTH_SECRET)=.*/gm, (_,key)=>key+'='+randomBytes(32).toString('hex'))
  writeFileSync(path,data,{mode:0o600,flag:'wx'})
  console.log('Created',path)
}
