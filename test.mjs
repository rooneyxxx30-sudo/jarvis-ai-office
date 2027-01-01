import test from 'node:test'
import assert from 'node:assert/strict'
import {office} from './server.mjs'
test('Local server and four simulated provider responses',async t=>{
 const providers=['OpenAI','Qwen','Claude','DeepSeek']
 const env={}
 for(const p of providers){
   env[p.toUpperCase()+'_KEY']='test-secret'
   env[p.toUpperCase()+'_MODEL']='test-model'
 }
 let calls=0
 const fake=async(url,options)=>{
   calls++
   assert.equal(JSON.parse(options.body).model,'test-model')
   assert.match(JSON.parse(options.body).messages[0].content,/Video editor/)
   const claude=url.includes('anthropic')
   assert.equal(claude?options.headers['x-api-key']:options.headers.authorization,claude?'test-secret':'Bearer test-secret')
   return Response.json(claude?{content:[{type:'text',text:'ok'}]}:{choices:[{message:{content:'ok'}}]})
 }
 const server=office(env,fake,18987)
 await new Promise(resolve=>server.listen(18987,'127.0.0.1',resolve))
 t.after(()=>server.close())
 const base='http://127.0.0.1:18987'
 assert.deepEqual((await (await fetch(base+'/models')).json()).sort(),providers.sort())
 for(const path of ['/.env','/server.mjs','/vendor/LICENSE','/.git/config'])assert.equal((await fetch(base+path)).status,404)
 for(const path of ['/','/office3d.js','/app.js','/vendor/OrbitControls.js','/vendor/three.module.min.js','/vendor/three.core.min.js'])assert.equal((await fetch(base+path)).status,200)
 const send=(provider,role=8,origin=base)=>fetch(base+'/run',{method:'POST',headers:{origin,'content-type':'application/json'},body:JSON.stringify({provider,task:'draft',role})})
 assert.equal((await send('OpenAI',1,'https://example.org')).status,403)
 assert.equal((await send('OpenAI',11)).status,400)
 assert.equal((await send('unknown')).status,400)
 for(const p of providers)assert.deepEqual(await (await send(p)).json(),{answer:'ok'})
 assert.equal(calls,4)
})

import {route,captions} from './public/workflow.js'
test('Spoken and typed commands in both languages',()=>{
 for(const [i,name] of ['аналитику','трейдеру','программисту','дизайнеру','Джарвис','секретарю','маркетологу','соцсети','монтажеру'].entries()){
   assert.deepEqual(route('Джарвис, поручи '+name+': подготовь отчёт'),{role:i,task:'подготовь отчёт'})
 }
 assert.deepEqual(route('Jarvis, video editor, draft an intro'),{role:8,task:'draft an intro'})
 assert.equal(route('My video editor is ready').role,null)
})
test('SRT timestamps fit the requested duration',()=>{
 const out=captions('Hello! Second line. Третья фраза.',75)
 assert.match(out,/^1\n00:00:00,000 --> /)
 assert.match(out,/ --> 00:01:15,000\nТретья фраза./)
 assert.throws(()=>captions(' ',30))
 assert.throws(()=>captions('Example',0))
 assert.throws(()=>captions('word '.repeat(80),5))
})
test('Ollama: installed model, no secrets, reject unknown and remote models',async t=>{
 let chats=0
 const local=async(url,options)=>{
   assert.equal(options.redirect,'error')
   if(url==='http://127.0.0.1:11434/api/tags')return Response.json({models:[
     {name:'test:1b',size:100},{name:'test:cloud',size:1},{name:'other',size:1,remote_host:'example.org'}]})
   assert.equal(url,'http://127.0.0.1:11434/api/chat')
   assert.equal(options.headers.authorization,undefined)
   assert.equal(JSON.parse(options.body).model,'test:1b')
   chats++
   return Response.json({message:{content:'Привет'}})
 }
 const server=office({},local,18988)
 await new Promise(resolve=>server.listen(18988,'127.0.0.1',resolve))
 t.after(()=>server.close())
 const origin='http://127.0.0.1:18988'
 const send=provider=>fetch(origin+'/run',{method:'POST',headers:{origin,'content-type':'application/json'},body:JSON.stringify({provider,role:4,task:'hello'})})
 assert.deepEqual(await (await fetch(origin+'/local')).json(),['Ollama · test:1b'])
 for(const name of ['test:cloud','unknown','other'])assert.equal((await send('Ollama · '+name)).status,400)
 assert.deepEqual(await (await send('Ollama · test:1b')).json(),{answer:'Привет'})
 assert.equal(chats,1)
})

import {templates,teamTask,stagePrompt,approve,reopen,report} from './public/team.js'

test('A project advances only after a reviewed response and survives reloads',()=>{
 const task=teamTask('Demo',templates[0].roles)
 assert.throws(()=>approve(task))
 assert.equal(task.role,0)
 task.answer='Research notes'
 approve(task)
 assert.equal(task.role,8)
 assert.equal(task.answer,'')
 assert.match(stagePrompt(task,'en'),/Research notes/)
 task.answer='Edited script'
 approve(task)
 const next=JSON.parse(JSON.stringify(task))
 assert.equal(next.role,7)
 const prompt=stagePrompt(next,'ru')
 assert.match(prompt,/Demo/)
 assert.match(prompt,/Edited script/)
 assert.doesNotMatch(prompt,/Research notes/)
 next.answer='Caption'
 approve(next)
 assert.equal(next.done,true)
 assert.throws(()=>approve(next))
 const text=report(next,Array.from({length:9},(_,i)=>String(i)),'en')
 assert.match(text,/Research notes[\s\S]+Edited script[\s\S]+Caption/)
 reopen(next)
 assert.equal(next.done,false)
 assert.equal(next.answer,'Caption')
 reopen(next)
 assert.equal(next.role,8)
 assert.equal(next.answer,'Edited script')
})
test('Team size, role and handoff length limits',()=>{
 for(const plan of [[0],[0,1,2,3,4,5],[0,9],[1,-1],[0,'1']])assert.throws(()=>teamTask('x',plan))
 const item=teamTask('a'.repeat(4000),[4,0,1,2,3])
 item.answer='x'.repeat(12001)
 assert.throws(()=>approve(item))
 item.answer='x'.repeat(12000)
 approve(item)
 assert.ok(stagePrompt(item,'ru').length<=16500)
})

import {autoPrompt,execute,suggest} from './public/autopilot.js'

test('Jarvis plans in both languages without external calls',()=>{
 for(const [brief,expected] of [
  ['Сделай ролик для Instagram',[0,8,7]],['Fix a Python bug',[4,2,0]],
  ['Подготовь макет',[6,3,0]],['Marketing plan',[6,3,7]],
  ['Сравни два подхода',[0,5]],['Paper trading example',[0,1,5]],
  ['Help me plan',[4,0,5]]
 ])assert.deepEqual(suggest(brief),expected)
})
const project=()=>({...teamTask('Видео',[0,8,7]),auto:true})
const options={provider:'Local test',lang:'ru',paused:()=>false,checkpoint:()=>true}
test('Autopilot passes drafts, pins provider, stops for final review',async()=>{
 const item=project(),calls=[]
 const result=await execute(item,{...options,request:async data=>{
  calls.push(data)
  return 'draft '+calls.length
 }})
 assert.equal(result,'review')
 assert.deepEqual(calls.map(c=>c.role),[0,8,7])
 assert.ok(calls.every(c=>c.provider===options.provider))
 assert.match(calls[1].task,/draft 1/)
 assert.match(calls[2].task,/draft 2/)
 assert.doesNotMatch(calls[2].task,/draft 1/)
 assert.equal(item.done,false)
 assert.equal(item.answer,'draft 3')
 assert.equal(item.history.length,2)
 assert.ok(item.history.every(h=>h.automatic))
 assert.throws(()=>approve(item,true))
 await assert.rejects(execute(item,options))
 approve(item)
 assert.equal(item.done,true)
 assert.equal(item.history[2].automatic,false)
})
test('Pause, failed step and explicit resume do not repeat completed calls',async()=>{
 const item=project(),calls=[]
 const request=async ({role})=>{calls.push(role);return 'ok'}
 const outcome=await execute(item,{...options,request,paused:()=>calls.length>0})
 assert.equal(outcome,'paused')
 const restored=JSON.parse(JSON.stringify(item))
 await assert.rejects(execute(restored,{...options,request:async()=>{throw Error('offline')}}))
 assert.equal(restored.role,8)
 await execute(restored,{...options,request})
 assert.deepEqual(calls,[0,8,7])
})
test('No automatic retries or silent truncation on limits',async()=>{
 const item=project()
 let calls=0
 const request=async()=>{calls++;return 'x'.repeat(12001)}
 assert.equal(await execute(item,{...options,request}),'long')
 assert.equal(item.answer.length,12001)
 assert.equal(calls,1)
 const full=project()
 assert.equal(await execute(full,{...options,request:async()=>'brief',checkpoint:()=>false}),'storage')
 assert.equal(full.history.length,1)
 assert.ok(autoPrompt({...full,task:'a'.repeat(4000),history:[{answer:'x'.repeat(12000),automatic:true}]},'en').length<=17000)
 await assert.rejects(execute({...project(),plan:[0,1,2,3,4,5]},{...options,request}))
 assert.equal(calls,1)
})

test('End-to-end handoff through the HTTP server with a simulated model',async t=>{
 const prompts=[]
 const mock=async(url,options)=>{
   assert.equal(url,'https://api.openai.com/v1/chat/completions')
   prompts.push(JSON.parse(options.body).messages[0].content)
   return Response.json({choices:[{message:{content:'output-'+prompts.length}}]})
 }
 const server=office({OPENAI_KEY:'test-only',OPENAI_MODEL:'mock'},mock,18989)
 await new Promise(resolve=>server.listen(18989,'127.0.0.1',resolve))
 t.after(()=>server.close())
 const origin='http://127.0.0.1:18989'
 const request=async body=>{
   const response=await fetch(origin+'/run',{method:'POST',headers:{origin,'content-type':'application/json'},body:JSON.stringify(body)})
   assert.equal(response.status,200)
   return (await response.json()).answer
 }
 const item=project()
 assert.equal(await execute(item,{...options,request,provider:'OpenAI'}),'review')
 assert.match(prompts[0],/Analyst/)
 assert.match(prompts[1],/Video editor[\s\S]*output-1/)
 assert.match(prompts[2],/Social media editor[\s\S]*output-2/)
 assert.equal(item.answer,'output-3')
 assert.equal(item.done,false)
})

import {makeFeed,normalize} from './candles.mjs'
import {direction,exitAt,replay} from './public/replay.js'
const sample=Array.from({length:80},(_,i)=>[900*(i+1),100,102,98,101,5])
test('Both candle formats normalize to closed bars only',()=>{
 const data={result:{XXBTZUSD:sample,last:0}}
 const closed=normalize(data,'Kraken',900*81)
 assert.equal(closed.length,79)
 const cb=sample.map(([t,o,h,l,c,v])=>[t,l,h,o,c,v]).reverse()
 assert.deepEqual(normalize(cb,'Coinbase',900*80),closed)
 assert.throws(()=>normalize({result:{X:[...sample.slice(0,5),...sample.slice(6)]}},'Kraken'))
 const r=replay(closed)
 assert.equal(r.trades.length,0)
 assert.equal(r.equity,10000)
 assert.equal(r.last.atr,4)
 assert.equal(r.last.rsi,50)
})
test('Data feed fails closed, caches by pair and never substitutes a stablecoin for USD',async()=>{
 const urls=[]
 const feed=makeFeed(async (url,opt)=>{
   urls.push(url)
   assert.equal(opt.redirect,'error')
   if(url.includes('kraken'))throw Error('unavailable')
   return Response.json(sample.map(([t,o,h,l,c,v])=>[t,l,h,o,c,v]))
 })
 await assert.rejects(feed('BAD'))
 await assert.rejects(feed('EUR'))
 assert.equal(urls.length,1)
 assert.equal((await feed('BTC')).source,'Coinbase')
 await feed('BTC')
 assert.equal(urls.length,3)
 assert.ok(urls[2].includes('/BTC-USD/'))
})
test('Trend and momentum filters agree for mirrored long and short candidates',()=>{
 const s={fast:101,mid:100,slow:99,close:100.2,open:100,rsi:55,hist:.2,atr:1}
 assert.equal(direction(s,{rsi:54,hist:.1}),1)
 assert.equal(direction({...s,atr:4},{rsi:54,hist:.1}),0)
 assert.equal(direction({...s,fast:99,slow:101,close:99.8,rsi:45,hist:-.2},{rsi:46,hist:-.1}),-1)
})
test('Paper exit handles gaps, stop priority and short targets',()=>{
 const both={open:100,high:104,low:96}
 const buy={side:1,stop:98,target:103}
 const sell={side:-1,stop:102,target:97}
 assert.deepEqual(exitAt(buy,both,{}),[98,'SL'])
 assert.deepEqual(exitAt(sell,both,{}),[102,'SL'])
 assert.deepEqual(exitAt(sell,{...both,high:101},{}),[97,'TP'])
 assert.deepEqual(exitAt(buy,{...both,open:94},{}),[94,'SL'])
})

import {advance,cycle} from './paper.mjs'
import * as disk from 'node:fs/promises'
import {tmpdir} from 'node:os'
const paperBars=Array.from({length:200},(_,i)=>[900*(100+i),100,101,99,100])
const snap=bars=>({source:'Kraken',symbol:'BTC',bars})
test('Worker starts flat and closes a restored position once',()=>{
 const init=advance(snap(paperBars.slice(0,100)),null,180000)
 assert.equal(init.closed,0)
 init.state.position={side:1,qty:1,entry:100,stop:95,target:100.5,from:init.last}
 const restored=JSON.parse(JSON.stringify(init))
 const part=advance(snap(paperBars.slice(0,101)),restored,180900)
 assert.equal(part.closed,1)
 assert.equal(part.trades[0].reason,'TP')
 assert.equal(advance(snap(paperBars.slice(0,101)),part,180905),part)
 assert.deepEqual(advance(snap(paperBars),part,270000),advance(snap(paperBars),init,270000))
 assert.throws(()=>advance(snap(paperBars),part,275000),/stale/)
 assert.throws(()=>advance(snap(paperBars.slice(110)),part,270000),/gap/)
 assert.throws(()=>advance({...snap(paperBars),source:'Coinbase'},part,270000),/changed/)
})
test('Worker preserves disk state after bad data or corrupt file',async t=>{
 const dir=await disk.mkdtemp(tmpdir()+'/jarvis-')
 t.after(()=>disk.rm(dir,{recursive:true,force:true}))
 const run=now=>cycle(dir,async()=>snap(paperBars),now,['BTC'])
 assert.equal((await run(270000)).pairs.BTC.equityUSD,10000)
 const file=dir+'/BTC.json',before=await disk.readFile(file,'utf8')
 assert.match((await run(276000)).pairs.BTC.error,/stale/)
 assert.equal(await disk.readFile(file,'utf8'),before)
 await disk.writeFile(file,'null')
 assert.match((await run(270000)).pairs.BTC.error,/Invalid/)
 assert.equal(await disk.readFile(file,'utf8'),'null')
})
