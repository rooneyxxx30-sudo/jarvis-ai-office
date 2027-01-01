// A team uses one board entry. Auto handoffs are recorded separately from approvals.
export const templates=[
 {names:['Видеоролик','Short video'],roles:[0,8,7]},
 {names:['Новая функция','Product feature'],roles:[4,2,0]},
 {names:['Запуск продукта','Launch'],roles:[6,3,7]}
]
const jobs=[
 ['Проверь исходные данные, укажи риски и предложи конкретные улучшения.','Assess the inputs, identify risks and suggest concrete improvements.'],
 ['Разбери учебный пример без реальных сделок.','Review a fictional paper trading example only.'],
 ['Подготовь реализацию с примером кода и тестами.','Prepare an implementation with sample code and tests.'],
 ['Опиши композицию, цвета и элементы макета.','Describe layout, colors and visual elements.'],
 ['Составь план и критерии готовности.','Define the plan and acceptance criteria.'],
 ['Собери решения и список следующих действий.','Summarize decisions and follow-up actions.'],
 ['Определи аудиторию, пользу продукта и призыв к действию.','Identify the audience, user benefit and call to action.'],
 ['Подготовь заголовок и текст публикации. Не публикуй.','Draft a title and social caption. Do not publish.'],
 ['Напиши сценарий по кадрам с таймкодами.','Write a shot-by-shot script with timecodes.']
]
export function duty(role,lang){return jobs[role][lang==='ru'?0:1]}
export function teamTask(task,plan){
 if(!task.trim()||task.length>4000||plan.length<2||plan.length>5||
   plan.some(i=>!Number.isInteger(i)||!jobs[i]))throw Error('Invalid team')
 return {task:task.trim(),role:plan[0],plan:[...plan],history:[],done:false,answer:''}
}
export function stagePrompt(item,lang){
 const prev=item.history.at(-1)
 const ru=lang==='ru'
 const original=(ru?'Общее задание':'Project brief')+'\n'+item.task
 const prior=prev?(prev.automatic?(ru?'Черновик предыдущего этапа':'Previous draft'):(ru?'Утверждённый материал':'Approved material'))+'\n'+prev.answer:''
 return [original,prior,(ru?'Твой этап':'Your stage')+'\n'+duty(item.role,lang)].filter(Boolean).join('\n\n')
}
export function approve(item,automatic=false){
 if(automatic&&item.history.length+1>=item.plan.length)throw Error('Final review required')
 if(item.done||!item.answer.trim()||item.answer.length>12000)throw Error('Invalid stage')
 item.history.push({automatic,role:item.role,answer:item.answer.trim(),provider:item.provider||'',edited:!!item.edited})
 item.done=item.history.length===item.plan.length
 if(!item.done){
  item.role=item.plan[item.history.length]
  item.answer=''
  item.provider=''
  item.edited=false
 }
}
export function report(item,roles,lang){
 const ru=lang==='ru'
 return ['# Jarvis AI Office · 0.4.0',item.task,...item.history.map((h,i)=>
  '## '+(i+1)+'. '+roles[h.role]+' · '+(h.provider|| (ru?'Вручную':'Manual'))+
  (h.automatic?(ru?' · автопередача':' · auto handoff'):'')+(h.edited&&h.provider?(ru?' + правки':' + edits'):'')+'\n\n'+h.answer)].join('\n\n')+'\n'
}

export function reopen(item){
 if(!item.history.length)throw Error('No approved stage')
 const prior=item.history.pop()
 Object.assign(item,prior,{done:false})
 delete item.automatic
}
