// Only use the loopback Ollama service. Never forward cloud credentials.
const endpoint='http://127.0.0.1:11434/api/'
export async function installed(request){
  try{
    const response=await request(endpoint+'tags',{redirect:'error',signal:AbortSignal.timeout(1800)})
    if(!response.ok)return []
    const {models}=await response.json()
    return models.filter(m=>typeof m.name==='string' && !m.remote_host && !m.remote_model &&
      !/cloud/i.test(m.name) && m.size>0).map(m=>'Ollama · '+m.name)
  }catch{return []}
}
export async function localReply(request,provider,content){
  if(!(await installed(request)).includes(provider))return null
  const response=await request(endpoint+'chat',{
    method:'POST',redirect:'error',signal:AbortSignal.timeout(180000),
    headers:{'content-type':'application/json'},
    body:JSON.stringify({model:provider.slice('Ollama · '.length),stream:false,
      messages:[{role:'user',content}],options:{num_predict:1024}})
  })
  if(!response.ok)throw Error('Ollama request failed')
  return (await response.json()).message?.content?.trim()
}
