// A deterministic single-pair replay. All fills are virtual.
function average(period,alpha=2/(period+1)){
 let seen=0,sum=0,last
 return x=>{
  if(++seen<=period){
   sum+=x
   if(seen===period)last=sum/period
  }else last+=alpha*(x-last)
  return last
 }
}
export function indicators(bars){
 const lines=[9,21,50,12,26].map(n=>average(n))
 const signal=average(9),gain=average(14,1/14),loss=average(14,1/14),range=average(14,1/14)
 return bars.map(([time,open,high,low,close],i)=>{
  const [fast,mid,slow,a,b]=lines.map(fn=>fn(close))
  const macd=b===undefined?undefined:a-b
  const hist=macd===undefined?null:macd-signal(macd)
  const prev=bars[i-1]?.[4]
  const up=i&&gain(Math.max(0,close-prev)),down=i&&loss(Math.max(0,prev-close))
  const rsi=up+down===0?50:100*up/(up+down)
  const atr=i&&range(Math.max(high,prev)-Math.min(low,prev))
  return {time,open,high,low,close,fast,mid,slow,rsi,hist,atr}
 })
}
export function direction(s,p){
 const {close,open,fast,mid,slow,rsi,hist,atr}=s
 if(!atr||atr/close>.025||Math.abs(close-mid)/close>=.008)return 0
 const long=fast>mid&&mid>slow&&close>slow&&close>open&&rsi>=45&&rsi<=62&&rsi>p.rsi&&hist>0&&hist>p.hist
 const short=fast<mid&&mid<slow&&close<slow&&close<open&&rsi>=38&&rsi<=55&&rsi<p.rsi&&hist<0&&hist<p.hist
 return long?1:short?-1:0
}
export function exitAt(pos,bar,prev){
 const {side,stop,target}=pos
 if(side*(bar.open-stop)<=0)return [bar.open,'SL']
 if(side*(bar.open-target)>=0)return [target,'TP']
 if(side*(prev.fast-prev.mid)<0&&side*prev.hist<0)return [bar.open,'EMA']
 // Unknown intrabar path: assume stop first if both thresholds touched.
 if(side>0?bar.low<=stop:bar.high>=stop)return [stop,'SL']
 if(side>0?bar.high>=target:bar.low<=target)return [target,'TP']
}
export function replay(bars,prior=null,first=60){
 const series=indicators(bars),trades=[]
 const fee=.0005,slip=.0002,start=10000
 let {balance=start,peak=start,drawdown=0,day,baseline,entries,blocked,position=null,next=0}=prior||{}
 for(let i=first;i<series.length;i++){
  const bar=series[i],prev=series[i-1]
  const equity=price=>position?balance+position.side*position.qty*(price-position.entry):balance
  const date=Math.floor(bar.time/86400)
  if(day!==date){day=date;baseline=equity(prev.close);entries=0;blocked=false}
  if(equity(bar.open)<=baseline*.98)blocked=true
  if(!position&&!blocked&&entries<10&&bar.time>=next){
   const side=direction(prev,series[i-2])
   if(side){
    const entry=bar.open*(1+side*slip)
    const dist=Math.min(entry*.05,Math.max(prev.atr*1.5,entry*.003))
    const qty=Math.min(balance*.005/dist,balance*.2/entry)
    if(qty*entry>=10){
     position={side,entry,qty,stop:entry-side*dist,target:entry+side*3*prev.atr,from:bar.time}
     balance-=qty*entry*fee
     entries++
    }
   }
  }
  if(position){
   const event=exitAt(position,bar,prev)
   if(event){
    const {qty,side,entry}=position
    const exit=event[0]*(1-side*slip)
    const pnl=qty*(side*(exit-entry)-fee*(entry+exit))
    balance+=pnl+qty*entry*fee
    trades.push({...position,exit,reason:event[1],to:bar.time,pnl})
    position=null
    next=bar.time+3600
   }
  }
  const mark=equity(bar.close)
  if(mark<=baseline*.98)blocked=true
  peak=Math.max(peak,mark)
  drawdown=Math.max(drawdown,1-mark/peak)
 }
 const last=series.at(-1)
 const equity=balance+(position?position.qty*position.side*(last.close-position.entry):0)
 return {series,trades,equity,drawdown,position,last,state:{balance,peak,drawdown,day,baseline,entries,blocked,position,next}}
}
