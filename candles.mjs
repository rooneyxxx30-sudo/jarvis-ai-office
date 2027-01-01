// Read-only public market data. No account credentials or order transport.
const pairs={BTC:'XBTUSD',ETH:'ETHUSD',SOL:'SOLUSD',EUR:'EURUSD'}
export function normalize(payload,source,now=Date.now()/1000){
 const kraken=source==='Kraken'
 const rows=kraken?Object.entries(payload.result).find(([k])=>k!=='last')[1].slice(0,-1):payload
 const bars=rows.map(r=>(kraken?r.slice(0,5):[r[0],r[3],r[2],r[1],r[4]]).map(Number))
  .filter(b=>b[0]+900<=now).sort((a,b)=>a[0]-b[0])
 if(bars.length<65||bars.some(([t,o,h,l,c],i)=>![t,o,h,l,c].every(n=>Number.isFinite(n)&&n>0)
    ||t%900||h<Math.max(o,c)||l>Math.min(o,c)||(i&&t-bars[i-1][0]!==900)))throw Error('Invalid OHLC series')
 return bars
}
export function makeFeed(request=fetch){
 const cache=new Map()
 return async symbol=>{
  if(!Object.hasOwn(pairs,symbol))throw Error('Unknown pair')
  const existing=cache.get(symbol)
  if(existing&&existing.until>Date.now())return existing.value
  const sources=[['Kraken','https://api.kraken.com/0/public/OHLC?pair='+pairs[symbol]+'&interval=15']]
  if(symbol!=='EUR')sources.push(['Coinbase','https://api.exchange.coinbase.com/products/'+symbol+'-USD/candles?granularity=900'])
  const value=(async()=>{
   for(const [source,url] of sources){
    try{
     const res=await request(url,{redirect:'error',signal:AbortSignal.timeout(15000)})
     if(!res.ok)continue
     const bars=normalize(await res.json(),source)
     return {source,symbol,bars}
    }catch{}
   }
   throw Error('Market data unavailable')
  })()
  cache.set(symbol,{until:Date.now()+55000,value})
  return value
 }
}
