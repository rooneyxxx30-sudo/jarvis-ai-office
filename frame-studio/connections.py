import os, json, re, uuid, urllib.request, urllib.error, urllib.parse
from pathlib import Path
from threading import RLock

SERVICES={
 'Gemini':'https://generativelanguage.googleapis.com/v1beta/openai',
 'DeepSeek':'https://api.deepseek.com',
 'Llama · Groq':'https://api.groq.com/openai/v1',
 'OpenAI':'https://api.openai.com/v1',
 'OpenRouter':'https://openrouter.ai/api/v1',
 'Другой API':'',
 'Coinbase':''
}
lock=RLock()
memory={}
disk=os.name=='nt'
if disk:
 import win32crypt
 path=Path(os.environ['LOCALAPPDATA'])/'FrameStudio'/'connections.bin'

def read():
 if not disk:return memory.copy()
 if not path.exists():return {}
 try:return json.loads(win32crypt.CryptUnprotectData(path.read_bytes(),None,None,None,1)[1])
 except Exception:raise ValueError('Не удалось открыть хранилище Windows. Проверьте учётную запись.')

def write(items):
 if not disk:
  memory.clear();memory.update(items);return
 path.parent.mkdir(parents=True,exist_ok=True)
 tmp=path.with_suffix('.tmp')
 tmp.write_bytes(win32crypt.CryptProtectData(json.dumps(items).encode(),'Frame Studio',None,None,None,1))
 os.replace(tmp,path)

def command(op,d):
 with lock:
  items=read()
  if op=='add':
   service=d['service']
   url=SERVICES[service]
   secret=d['secret'].strip()
   label=d['label'].strip() or service
   model=d['model'].strip()
   if not secret or len(secret)>8192 or len(label)>160:raise ValueError('Укажите ключ и короткое название.')
   if service=='Coinbase':
    model=''
    if not d.get('label','').strip():raise ValueError('Введите ID ключа Coinbase или название.')
   else:
    if not model or len(model)>200:raise ValueError('Укажите идентификатор модели.')
    if not re.fullmatch('[!-~]+',secret):raise ValueError('Проверьте формат ключа.')
    if service=='Другой API':
     url=d['url'].strip().rstrip('/')
     u=urllib.parse.urlsplit(url)
     if u.scheme!='https' or not u.hostname or u.username is not None or u.query or u.fragment or not re.fullmatch(r'https://[a-zA-Z0-9.-]+(:[0-9]+)?(/[a-zA-Z0-9._~-]+)*',url) or url.endswith('/chat/completions'):
      raise ValueError('Нужен базовый HTTPS URL без параметров и /chat/completions.')
   k=uuid.uuid4().hex
   items[k]=dict(service=service,label=label,model=model,url=url,secret=secret)
   write(items)
   return dict(id=k)
  if op=='delete':
   items.pop(d['id'],None);write(items);return True
  if op=='list':
   return dict(services=SERVICES,persistent=disk,items=[dict(id=k,**{a:v[a] for a in ('label','model','url','service')}) for k,v in items.items()])
  item=items.get(d['id'])
  if not item or item['service']=='Coinbase':raise ValueError('Выберите подключение ИИ.')
 if op=='test':
  result=chat(item,'Respond with the single word OK.')
  if not result:raise ValueError('Пустой ответ модели.')
  return True
 if op!='plan':raise ValueError('Неизвестная операция')
 s=chat(item,d['instruction'])
 try:
  data=json.loads(s[s.index('{'):s.rindex('}')+1])
  return {'order':[i for i in data['order'][:40] if type(i)==int and 0<=i<d['count']],'seconds':float(data.get('seconds',4))}
 except Exception:raise ValueError('Модель не вернула план монтажа. Уточните команду.')

class NoRedirect(urllib.request.HTTPRedirectHandler):
 def redirect_request(self,*args):return None

def chat(item,prompt):
 payload={'model':item['model'],'messages':[{'role':'user','content':prompt}]}
 try:
  req=urllib.request.Request(item['url']+'/chat/completions',json.dumps(payload).encode(),{'Content-Type':'application/json','Authorization':'Bearer '+item['secret']})
  with urllib.request.build_opener(NoRedirect()).open(req,timeout=100) as response:
   return json.loads(response.read(2000000))['choices'][0]['message']['content'].strip()
 except urllib.error.HTTPError as e:
  raise ValueError({401:'Ключ отклонён.',403:'Нет доступа к модели.',404:'Проверьте адрес и ID модели.',429:'Исчерпан лимит запросов.'}.get(e.code,'Ошибка провайдера HTTP '+str(e.code))) from None
 except Exception:raise ValueError('Нет ответа. Проверьте сеть и совместимость API.') from None
