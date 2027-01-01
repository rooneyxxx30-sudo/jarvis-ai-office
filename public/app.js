import './trading.js'
import {suggest,execute,autoPrompt} from './autopilot.js'
import {templates,teamTask,duty,stagePrompt,approve,reopen,report} from './team.js'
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
 if(teamMode){$('task').value=text;showSuggestion();return}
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
  if(!initial)box.value=[...box.options].some(o=>o.value===previous)?previous:''
  if(!initial)$('status').textContent=local.length?t('Найдено моделей Ollama: ','Ollama models found: ')+local.length:t('Модели Ollama не найдены.','No Ollama models found.')
  if(!initial)box.onchange()
 }catch{$('status').textContent=t('Сервер недоступен','Server unavailable')}
 finally{$('refresh').disabled=!!automaticRun}
}
$('refresh').onclick=()=>refresh()
function select(i){
 selected=i
 $('inspect').open=false
 inspect()
 updateHint()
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
let teamMode=false
let plan=[...templates[0].roles]
const language=document.documentElement.lang
$('solo').textContent=t('Один агент','Single agent')
$('team').textContent=t('Команда','Team')
$('preset').ariaLabel=t('Шаблон команды','Team template')
templates.forEach(({names},i)=>$('preset').add(new Option(names[ru?0:1],i)))
$('preset').add(new Option(t('Своя команда','Custom team'),-1))
$('preset').onchange=()=>{
 const preset=templates[+$('preset').value]
 if(preset)plan=[...preset.roles]
 buildSteps()
}
function buildSteps(){
 $('steps').replaceChildren()
 plan.forEach((role,i)=>{
  const row=document.createElement('div')
  row.className='step'
  const index=document.createElement('small')
  index.textContent=String(i+1).padStart(2,'0')
  const picker=document.createElement('select')
  picker.ariaLabel=t('Этап ','Stage ')+(i+1)
  roles.forEach((name,n)=>picker.add(new Option(name,n)))
  picker.value=role
  picker.onchange=()=>{
   plan[i]=+picker.value
   $('preset').value=-1
   buildSteps()
  }
  const remove=document.createElement('button')
  remove.type='button'
  remove.textContent='×'
  remove.ariaLabel=t('Убрать этап ','Remove stage ')+(i+1)
  remove.disabled=plan.length<=2
  remove.onclick=()=>{plan.splice(i,1);$('preset').value=-1;buildSteps()}
  row.append(index,picker,remove)
  row.title=duty(role,language)
  $('steps').append(row)
 })
 $('more').hidden=plan.length>=5
}
$('more').textContent=t('+ Добавить этап','+ Add stage')
$('more').onclick=()=>{plan.push(4);$('preset').value=-1;buildSteps()}
let autoMode=false
let automaticRun=null
$('auto').textContent=t('Джарвис','Jarvis')
function showSuggestion(){
 const panel=$('suggestion')
 panel.hidden=!autoMode
 if(!autoMode)return
 const brief=$('task').value.trim()
 panel.replaceChildren()
 const title=document.createElement('small')
 title.textContent=brief?t('Состав команды','Suggested team'):t('Пример задания','Example brief')
 panel.append(title)
 if(!brief){
  const sample=document.createElement('button')
  sample.type='button'
  sample.textContent=t('Подготовь ролик на 30 секунд о локальном ИИ','Plan a 30-second video about local AI')
  sample.onclick=()=>{$('task').value=sample.textContent;showSuggestion();$('task').focus()}
  panel.append(sample)
  return
 }
 for(const [index,role] of suggest(brief).entries()){
  const line=document.createElement('div')
  const order=document.createElement('b')
  order.textContent=String(index+1).padStart(2,'0')
  line.append(order,roles[role])
  line.title=duty(role,language)
  panel.append(line)
 }
}
$('task').addEventListener('input',showSuggestion)
$('auto').onclick=()=>mode(true,true)
function autoControls(item,node){
 const active=automaticRun?.item===item
 const provider=$('provider').value
 const left=item.plan.length-item.history.length
 if(active){
  const key=automaticRun
  const stop=node('button',key.pause?t('Пауза запрошена','Pause requested'):t('Пауза после этапа','Pause after stage'),()=>{
   key.pause=true
   stop.disabled=true
   stop.textContent=t('Пауза запрошена','Pause requested')
  })
  stop.className='pause'
  stop.disabled=key.pause
  node('p',t('Текущий запрос завершится. Оставьте вкладку открытой.','The current request will finish. Keep this tab open.'))
  return
 }
 if(item.notice)node('p',notice(item.notice)).className='notice'
 if(item.answer){
  if(left===1)node('p',t('Проверьте итог. Утверждение только сохранит результат в офисе.','Check the final draft. Approval only saves the result in this office.'))
  return
 }
 if(!provider){
  node('p',t('Выберите модель выше для автоматического запуска или заполните этап вручную.','Select a model above to run automatically, or enter a result by hand.'))
  return
 }
 if(running)return
 node('p',rolesFor(item))
 const start=node('button',(item.history.length?t('Продолжить','Resume'):t('Запустить команду','Run team'))+' · '+provider,()=>launch(item,provider))
 start.className='launch'
 node('p',t('Запросов до проверки: ','Requests before review: ')+left+
  t('. Передаются задание и последний результат. ','. Sends the brief and most recent output. ')+
  (provider.startsWith('Ollama · ')?t('Локальная модель.','Local model.'):t('Провайдер может взимать плату.','Provider charges may apply.')))
}
function rolesFor(item){
 return item.plan.slice(item.history.length).map(i=>roles[i]).join(' → ')
}
function notice(key){
 return ({
  paused:t('Пауза. Выполненные этапы сохранены.','Paused. Completed stages saved.'),
  error:t('Ответ не получен. Проверьте модель и продолжите с этого этапа.','No reply. Check the model and resume at this stage.'),
  long:t('Сократите ответ до 12 000 символов и утвердите вручную.','Shorten to 12,000 characters and approve manually.'),
  storage:t('Нет места в браузере. Скачайте отчёт до перезагрузки.','Storage full. Download the report before reloading.'),
  interrupted:t('Работа прервалась. Проверьте последний этап перед повторным запросом.','Interrupted. Review progress before sending another request.')
 })[key]||''
}
async function requestDraft(body){
 const r=await fetch('/run',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)})
 if(!r.ok)throw Error('No reply')
 return (await r.json()).answer
}
async function launch(item,provider){
 if(running||!provider||item.done||item.answer)return
 const session={item,pause:false}
 automaticRun=session
 running=item
 $('lang').disabled=true
 $('provider').disabled=true
 $('refresh').disabled=true
 $('status').textContent=''
 item.notice='interrupted'
 const checkpoint=()=>{
  const stored=persist()
  render()
  return stored
 }
 try{
  if(!checkpoint()){item.notice='storage';return}
  const outcome=await execute(item,{provider,lang:language,request:requestDraft,checkpoint,paused:()=>session.pause})
  item.notice=outcome==='review'?'':outcome
 }catch{item.notice='error'}
 finally{
  running=null
  automaticRun=null
  $('lang').disabled=false
  $('provider').disabled=false
  $('refresh').disabled=false
  save()
 }
}
function mode(value,auto=false){
 autoMode=auto
 showSuggestion()
 $('auto').setAttribute('aria-pressed',String(auto))
 teamMode=value
 $('team').setAttribute('aria-pressed',String(value&&!auto))
 $('solo').setAttribute('aria-pressed',String(!value))
 $('role').hidden=value
 $('builder').hidden=!value||auto
 $('title').textContent=auto?t('Поручить Джарвису','Ask Jarvis'):value?t('Задача команды','Team brief'):t('Новая задача','New task')
 $('add').textContent=auto?t('Создать план','Create plan'):value?t('Создать проект','Create project'):t('Добавить задачу','Add task')
 $('task').placeholder=value?t('Что должна подготовить команда?','What should the team produce?'):soloPlaceholder
 updateHint()
}
const soloPlaceholder=$('task').placeholder
function updateHint(){
 $('timing').hidden=teamMode||selected!==8
 $('duration').disabled=$('timing').hidden
 $('example').textContent=autoMode?t('Подбор по ключевым словам. План бесплатный. Команду запускаете вы, Джарвис передаёт черновики до итоговой проверки.','Keyword matching creates a free plan. Start the team to pass drafts automatically until final review.'):teamMode?t('Вы утверждаете каждый этап. Без модели можно вписать результат вручную.','You approve every step. Enter a result manually or use a model.'):selected===8?t('Для SRT вставьте готовый текст. Таймкоды примерные.','Paste a script for SRT. Timing is approximate.'):commandExample
}
$('team').onclick=()=>mode(true)
$('solo').onclick=()=>mode(false)
buildSteps()
function drawProgress(){
 const panel=$('progress')
 const item=running?.plan?running:list.find(x=>x.plan&&!x.done&&(selected<0||x.role===selected))||list.find(x=>x.plan&&!x.done)
 panel.replaceChildren()
 panel.hidden=!item
 if(!item)return
 item.plan.forEach((role,i)=>{
  const tag=document.createElement('button')
  const completed=i<item.history.length
  const active=i===item.history.length
  tag.className=completed?'past':active?'current':''
  tag.textContent=(completed?(item.history[i].automatic?'↳ ':'✓ '):i+1+' ')+roles[role]
  tag.title=duty(role,language)
  tag.onclick=()=>select(role)
  panel.append(tag)
 })
}
function teamCard(item,node,card){
 const index=item.history.length
 const phase=item.done?t('Завершено','Complete'):running===item?t('В работе…','Working…'):item.answer?t('На проверке','Review'):t('Ожидает','Ready')
 card.classList.add('project')
 node('small',(item.auto?'JARVIS  ·  ':'')+phase+'  ·  '+(item.auto?t('Этапы ','Stages '):t('Утверждено ','Approved '))+index+' / '+item.plan.length)
 node('h3',item.task)
 const track=node('div','')
 track.className='track'
 item.plan.forEach((role,i)=>{
  const mark=document.createElement('span')
  mark.className=i<index?'past':i===index?'current':''
  mark.title=roles[role]
  track.append(mark)
 })
 for(const [i,h] of item.history.entries()){
  const block=node('details','')
  const label=document.createElement('summary')
  label.textContent=(h.automatic?t('↳  Авто · ','↳  Auto · '):'✓  ')+roles[h.role]+'  ·  '+(h.provider||t('Вручную','Manual'))+(h.edited&&h.provider?' ✎':'')
  const value=document.createElement('div')
  value.textContent=h.answer
  block.append(label,value)
  block.open=item.done&&i===index-1
 }
 if(!item.done){
  node('button',(index+1)+' · '+roles[item.role]+'  ◎',()=>select(item.role)).className='agent'
  node('p',duty(item.role,language))
  if(item.auto)autoControls(item,node)
  if(item.provider)node('small',item.provider)
  const draft=node('textarea','')
  draft.value=item.answer
  draft.placeholder=t('Результат этапа или ваши правки…','Stage output or your edits…')
  draft.ariaLabel=draft.placeholder
  draft.rows=item.answer?5:2
  draft.disabled=running===item
  const provider=$('provider').value
  if(provider&&!running&&(!item.auto||item.answer)){
   node('button',t('Запустить','Run')+' · '+provider,()=>{
    if(!item.answer.trim()||confirm(t('Заменить текущий текст ответом модели?','Replace this draft with a model reply?')))run(item)
   })
   node('p',t('Модель получит задание, инструкцию роли и последний результат.','The model gets the brief, role instruction and most recent output.'))
  }
  const next=item.plan[index+1]
  const accept=node('button',next===undefined?t('Утвердить и завершить','Approve and finish'):t('Утвердить → ','Approve → ')+roles[next],()=>{
   item.notice=''
   approve(item)
   save()
   if(!item.done)select(item.role)
  })
  accept.className='approve'
  const check=()=>{
   accept.disabled=running===item||!item.answer.trim()||item.answer.length>12000
   draft.setCustomValidity(item.answer.length>12000?t('Сократите до 12000 символов','Shorten to 12000 characters'):'')
   if(item.answer.length>12000)draft.reportValidity()
  }
  check()
  draft.oninput=()=>{
   item.answer=draft.value
   if(item.auto){
    const launch=card.querySelector('.launch')
    if(launch)launch.disabled=!!item.answer
   }
   item.edited=true
   check()
   persist()
  }
  draft.onchange=()=>{inspect();window.dispatchEvent(new Event('jarvis-tasks'))}
  if(next!==undefined&&!item.auto)node('p',t('Следующий этап запускается отдельно.','Start the next stage separately.'))
 }
 if(index)node('button',t('Вернуть этап','Reopen stage'),()=>{
  if(!item.done&&item.answer.trim()&&!confirm(t('Удалить текущий черновик и вернуть предыдущий этап?','Discard the current draft and reopen the previous stage?')))return
  item.notice=''
  reopen(item)
  save()
  select(item.role)
 })
 if(index)node('button',t('Скачать отчёт','Download report'),()=>{
  const link=document.createElement('a')
  link.download='jarvis-project.txt'
  link.href=URL.createObjectURL(new Blob([report(item,roles,language)],{type:'text/plain;charset=utf-8'}))
  link.click()
  setTimeout(()=>URL.revokeObjectURL(link.href),5000)
 })
 node('button',t('Удалить','Delete'),()=>{
  if(confirm(t('Удалить проект со всей историей?','Delete project and its history?'))){list.splice(list.indexOf(item),1);save()}
 })
}

function summary(i){
 const jobs=list.filter(x=>x.role===i)
 for(const project of list){
  if(!project.plan||project.role===i)continue
  const previous=project.history.findLast(x=>x.role===i)
  if(previous)jobs.push({task:project.task,answer:previous.answer,done:true})
 }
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
function persist(){
 try{localStorage.jarvisTasks=JSON.stringify(list);return true}catch{$('status').textContent=t('Хранилище заполнено. Изменения не сохранены.','Storage full. Changes unsaved.')}
}
function save(){persist();render()}
$('task').addEventListener('input',()=>{$('status').textContent=''})
document.querySelector('form').onsubmit=e=>{
 e.preventDefault()
 if(teamMode){
  const brief=$('task').value.trim()
  if(!brief||brief.length>4000){$('status').textContent=t('Введите задачу до 4000 символов','Enter a brief up to 4000 characters');return}
  const project=teamTask(brief,autoMode?suggest(brief):plan)
  project.auto=autoMode
  list.unshift(project)
  $('task').value=''
  $('status').textContent=''
  showSuggestion()
  select(-1)
  save()
  $('queue').scrollIntoView({block:'start'})
  return
 }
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
  item.answer=await requestDraft({provider,role:item.role,task:item.auto?autoPrompt(item,language):item.plan?stagePrompt(item,language):item.task,lang:language})
  item.provider=provider;item.edited=false;item.notice=''
 }catch{$('status').textContent=provider.startsWith('Ollama · ')?t('Нет ответа Ollama. Проверьте модель и нажмите ↻.','Check Ollama and refresh models.'):t('Нет ответа. Проверьте модель, ключ и доступ к API.','No reply. Check model, key and API access.')}
 finally{running=null;$('lang').disabled=false;save()}
}
function render(){
 drawProgress()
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
  if(item.plan){
   if(running===item)card.classList.add('active-project')
   teamCard(item,node,card)
   continue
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
