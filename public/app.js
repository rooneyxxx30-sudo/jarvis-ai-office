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
$('voice').hidden=!speech
$('voice').textContent=t('Диктовка','Dictate')
$('voice').onclick=()=>{
 const mic=new speech()
 mic.lang=t('ru-RU','en-US')
 mic.onresult=e=>{$('task').value=e.results[0][0].transcript}
 mic.onerror=()=>{$('status').textContent=t('Проверьте доступ к микрофону','Check microphone access')}
 mic.onend=()=>{$('voice').disabled=false}
 mic.start()
 $('voice').disabled=true
}
$('provider').add(new Option(t('Без API · список задач','Local task board'),''))
models.forEach(p=>$('provider').add(new Option(p,p)))
$('provider').onchange=()=>{$('hint').textContent=$('provider').value?t('Запуск отправит текст провайдеру. Возможна плата за API.','Run sends task text to provider. API charges may apply.'):t('Задачи хранятся в браузере. Для ответов ИИ настройте .env.','Tasks stay in this browser. Configure .env for AI replies.');render()}
function select(i){
 selected=i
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
window.jarvisOffice={labels,selected:()=>selected,select,overview:()=>select(-1),busy:i=>running?.role===i}
function save(){
 try{localStorage.jarvisTasks=JSON.stringify(list)}catch{$('status').textContent=t('Хранилище заполнено. Изменения не сохранены.','Storage full. Changes unsaved.')}
 render()
}
document.querySelector('form').onsubmit=e=>{
 e.preventDefault()
 const task=$('task').value.trim()
 if(!task||selected<0){$('status').textContent=t('Выберите агента и введите задачу','Select an agent and enter a task');return}
 list.unshift({role:selected,task,done:false});$('task').value='';$('status').textContent='';save()
}
async function run(item){
 if(running)return
 running=item;render();$('status').textContent=''
 const provider=$('provider').value
 try{
  const r=await fetch('/run',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({provider,role:item.role,task:item.task,lang:document.documentElement.lang})})
  if(!r.ok)throw Error()
  item.answer=(await r.json()).answer;item.provider=provider
 }catch{$('status').textContent=t('Нет ответа. Проверьте модель, ключ и доступ к API.','No reply. Check model, key and API access.')}
 finally{running=null;save()}
}
function render(){
 $('queue').textContent=t('Задачи','Tasks')+' · '+list.length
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
  if(!item.done&&$('provider').value&&!running)node('button',t('Запустить','Run'),()=>run(item))
  node('button',item.done?t('Вернуть','Reopen'):t('Готово','Done'),()=>{item.done=!item.done;save()})
  node('button',t('Удалить','Delete'),()=>{if(confirm(t('Удалить задачу?','Delete task?'))){list.splice(list.indexOf(item),1);save()}})
 }
}
$('provider').onchange()
try{
 await import('./office3d.js')
 $('sceneStatus').textContent=t('3D · демо-анимация','3D · demo animation')
}catch{
 $('sceneStatus').textContent=t('3D недоступно · выберите агента из списка','3D unavailable · use agent list')
}
