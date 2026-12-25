// Node 22+, run from the trusted repository checkout on the deployment PC.
import { readFileSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { parseEnv } from 'node:util'
import { fileURLToPath } from 'node:url'
import { resolve } from 'node:path'

const repo='datnpq/namngaymephai'
const keys=[
  "VITE_VIETMAP_TILES_KEY",
  "VITE_VIETMAP_SERVICES_KEY",
  "VITE_GOONG_TILES_KEY",
  "VITE_GOONG_API_KEY",
  "VITE_FIREBASE_API_KEY",
  "VITE_FIREBASE_AUTH_DOMAIN",
  "VITE_FIREBASE_PROJECT_ID",
  "VITE_FIREBASE_STORAGE_BUCKET",
  "VITE_FIREBASE_MESSAGING_SENDER_ID",
  "VITE_FIREBASE_APP_ID",
  "VITE_FIREBASE_MEASUREMENT_ID",
  "VITE_ENABLE_LOGIN"
]
const tokenKey='CLOUDFLARE_API_TOKEN'
const workflow='tramev-release.yml'

export function select(config) {
  const out={}
  for(const k of keys) {
    const v=config[k]?.trim()
    if(!v) continue
    if(/[\r\n\0]|\$\{/.test(v)) throw Error('Unsupported value for '+k)
    out[k]=v
  }
  const required=['VITE_FIREBASE_API_KEY','VITE_FIREBASE_PROJECT_ID','VITE_FIREBASE_APP_ID',
    'VITE_GOONG_API_KEY','VITE_VIETMAP_SERVICES_KEY']
  if(out.VITE_ENABLE_LOGIN==='1') required.push('VITE_FIREBASE_AUTH_DOMAIN')
  const missing=required.filter(k=>!out[k])
  if(missing.length) throw Error('Missing in .env.local: '+missing.join(', '))
  if(out.VITE_FIREBASE_PROJECT_ID!=='namngaymephai') throw Error('Unexpected Firebase project')
  if(config.CLOUDFLARE_ACCOUNT_ID && config.CLOUDFLARE_ACCOUNT_ID!=='97e2a9a8e38a7303432d6b6f24b97020')
    throw Error('Unexpected Cloudflare account')
  out.VITE_ENABLE_LOGIN ||= '0'
  return out
}

function gh(args,input,interactive=false) {
  const env={...process.env, GH_HOST:'github.com'}
  for(const k of [tokenKey,'GH_DEBUG','DEBUG','DILAB_API_KEY',...keys]) delete env[k]
  const result=spawnSync(process.platform==='win32'?'gh.exe':'gh',args,{
    env,encoding:'utf8',input,stdio:interactive?'inherit':'pipe',shell:false
  })
  if(result.error?.code==='ENOENT') throw Error('Install GitHub CLI: winget install --id GitHub.cli -e')
  if(result.status!==0) throw Error('gh '+args.slice(0,2).join(' ')+' failed. Check gh auth status and repository admin access.')
  return result.stdout||''
}

export function setup(config,token,run=gh) {
  const selected=select(config)
  if(token && (/\s/.test(token)||Object.values(selected).some(v=>v.includes(token)))) throw Error('Check Cloudflare token configuration')
  const target=['--repo',repo,'--env','production']
  const existing=JSON.parse(run(['secret','list',...target,'--json','name'])).map(x=>x.name)
  const write=(name,value)=>run(['secret','set',name,...target],value)
  // Do not pass the dotenv file, a token, or any secret value on the command line.
  for(const [name,value] of Object.entries(selected)) write(name,value)
  if(token) write(tokenKey,token)
  else if(!existing.includes(tokenKey)){
    console.log('Enter a Cloudflare Pages Edit token in the GitHub CLI prompt. Do not paste it into chat.')
    run(['secret','set',tokenKey,...target],undefined,true)
  }
  const names=JSON.parse(run(['secret','list',...target,'--json','name'])).map(x=>x.name)
  if(![...Object.keys(selected),tokenKey].every(k=>names.includes(k))) throw Error('Secret sync incomplete. No release dispatched.')
  console.log('Configured names:',Object.keys(selected).join(', '),tokenKey)
  console.log(run(['workflow','run',workflow,'--repo',repo,'--ref','main']).trim() ||
    'Dispatched: https://github.com/'+repo+'/actions/workflows/'+workflow)
}

if(process.argv[1] && resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  try {
    const config=parseEnv(readFileSync(new URL('../.env.local',import.meta.url),'utf8').replace(/^\uFEFF/,''))
    select(config)
    if(process.argv.includes('--check')) console.log('Validated locally:',Object.keys(select(config)))
    else {
      if(!process.argv.includes('--apply')) throw Error('Use --check or --apply')
      setup(config,config.CLOUDFLARE_API_TOKEN?.trim()||process.env.CLOUDFLARE_API_TOKEN?.trim())
    }
  } catch(e) {
    console.error(e.code==='ENOENT'?'Missing .env.local in repository root':e.message)
    process.exitCode=1
  }
}
