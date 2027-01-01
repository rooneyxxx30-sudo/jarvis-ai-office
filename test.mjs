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
