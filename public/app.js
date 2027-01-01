import {route,captions} from './workflow.js'
const $=id=>document.getElementById(id)
const ru=localStorage.lang!=='en', t=(a,b)=>ru?a:b
document.documentElement.lang=t('ru','en')
$('resetCamera').textContent=t('Обзор','Home')
const roles=t('Аналитик|Трейдер · демо|Программист|Дизайнер|Джарвис|Секретарь|Маркетолог|Соцсети|Монтажёр','Analyst|Paper trader|Developer|Designer|Jarvis|Secretary|Marketing|Social media|Video editor').split('|')
let selected=-1, running=null
const list=JSON.parse(localStorage.jarvisTasks||'[]')
const models=await fetch('/models').then(r=>r.json())
const speech=window.SpeechRecognition||window.webkitSpeechRecognition
$('lang').textContent=ru?'EN':'RU'
$('lang').onclick=()=>{localStorage.lang=t('en','ru');location.reload()}
$('badge').textContent=t('09 АГЕНТОВ  /  ЛОКАЛЬНО','09 AGENTS  /  LOCAL')
$('title').textContent=t('Новая задача','New task')
$('task').placeholder=t('Например, напиши сценарий ролика на 30 секунд…','Write a script for a 30-second video…')
$('add').textContent=t('Добавить задачу','Add task')
$('example').textContent=t('Попробуйте «Джарвис, монтажёру, напиши сценарий о роботах»','Try “Jarvis, video editor, write a script about robots”')
$('seconds').textContent=t('Секунды','Seconds')
$('refresh').title=t('Найти модели Ollama','Find Ollama models')
$('srt').onclick=()=>{
 try{
  const srt=captions($('task').value,Number($('duration').value))
  const a=document.createElement('a')
  a.href=URL.createObjectURL(new Blob([srt],{type:'text/plain;charset=utf-8'}))
  a.download='jarvis.srt'
  a.click()
  setTimeout(()=>URL.revokeObjectURL(a.href),5000)
  $('status').textContent=t('Черновик SRT готов. Сверьте таймкоды со звуком.','Draft SRT ready. Check timing against the audio.')
 }catch{
  $('status').textContent=t('Введите готовый текст, 5–180 секунд. Сократите длинные фразы или увеличьте время.','Enter a script and 5–180 seconds. Shorten long lines or increase the time.')
 }
}
function parseCommand(text){
 const cmd=route(text)
 if(cmd.role!==null)select(cmd.role)
 $('task').value=cmd.task
}
const commandExample=$('example').textContent
$('voice').hidden=!speech
$('voice').textContent=t('Голос','Voice')
$('voice').onclick=()=>{
 const mic=new speech()
 mic.lang=t('ru-RU','en-US')
 mic.onresult=e=>parseCommand(e.results[0][0].transcript)
 mic.onerror=()=>{$('status').textContent=t('Проверьте доступ к микрофону','Check microphone access')}
 mic.onend=()=>{$('voice').textContent=t('Голос','Voice');$('voice').disabled=false}
 mic.start()
 $('voice').textContent=t('Слушаю…','Listening…')
 $('voice').disabled=true
}
$('provider').add(new Option(t('Без API · список задач','Local task board'),''))
models.forEach(p=>$('provider').add(new Option(p,p)))
$('provider').onchange=()=>{
 const model=$('provider').value
 $('hint').textContent=model.startsWith('Ollama · ')?t('Запуск через Ollama на этом компьютере.','Runs through Ollama on this computer.'):model?t('Запуск отправит текст провайдеру. Возможна плата за API.','Run sends the task to the provider. Charges may apply.'):t('Без модели. Для ответов запустите Ollama и нажмите ↻ или настройте .env.','For replies start Ollama and press ↻ or configure .env.')
 render()
}
async function refresh(initial=false){
 const box=$('provider')
 const previous=box.value
 $('refresh').disabled=true
 try{
  const local=await fetch('/local').then(r=>r.json())
  for(const option of [...box.options])if(option.value.startsWith('Ollama · '))option.remove()
  local.forEach(p=>box.add(new Option(p,p)))
  box.value=[...box.options].some(o=>o.value===previous)?previous:''
  if(!initial)$('status').textContent=local.length?t('Найдено моделей Ollama: ','Ollama models found: ')+local.length:t('Модели Ollama не найдены.','No Ollama models found.')
  box.onchange()
 }catch{$('status').textContent=t('Сервер недоступен','Server unavailable')}
 finally{$('refresh').disabled=false}
}
$('refresh').onclick=()=>refresh()
function select(i){
 selected=i
 $('inspect').open=false
 inspect()
 $('timing').hidden=i!==8
 $('example').textContent=i===8?t('Для SRT вставьте готовый текст. Таймкоды примерные.','Paste a script for SRT. Timing is approximate.'):commandExample
 $('role').value=i
 if(i<0)$('resetCamera').dispatchEvent(new Event('office-overview'))
 else $('focusCamera').click()
}
$('role').add(new Option(t('Выберите агента','Choose agent'),-1))
$('role').onchange=()=>select(+$('role').value)
const labels=roles.map((name,i)=>{
 $('role').add(new Option((i+1)+' · '+name,i))
 const b=document.createElement('button')
 b.className='label';b.textContent=name;b.dataset.room=i+1;b.setAttribute('aria-label',name);b.hidden=true
 b.onclick=()=>select(i)
 $('office').append(b)
 return b
})
function summary(i){
 const jobs=list.filter(x=>x.role===i)
 const current=running?.role===i?running:jobs.find(x=>!x.done)||jobs[0]
 const phase=!current?t('Свободен','Ready'):current===running?t('В работе','Working'):current.done?t('Готово','Done'):current.answer?t('На проверке','Review'):t('В очереди','Queued')
 return [phase,current?.task||'',current?.answer||'',jobs.filter(x=>!x.done).length]
}
function inspect(){
 const panel=$('inspect')
 panel.hidden=selected<0
 if(panel.hidden)return
 const [phase,task,answer,count]=summary(selected)
 $('inspectTitle').textContent=roles[selected]+' · '+phase+'  /  '+t('Подробнее','Details')
 const body=$('details')
 body.replaceChildren()
 for(const [name,value] of [[t('Открытые задачи','Open tasks'),count],[t('Задание','Brief'),task],[t('Ответ','Output'),answer]]){
  const heading=document.createElement('strong')
  heading.textContent=name
  const detail=document.createElement('div')
  detail.textContent=value===''?'—':value
  body.append(heading,detail)
 }
}
window.jarvisOffice={labels,summary,selected:()=>selected,select,overview:()=>select(-1),busy:i=>running?.role===i}
function save(){
 try{localStorage.jarvisTasks=JSON.stringify(list)}catch{$('status').textContent=t('Хранилище заполнено. Изменения не сохранены.','Storage full. Changes unsaved.')}
 render()
}
$('task').addEventListener('input',()=>{$('status').textContent=''})
document.querySelector('form').onsubmit=e=>{
 e.preventDefault()
 if(/^(?:джарвис|jarvis)[\s,:.!?—–-]/i.test($('task').value.trim())||selected<0)parseCommand($('task').value)
 const task=$('task').value.trim()
 if(!task||selected<0||task.length>4000){$('status').textContent=t('Выберите агента и введите задачу','Select an agent and enter a task');return}
 list.unshift({role:selected,task,done:false});$('task').value='';$('status').textContent='';save()
}
async function run(item){
 if(running)return
 running=item;$('lang').disabled=true;render();$('status').textContent=''
 const provider=$('provider').value
 try{
  const r=await fetch('/run',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({provider,role:item.role,task:item.task,lang:document.documentElement.lang})})
  if(!r.ok)throw Error()
  item.answer=(await r.json()).answer;item.provider=provider
 }catch{$('status').textContent=provider.startsWith('Ollama · ')?t('Нет ответа Ollama. Проверьте модель и нажмите ↻.','Check Ollama and refresh models.'):t('Нет ответа. Проверьте модель, ключ и доступ к API.','No reply. Check model, key and API access.')}
 finally{running=null;$('lang').disabled=false;save()}
}
function render(){
 $('queue').textContent=t('Задачи','Tasks')+' · '+list.length
 labels.forEach((label,i)=>{
  label.dataset.phase=summary(i)[0]
  const n=list.filter(item=>item.role===i&&!item.done).length
  label.classList.toggle('working',running?.role===i)
  label.classList.toggle('pending',n>0)
  label.title=roles[i]+' · '+label.dataset.phase+' · '+n
 })
 inspect()
 window.dispatchEvent(new Event('jarvis-tasks'))
 $('tasks').replaceChildren()
 for(const item of list){
  const card=document.createElement('article')
  $('tasks').append(card)
  function node(tag,value,action){
   const el=document.createElement(tag);el.textContent=value;card.append(el)
   if(action){el.onclick=action;el.disabled=running===item}
   return el
  }
  node('small',roles[item.role]+' · '+(item.done?t('Готово','Done'):running===item?t('В работе…','Working…'):item.answer?t('На проверке','Review'):t('В очереди','Queued')))
  node('div',item.task)
  if(item.answer){node('small',item.provider);node('div',item.answer)}
  if(item.answer)node('button',t('Передать','Hand off'),()=>{
   if($('task').value.trim()&&!confirm(t('Заменить текущий черновик?','Replace current draft?')))return
   select(-1)
   $('task').value=item.answer.slice(0,4000)
   $('task').focus()
   $('status').textContent=(item.answer.length>4000?t('Вставлены первые 4000 символов. ','First 4000 characters pasted. '):'')+t('Выберите следующего агента и уточните задачу.','Pick another agent and edit the brief.')
  })
  if(!item.done&&$('provider').value&&!running)node('button',t('Запустить','Run'),()=>run(item))
  node('button',item.done?t('Вернуть','Reopen'):t('Готово','Done'),()=>{item.done=!item.done;save()})
  node('button',t('Удалить','Delete'),()=>{if(confirm(t('Удалить задачу?','Delete task?'))){list.splice(list.indexOf(item),1);save()}})
 }
}
$('provider').onchange()
refresh(true)
try{
 await import('./office3d.js')
 $('sceneStatus').textContent=t('3D · демо-анимация','3D · demo animation')
}catch{
 $('sceneStatus').textContent=t('3D недоступно · выберите агента из списка','3D unavailable · use agent list')
}
