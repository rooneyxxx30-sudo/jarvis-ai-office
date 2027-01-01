import {approve,stagePrompt} from './team.js'

// Routing runs locally. A prompt or a model reply cannot add calls or tools.
const routes=[
 [/трейд|торговл|бирж|биткоин|trading|paper trade|bitcoin|btcusdt/iu,[0,1,5]],
 [/ролик|видео|сценари|рилс|шортс|video|shorts|reels?|youtube|storyboard|screenplay/iu,[0,8,7]],
 [/программ|разработ|исправ|функци|приложен|сайт|\bcode\b|coding|feature|bug|website|python|javascript|\bapp\b|(?:^|\s)код(?:\s|$)/iu,[4,2,0]],
 [/дизайн|макет|логотип|интерфейс|design|layout|logo|mockup/iu,[6,3,0]],
 [/пост|реклам|продвиж|маркетинг|соцсет|продукт|instagram|campaign|launch|marketin|social|post/iu,[6,3,7]],
 [/сравн|исслед|анализ|обзор|отч[её]т|compare|research|report|analysis/iu,[0,5]]
]
export function suggest(brief){
 return [...(routes.find(([pattern])=>pattern.test(brief))?.[1]||[4,0,5])]
}
export function autoPrompt(item,lang){
 const final=item.history.length===item.plan.length-1
 const extra=lang==='ru'?
  (final?'Подготовь итог для пользователя. Сохрани полезный материал предыдущего этапа, исправь недочёты и добавь свою часть. Не заявляй о выполненных внешних действиях.':'Передай следующему специалисту конкретный материал по общему заданию.'):
  (final?'Deliver the complete result to the user. Retain useful prior work, correct gaps and include your contribution. Never claim external actions.':'Produce useful material for the next role that serves the original brief.')
 return stagePrompt(item,lang)+'\n\n'+extra
}
export async function execute(item,{request,provider,lang,checkpoint,paused}){
 if(!item.auto||!provider||item.done||item.answer||item.plan.length>5||
    item.plan.length<2||item.plan.some(i=>!Number.isInteger(i)||i<0||i>8)||
    item.plan[item.history.length]!==item.role)throw Error('Invalid project')
 const limit=item.plan.length-item.history.length
 for(let n=0;n<limit;n++){
  if(paused())return 'paused'
  const answer=await request({provider,lang,role:item.role,task:autoPrompt(item,lang)})
  if(typeof answer!=='string'||!answer.trim())throw Error('Empty response')
  Object.assign(item,{answer,provider,edited:false})
  if(answer.length>12000)return 'long'
  // The last draft always stays editable until the user accepts it.
  if(n===limit-1)return 'review'
  approve(item,true)
  if(!checkpoint())return 'storage'
 }
}
