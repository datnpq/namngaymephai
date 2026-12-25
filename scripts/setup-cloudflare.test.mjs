import { setup,select } from './setup-cloudflare.mjs'
const check=(ok,msg)=>{if(!ok) throw Error(msg)}
const config={
  VITE_FIREBASE_API_KEY:'example-a',VITE_FIREBASE_PROJECT_ID:'namngaymephai',
  VITE_FIREBASE_APP_ID:'example-b',VITE_GOONG_API_KEY:'example-c',
  VITE_VIETMAP_SERVICES_KEY:'example-d',DILAB_API_KEY:'private-example',
  VITE_UNRELATED:'unrelated-example',CLOUDFLARE_API_TOKEN:'token-example'
}
const writes=new Map()
let dispatch=0
function fake(args,input,interactive){
  check(!Object.values(config).some(x=>args.includes(x)),'secret argument')
  check(args.includes('datnpq/namngaymephai'),'repository')
  if(args[0]==='workflow'){
    check(args.includes('main') && writes.has('CLOUDFLARE_API_TOKEN'),'unsafe dispatch')
    dispatch++
    return 'Simulated deployment'
  }
  check(args.includes('production'),'environment')
  if(args[1]==='list')return JSON.stringify([...writes.keys()].map(name=>({name})))
  check(args[1]==='set' && !interactive,'unexpected operation')
  writes.set(args[2],input)
}
setup(config,config.CLOUDFLARE_API_TOKEN,fake)
check(dispatch===1 && writes.size===7 && writes.get('VITE_ENABLE_LOGIN')==='0','sync')
check(!writes.has('DILAB_API_KEY') && !writes.has('VITE_UNRELATED'),'allowlist')
for(const change of [{VITE_GOONG_API_KEY:''},{VITE_ENABLE_LOGIN:'1'},{VITE_FIREBASE_PROJECT_ID:'other'}]){
  let refused=false
  try{select({...config,...change})}catch{refused=true}
  check(refused,'missing validation')
}
let blocked=false
try{setup(config,config.CLOUDFLARE_API_TOKEN,(args,...rest)=>{
  if(args[1]==='set')throw Error('simulated failure')
  return fake(args,...rest)
})}catch{blocked=true}
check(blocked && dispatch===1,'partial sync must not deploy')
console.log('Cloudflare setup checks passed')
