// No broker client, API credentials, incoming commands or listening socket.
import {open,readFile,rename,mkdir} from 'node:fs/promises'
import {join} from 'node:path'
import {pathToFileURL} from 'node:url'
import {setTimeout as sleep} from 'node:timers/promises'
import {makeFeed} from './candles.mjs'
import {replay} from './public/replay.js'
const symbols=['BTC','ETH','SOL','EUR']
export function advance(snapshot,old,now=Math.floor(Date.now()/1000)){
 const {source,bars,symbol}=snapshot
 const last=bars.at(-1)[0]
 if(now-last<900||now-last>=2100)throw Error('Unavailable or stale closed bar')
 if(old){
  if(!Number.isSafeInteger(old.closed)||old.closed<0||!Number.isFinite(old.equity)||old.version!==1||old.symbol!==symbol||!Number.isSafeInteger(old.last)||!Number.isFinite(old.state?.balance)||!Array.isArray(old.trades))throw Error('Invalid checkpoint')
  if(old.source!==source)throw Error('Feed changed; waiting for original source')
  if(last<old.last)throw Error('Market time went backwards')
  if(last===old.last)return old
 }
 const first=old?bars.findIndex(b=>b[0]===old.last+900):bars.length
 if(first<60)throw Error('History gap; checkpoint preserved, manual reconciliation needed')
 const result=replay(bars,old?.state,first)
 return {version:1,symbol,source,last,started:old?.started??last,price:result.last.close,
  state:result.state,equity:result.equity,closed:(old?.closed??0)+result.trades.length,
  trades:[...(old?.trades||[]),...result.trades].slice(-5000)}
}
async function load(file){
 try{const data=JSON.parse(await readFile(file,'utf8'));if(!data)throw Error('Invalid checkpoint');return data}
 catch(e){if(e.code==='ENOENT')return null;throw e}
}
async function write(file,data){
 const tmp=file+'.tmp'
 const fd=await open(tmp,'w',0o600)
 try{await fd.writeFile(JSON.stringify(data)+'\n');await fd.sync()}finally{await fd.close()}
 await rename(tmp,file)
 const dir=await open(join(file,'..'),'r')
 try{await dir.sync()}finally{await dir.close()}
}
function summary(d){
 return {symbol:d.symbol,source:d.source,closedAt:new Date((d.last+900)*1000).toISOString(),
  equityUSD:+d.equity.toFixed(2),position:d.state.position,closedTrades:d.closed}
}
export async function cycle(dir,feed,now=Math.floor(Date.now()/1000),pairs=symbols){
 await mkdir(dir,{recursive:true,mode:0o700})
 const status={mode:'paper',checkedAt:new Date(now*1000).toISOString(),pairs:{}}
 for(const symbol of pairs){
  try{
   const file=join(dir,symbol+'.json'),old=await load(file)
   const data=await feed(symbol)
   if(data.symbol!==symbol)throw Error('Wrong pair')
   const next=advance(data,old,now)
   if(next!==old){
    await write(file,next)
    console.log(JSON.stringify(summary(next)))
   }
   status.pairs[symbol]=summary(next)
  }catch(e){
   status.pairs[symbol]={error:e.message}
   console.error(symbol,e.message)
  }
 }
 await write(join(dir,'status.json'),status)
 return status
}
async function main(){
 const dir=process.env.STATE_DIRECTORY||'./paper-state'
 if(process.argv.includes('--status')){
  const report=await load(join(dir,'status.json'))
  if(!report)throw Error('No status yet')
  console.log(JSON.stringify(report,null,2))
  return
 }
 const feed=makeFeed()
 const once=process.argv.includes('--once')
 do{
  const status=await cycle(dir,feed)
  if(once){
   if(Object.values(status.pairs).some(p=>p.error))process.exitCode=1
   return
  }
  await sleep(60000)
 }while(true)
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url)await main()
