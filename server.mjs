import {makeFeed} from './candles.mjs'
import {spawn} from 'node:child_process'
import {installed, localReply} from './local.mjs'
import {createServer} from 'node:http'
import {readFile} from 'node:fs/promises'
import {extname} from 'node:path'
import {pathToFileURL} from 'node:url'

const providers = {
  OpenAI:'https://api.openai.com/v1/chat/completions',
  DeepSeek:'https://api.deepseek.com/chat/completions',
  Qwen:'https://dashscope-intl.aliyuncs.com/compatible-mode/v1/chat/completions',
  Claude:'https://api.anthropic.com/v1/messages'
}
const roles = ['Analyst','Paper trading tutor (fictional practice only)','Developer','Designer','Project coordinator','Secretary','Marketing strategist','Social media editor','Video editor']
export function office(env=process.env, request=fetch, port=8787){
  const enabled=Object.keys(providers).filter(p=>env[p.toUpperCase()+'_KEY'] && env[p.toUpperCase()+'_MODEL'])
  const host='127.0.0.1:'+port
  const candles=makeFeed(request)
  let busy=false
  return createServer(async(req,res)=>{
    function reply(code,value,type='application/json'){
      res.writeHead(code,{'Content-Type':type,'Cache-Control':'no-store','X-Content-Type-Options':'nosniff',
        'Content-Security-Policy':"default-src 'self'; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'; object-src 'none'; base-uri 'none'"})
      res.end(type==='application/json'?JSON.stringify(value):value)
    }
    if(req.headers.host!==host) return reply(403,{})
    if(req.method==='GET'){
      if(/^\/candles\/(BTC|ETH|SOL|EUR)$/.test(req.url)){
        if(req.headers['sec-fetch-site']==='cross-site')return reply(403,{})
        try{return reply(200,await candles(req.url.split('/')[2]))}catch{return reply(503,{})}
      }
      if(req.url==='/local') return reply(200,await installed(request))
      if(req.url==='/models') return reply(200,enabled)
      const file=req.url==='/'?'/index.html':req.url
      if(!/^\/(vendor\/)?[\w.-]+\.(js|html|css)$/.test(file)) return reply(404,{})
      try{return reply(200,await readFile(new URL('./public'+file, import.meta.url)),{'.html':'text/html','.js':'text/javascript','.css':'text/css'}[extname(file)]+'; charset=utf-8')}
      catch{return reply(404,{})}
    }
    if(req.method!=='POST'||req.url!=='/run'||req.headers.origin!=='http://'+host||req.headers['content-type']!=='application/json')return reply(403,{})
    if(busy)return reply(429,{})
    busy=true
    try{
      let raw=''
      req.setEncoding('utf8')
      for await(const part of req){raw+=part;if(raw.length>104000)return reply(413,{})}
      const {provider:p,task,role,lang}=JSON.parse(raw)
      const local=typeof p==='string' && p.startsWith('Ollama · ')
      if((!local&&!enabled.includes(p))||!Number.isInteger(role)||!roles[role]||typeof task!=='string'||!task.trim()||task.length>17000)return reply(400,{})
      const content='You are a '+roles[role]+'. Produce a text draft only. You cannot take external actions. Reply in '+(lang==='ru'?'Russian':'English')+'. Task: '+task
      if(local){
        const answer=await localReply(request,p,content)
        if(!answer)return reply(answer===null?400:502,{})
        return reply(200,{answer})
      }
      const key=env[p.toUpperCase()+'_KEY'], claude=p==='Claude'
      const headers={'content-type':'application/json',...(claude?{'x-api-key':key,'anthropic-version':'2023-06-01'}:{authorization:'Bearer '+key})}
      const response=await request(providers[p],{method:'POST',headers,redirect:'error',signal:AbortSignal.timeout(90000),
        body:JSON.stringify({model:env[p.toUpperCase()+'_MODEL'],messages:[{role:'user',content}],...p==='OpenAI'?{max_completion_tokens:2000}:{max_tokens:2000}})})
      if(!response.ok)return reply(502,{})
      const result=await response.json()
      const answer=claude?result.content.find(x=>x.type==='text')?.text:result.choices[0].message.content
      if(typeof answer!=='string'||!answer.trim())return reply(502,{})
      reply(200,{answer})
    }catch(e){reply(e instanceof SyntaxError?400:502,{})}finally{busy=false}
  })
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url)
  office().on('error',e=>{
    console.error(e.code==='EADDRINUSE'?'Port 8787 is in use. Close the other server and retry.':e.message)
    process.exitCode=1
  }).listen(8787,'127.0.0.1',()=>{
    const url='http://127.0.0.1:8787'
    console.log('Jarvis 0.4.1 • '+url)
    if(process.platform==='win32'&&process.argv.includes('--open')){
      spawn('explorer.exe',[url],{stdio:'ignore'}).on('error',()=>console.log('Open '+url)).unref()
    }
  })
