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
