import {replay} from './replay.js'
const $=id=>document.getElementById(id)
const ru=document.documentElement.lang==='ru',t=(a,b)=>ru?a:b
const panel=$('desk'),pair=$('pair'),chart=$('candles')
const stamp=seconds=>new Date(seconds*1000).toISOString().slice(0,16).replace('T',' ')
const num=(v,n=2)=>v.toLocaleString(ru?'ru':'en',{maximumFractionDigits:n,minimumFractionDigits:n})
let result=null,source='',timer,serial=0,draw
const price=n=>num(n,pair.value==='EUR'?5:2)
const pairName=()=>pair.value+'/USD'
const title=t('Трейдер','Trading')
$('openDesk').textContent=title+' · DEMO'
$('deskTitle').textContent=title+' / 15 min'
$('deskUpdate').title=t('Обновить','Refresh')
$('deskClose').ariaLabel=t('Закрыть','Close')
$('journalTitle').textContent=t('Виртуальные сделки','Simulated trades')
$('deskText').textContent=t('В черновик трейдера','Draft for trader')
$('deskHelp').textContent=t('Только тест на истории. Старт 10 000 USD на пару. Риск 0,5%, позиция до 20%, комиссия 0,05%, проскальзывание 0,02%. Без реальных ордеров.','Historical replay only. Each pair starts at USD 10,000. Risk 0.5%, position cap 20%, fee 0.05%, slippage 0.02%. No real orders.')
$('columns').replaceChildren(...t(['Открытие UTC','Сторона','Вход','Выход','Причина','Итог $'],['Open UTC','Side','Entry','Exit','Reason','Net $']).map(name=>{
 const cell=document.createElement('th');cell.textContent=name;return cell
}))
const side=p=>p.side>0?'LONG':'SHORT'
function metrics(){
 const {last,equity,drawdown,trades,position,series}=result
 $('deskStats').replaceChildren()
 for(const [label,value] of [
  [t('Закрытие','Close'),price(last.close)],['RSI 14',num(last.rsi)],['MACD Δ',price(last.hist)],['ATR 14',price(last.atr)],
  [t('Капитал $','Equity $'),num(equity)],[t('Макс. просадка','Max drawdown'),num(drawdown*100)+'%']]){
  const box=document.createElement('div'),name=document.createElement('small'),data=document.createElement('b')
  name.textContent=label;data.textContent=value;box.append(name,data);$('deskStats').append(box)
 }
 $('where').textContent=source+' · '+series.length+' × 15 min · '+stamp(series[0].time)+' — '+stamp(last.time+900)+' UTC'
 $('openPos').textContent=position?side(position)+' @ '+price(position.entry)+'   SL '+price(position.stop)+'   TP '+price(position.target):t('Открытых позиций нет','No open position')
 $('rows').replaceChildren()
 for(const tr of [...trades].reverse()){
  const row=document.createElement('tr')
  for(const value of [stamp(tr.from),side(tr),price(tr.entry),price(tr.exit),tr.reason,num(tr.pnl)]){
   const cell=document.createElement('td');cell.textContent=value;row.append(cell)
  }
  row.lastChild.style.color=tr.pnl>=0?'#73efcf':'#ff8b91'
  $('rows').append(row)
 }
 $('deskCSV').disabled=!trades.length
 $('journalTitle').textContent=t('Закрытые демосделки','Closed demo trades')+' · '+trades.length
}
function paint(){
 if(!result||!panel.open)return
 const width=chart.clientWidth,height=chart.clientHeight
 if(!width||!height)return
 const scale=Math.min(2,devicePixelRatio)
 chart.width=width*scale;chart.height=height*scale
 const c=chart.getContext('2d');c.scale(scale,scale)
 const bars=result.series.slice(-(width<530?44:96))
 const top=Math.max(...bars.map(b=>Math.max(b.high,b.slow,b.mid,b.fast)))
 const bottom=Math.min(...bars.map(b=>Math.min(b.low,b.slow,b.mid,b.fast)))
 const step=(width-88)/bars.length
 const x=i=>8+(i+.5)*step,y=v=>18+(top-v)/(top-bottom||1)*(height-54)
 c.font='11px system-ui'
 for(let i=0;i<=4;i++){
  const v=bottom+(top-bottom)*i/4
  c.fillStyle='#23364a';c.fillRect(6,y(v),width-85,1)
  c.fillStyle='#9cb4c9';c.fillText(price(v),width-72,y(v)+4)
 }
 bars.forEach((bar,i)=>{
  c.fillStyle=bar.close>=bar.open?'#54ddbb':'#f57d86'
  c.fillRect(x(i)-.55,y(bar.high),1.1,Math.max(1,y(bar.low)-y(bar.high)))
  c.fillRect(x(i)-step*.34,y(Math.max(bar.open,bar.close)),step*.68,Math.max(1,Math.abs(y(bar.close)-y(bar.open))))
 })
 for(const [key,color] of [['fast','#ffe094'],['mid','#80b5ff'],['slow','#bd99fd']]){
  c.beginPath();c.strokeStyle=color;c.lineWidth=1.45
  bars.forEach((b,i)=>{if(Number.isFinite(b[key]))c.lineTo(x(i),y(b[key]))})
  c.stroke()
 }
 c.fillStyle='#98afc3'
 for(let i=0;i<bars.length;i+=Math.ceil(bars.length/(width<530?3:6)))c.fillText(stamp(bars[i].time).slice(11),x(i),height-9)
 for(const tr of [...result.trades,result.position].filter(Boolean)){
  const i=bars.findIndex(b=>b.time===tr.from)
  if(i<0)continue
  c.fillStyle=tr.side>0?'#6cf7cb':'#ffabb4'
  c.fillText(tr.side>0?'▲':'▼',x(i)-4,tr.side>0?y(bars[i].low)+13:y(bars[i].high)-6)
 }
 draw=event=>{
  const index=Math.max(0,Math.min(bars.length-1,Math.floor((event.offsetX-8)/step)))
  const b=bars[index]
  $('readout').textContent=stamp(b.time)+' UTC   O '+price(b.open)+'   H '+price(b.high)+'   L '+price(b.low)+'   C '+price(b.close)
 }
 draw({offsetX:width})
 const preview=document.createElement('canvas')
 preview.width=256;preview.height=144
 const m=preview.getContext('2d')
 m.fillStyle='#061427';m.fillRect(0,0,256,144)
 m.drawImage(chart,0,0,chart.width*(width-82)/width,chart.height,0,26,256,120)
 m.fillStyle='#83f3cf';m.font='bold 16px sans-serif';m.fillText(pairName()+' · 15m · '+stamp(result.last.time+900).slice(11)+' UTC',8,20)
 window.jarvisOffice.market=preview
 window.dispatchEvent(new Event('jarvis-tasks'))
}
chart.onpointermove=e=>draw?.(e)
new ResizeObserver(paint).observe(chart)
async function refresh(){
 const id=++serial,symbol=pair.value
 $('deskUpdate').disabled=true
 $('marketStatus').textContent=t('Загрузка свечей…','Loading bars…')
 try{
  const response=await fetch('/candles/'+symbol)
  if(!response.ok)throw Error()
  const data=await response.json()
  if(id!==serial||data.symbol!==symbol)return
  result=replay(data.bars)
  source=data.source
  $('dataPanel').hidden=false
  metrics();paint()
  const age=Date.now()/1000-result.last.time-900
  $('marketStatus').textContent=age>1200?t('Данные устарели. Смотрите время UTC.','Stale data. Check the UTC time.'):t('Закрытые свечи · обновление раз в минуту','Closed candles · refreshes every minute')
 }catch{
  if(id===serial)$('marketStatus').textContent=result?t('Ошибка обновления. На экране предыдущие данные.','Refresh failed. Showing previous data.'):t('Нет данных. Проверьте сеть и повторите.','No data. Check the connection and retry.')
 }finally{if(id===serial)$('deskUpdate').disabled=false}
}
pair.onchange=()=>{
 result=null;draw=null
 window.jarvisOffice.market=null
 window.dispatchEvent(new Event('jarvis-tasks'))
 $('dataPanel').hidden=true
 refresh()
}
$('openDesk').onclick=()=>{
 panel.showModal()
 refresh()
 timer=setInterval(()=>{if(!document.hidden)refresh()},60000)
}
$('deskUpdate').onclick=refresh
$('deskClose').onclick=()=>panel.close()
panel.onclose=()=>{serial++;clearInterval(timer)}
document.addEventListener('visibilitychange',()=>{
 if(panel.open&&!document.hidden&&!$('deskUpdate').disabled)refresh()
})
$('deskCSV').onclick=()=>{
 const lines=['symbol,source,open_utc,close_utc,side,quantity,entry,stop,target,exit,reason,net_usd']
 for(const tr of result.trades)lines.push([pairName(),source,stamp(tr.from),stamp(tr.to),side(tr),tr.qty,tr.entry,tr.stop,tr.target,tr.exit,tr.reason,tr.pnl].join(','))
 const a=document.createElement('a')
 a.href=URL.createObjectURL(new Blob([lines.join('\r\n')],{type:'text/csv'}))
 a.download='paper-'+pair.value+'-15m.csv';a.click()
 setTimeout(()=>URL.revokeObjectURL(a.href),5000)
}
$('deskText').onclick=()=>{
 if($('task').value.trim()&&!confirm(t('Заменить черновик?','Replace draft?')))return
 panel.close();$('solo').click();$('role').value=1;$('role').dispatchEvent(new Event('change'))
 const {last,trades,equity,drawdown}=result
 $('task').value=[t('Проверь ограничения демотеста без торговых рекомендаций.','Review this simulation and its limitations without trading advice.'),pairName(),$('where').textContent,
 'O/H/L/C '+[last.open,last.high,last.low,last.close].join(' / '),
 'EMA 9/21/50 '+[last.fast,last.mid,last.slow].map(n=>price(n)).join(' / '),
 'RSI '+num(last.rsi)+' MACD Δ '+price(last.hist)+' ATR '+price(last.atr),
 'USD 10000 → '+num(equity)+' · DD '+num(drawdown*100)+'% · N='+trades.length,$('openPos').textContent].join('\n')
 $('task').focus()
}
