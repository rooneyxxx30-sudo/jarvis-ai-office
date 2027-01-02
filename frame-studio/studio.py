import connections,local_ai
from pathlib import Path
from http.server import ThreadingHTTPServer,BaseHTTPRequestHandler
import json,os,re,shutil,subprocess,uuid,webbrowser,urllib.request,tempfile,threading,mimetypes
os.chdir(Path(__file__).resolve().parent)
M=Path('media')
F=shutil.which('ffmpeg')
if not F:
 import imageio_ffmpeg
 F=imageio_ffmpeg.get_ffmpeg_exe()
def run(*args):
 p=subprocess.run([F,'-nostdin','-loglevel','error','-y',*map(str,args)],capture_output=True,timeout=600)
 if p.returncode:raise ValueError('Ошибка обработки файла. Проверьте формат и длительность.')
def media(n):
 if not re.fullmatch(r'[\w -]+\.(mp4|mp3|jpg)',n) or not (M/n).is_file():raise ValueError('Файл не найден')
 return M/n
def render(d):
 size={'16:9':'1280:720','9:16':'720:1280','1:1':'960:960'}[d['ratio']]
 with tempfile.TemporaryDirectory(dir='.') as tmp:
  folder=Path(tmp)
  lines=[];frames=0;elapsed=0;cache={}
  for i,s in enumerate(d['clips']):
   file=media(s['n'])
   elapsed+=float(s['b'])
   length=round(elapsed*24)-frames
   if not 1<=length<=14400:raise ValueError('Неверная длина сцены')
   frames+=length
   key=(file,s['a'],length)
   if key in cache:
    lines.append(cache[key]);continue
   dst=folder/f'{i}.mp4'
   run('-ss',max(0,float(s['a'])),'-i',file,'-frames:v',length,'-vf',f'scale={size}:force_original_aspect_ratio=increase,crop={size},setsar=1,fps=24,tpad=stop_mode=clone:stop_duration=1,format=yuv420p','-an','-c:v','libx264','-preset','veryfast',dst)
   if dst.stat().st_size<1000:raise ValueError('Пустая сцена')
   lines.append(f"file '{i}.mp4'")
   cache[key]=lines[-1]
  listfile=folder/'list.txt'
  listfile.write_text('\n'.join(lines))
  audio=['-stream_loop','-1','-i',media(d['music']),'-map','0:v','-map','1:a','-af','volume='+str(min(1,max(0,float(d['volume'])))),'-c:a','aac','-t',frames/24] if d['music'] else []
  run('-f','concat','-safe','0','-i',listfile,*audio,'-c:v','copy','-movflags','+faststart',folder/'film.mp4')
  os.replace(folder/'film.mp4','Film.mp4')
def plan(d):
 names=[media(n).name for n in d['names']]
 prompt='Edit a short film using file names only. Return JSON {"order":[0,1],"seconds":4} with selected zero-based indexes in narrative order and seconds per shot. Files: '+str(names)+' Request: '+d['prompt']
 if d.get('connection'):return connections.command('plan',dict(id=d['connection'],instruction=prompt,count=len(names)))
 body=dict(model=os.getenv('STUDIO_MODEL','qwen2.5:3b'),prompt=prompt,stream=False,format='json')
 try:
  with urllib.request.urlopen(urllib.request.Request('http://127.0.0.1:11434/api/generate',json.dumps(body).encode(),{'Content-Type':'application/json'}),timeout=120) as r:
   return json.loads(json.load(r)['response'])
 except Exception:raise ValueError('Запустите Ollama с моделью qwen2.5:3b или выберите «Локально».')
lock=threading.Lock()
class Handler(BaseHTTPRequestHandler):
 def reply(self,data):
  b=json.dumps(data).encode()
  self.send_response(200);self.send_header('Content-Type','application/json');self.send_header('Content-Length',str(len(b)));self.end_headers();self.wfile.write(b)
 def valid(self):return self.headers.get('Host')==host
 def do_GET(self):
  if not self.valid():return self.send_error(403)
  from urllib.parse import unquote
  n=unquote(self.path.split('?')[0][1:])
  if n=='files':return self.reply(sorted(p.name for p in M.iterdir() if p.suffix in ['.mp4','.mp3']))
  try:
   p=Path(n or 'index.html') if n in ('','Film.mp4','project.json') else media(n)
   if n=='project.json' and not p.exists():return self.reply(None)
   f=p.open('rb')
  except Exception:return self.send_error(404)
  with f:
   size=p.stat().st_size
   r=re.match(r'bytes=(\d+)-(\d*)',self.headers.get('Range',''))
   a,b=(int(r[1]),min(size-1,int(r[2] or size-1))) if r else (0,size-1)
   if a>b:return self.send_error(416)
   self.send_response(206 if r else 200)
   if r:self.send_header('Content-Range',f'bytes {a}-{b}/{size}')
   self.send_header('Accept-Ranges','bytes');self.send_header('Cache-Control','no-store');self.send_header('Content-Length',str(b-a+1));self.send_header('Content-Type',mimetypes.guess_type(p.name)[0] or 'application/octet-stream');self.end_headers()
   f.seek(a)
   while a<=b:
    buf=f.read(min(262144,b-a+1))
    if not buf:break
    self.wfile.write(buf);a+=len(buf)
 def do_POST(self):
  if not self.valid() or self.headers.get('Origin')!='http://'+host or self.headers.get('X-Studio')!='1':return self.send_error(403)
  try:
   length=int(self.headers['Content-Length'])
   if self.path.startswith('/voice/'):
    if not 0<length<=8000000:raise ValueError('Запишите команду короче 20 секунд')
    return self.reply(local_ai.transcribe(self.path.split('/')[-1],self.rfile.read(length),F))
   if self.path.startswith('/import/'):
    from urllib.parse import unquote
    name=re.sub(r'[^\w -]','',Path(unquote(self.path[8:])).stem)[:40]+'-'+uuid.uuid4().hex[:5]
    with tempfile.TemporaryDirectory(dir='.') as t:
     src=Path(t)/'source'
     with src.open('wb') as f:
      while length:
       buf=self.rfile.read(min(length,1048576))
       if not buf:raise ValueError('Загрузка прервана')
       f.write(buf);length-=len(buf)
     opts=['-protocol_whitelist','file,pipe','-i',src]
     if self.headers.get('Content-Type','').startswith('audio'):
      run(*opts,'-vn',M/(name+'.mp3'));return self.reply(name+'.mp3')
     run(*opts,'-an','-vf',"scale='min(1920,iw)':-2:force_original_aspect_ratio=decrease:force_divisible_by=2,format=yuv420p",'-c:v','libx264','-preset','veryfast',Path(t)/'v.mp4')
     run('-i',Path(t)/'v.mp4','-frames:v','1',M/(name+'.jpg'))
     os.replace(Path(t)/'v.mp4',M/(name+'.mp4'));return self.reply(name+'.mp4')
   d=json.loads(self.rfile.read(length))
   if self.path.startswith('/keys/'):
    try:return self.reply(connections.command(self.path[6:],d))
    except ValueError as e:return self.reply({'error':str(e)})
    except Exception:return self.reply({'error':'Ошибка хранилища подключений.'})
   if self.path=='/vision':return self.reply(local_ai.order([media(n) for n in d['names']],F))
   if self.path=='/wan':
    exe=Path('.wan/Scripts/python.exe').resolve()
    if not exe.exists():raise ValueError('Для генерации сначала запустите Install-Wan.cmd на ПК с NVIDIA.')
    from sequence import plan as segments
    parts=segments(d['seconds'],d['prompt'])
    name='Wan-'+uuid.uuid4().hex[:8]
    with lock,tempfile.TemporaryDirectory(dir='.') as tmp:
     temp=Path(tmp)/'scene.mp4'
     result=subprocess.run([str(exe),'wan.py',str(tmp)],input=json.dumps(d).encode())
     if result.returncode==3:raise ValueError('CUDA недоступна. Проверьте видеокарту NVIDIA.')
     if result.returncode:raise ValueError('Wan не создал сцену. Подробности в консоли.')
     files=Path(tmp)/'scenes.txt'
     files.write_text(''.join(f"file '{i}.mp4'\n" for i in range(len(parts))))
     run('-f','concat','-safe','1','-i',files,'-c:v','copy',temp)
     run('-i',temp,'-frames:v','1',M/(name+'.jpg'))
     os.replace(temp,M/(name+'.mp4'))
    return self.reply(name+'.mp4')
   if self.path=='/plan':return self.reply(plan(d))
   with lock:
    if self.path=='/render':render(d)
    elif self.path=='/save':
     Path('project.tmp').write_text(json.dumps(d));os.replace('project.tmp','project.json')
    else:return self.send_error(404)
   self.reply(True)
  except Exception as e:self.reply({'error':str(e)})
host='127.0.0.1:8765'
srv=ThreadingHTTPServer(('127.0.0.1',8765),Handler)
print('http://'+host,flush=True)
if not os.getenv('NO_OPEN'):webbrowser.open('http://'+host)
srv.serve_forever()
