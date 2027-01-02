"""Local models. Download fixed assets only after a user opens the feature."""
import hashlib, json, os, subprocess, tempfile, threading, urllib.request, zipfile
from pathlib import Path
from functools import lru_cache

ROOT=Path(os.getenv('LOCALAPPDATA',Path.home()))/'FrameStudio'/'models'
ASSETS={
 'ru':('vosk-model-small-ru-0.22','961d5ff98a17f4aa6de69864d0aa71fa5bac682301d2b5d17a3f24c5c99a46d4'),
 'en':('vosk-model-small-en-us-0.15','30f26242c4eb449f948e42cb302dd7a686cb29a3423a8367f99ff41780942498'),
 'vision':('mobilenetv2-12-int8.onnx','cc028fe6cae7bc11a4ff53cfc9b79c920e8be65ce33a904ec3e2a8f66d77f95f')
}
mutex=threading.Lock()
def asset(kind):
 name,digest=ASSETS[kind]
 url=('https://media.githubusercontent.com/media/onnx/models/main/validated/vision/classification/mobilenet/model/'+name if kind=='vision' else 'https://alphacephei.com/vosk/models/'+name+'.zip')
 dest=ROOT/name
 with mutex:
  if dest.exists():return dest
  ROOT.mkdir(parents=True,exist_ok=True)
  with tempfile.TemporaryDirectory(dir=ROOT) as tmp:
   src=Path(tmp)/'data'
   try:
    with urllib.request.urlopen(url,timeout=90) as r,src.open('wb') as w:
     while data:=r.read(1024*256):w.write(data)
   except OSError:raise ValueError('Модель не скачана. Проверьте интернет и свободное место.')
   if hashlib.sha256(src.read_bytes()).hexdigest()!=digest:raise ValueError('Не удалось проверить файл модели. Загрузка отменена.')
   if kind=='vision':src.replace(dest)
   else:
    with zipfile.ZipFile(src) as z:z.extractall(tmp)
    (Path(tmp)/name).replace(dest)
 return dest

@lru_cache(1)
def network():
 import onnxruntime as ort
 opt=ort.SessionOptions();opt.intra_op_num_threads=2
 return ort.InferenceSession(str(asset('vision')),sess_options=opt,providers=['CPUExecutionProvider'])

def order(files,ff):
 import numpy as np
 model=network()
 scores=[]
 for f in files:
  rgb=subprocess.check_output([ff,'-v','error','-i',str(f.with_suffix('.jpg')),'-vf','scale=224:224','-frames:v','1','-pix_fmt','rgb24','-f','rawvideo','-'],timeout=30)
  im=np.frombuffer(rgb,dtype=np.uint8).reshape(224,224,3)/255
  im=((im-[.485,.456,.406])/[.229,.224,.225]).transpose(2,0,1)
  out=model.run(None,{'input':im[None].astype('float32')})[0][0]
  scores.append(out/(np.linalg.norm(out)+1e-8))
 if not scores:raise ValueError('Сначала добавьте видео.')
 sim=np.asarray(scores)@np.asarray(scores).T
 result=[0];pool=list(range(1,len(files)))
 while pool:
  i=min(pool,key=lambda j:sim[j,result].max());result.append(i);pool.remove(i)
 return result

@lru_cache(1)
def speech(lang):
 import vosk
 return vosk.Model(str(asset(lang)))

def transcribe(lang,data,ff):
 import vosk
 if lang not in ('ru','en'):raise ValueError('Выберите язык.')
 pcm=subprocess.run([ff,'-v','error','-protocol_whitelist','pipe','-i','pipe:0','-t','20','-ar','16000','-ac','1','-f','s16le','pipe:1'],input=data,capture_output=True,timeout=30,check=True).stdout
 rec=vosk.KaldiRecognizer(speech(lang),16000)
 parts=[]
 for k in range(0,len(pcm),8000):
  if rec.AcceptWaveform(pcm[k:k+8000]):parts.append(json.loads(rec.Result())['text'])
 parts.append(json.loads(rec.FinalResult())['text'])
 text=' '.join(parts).strip()
 if not text:raise ValueError('Речь не распознана. Попробуйте ещё раз.')
 return text
