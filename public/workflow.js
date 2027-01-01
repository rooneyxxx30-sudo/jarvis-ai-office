const aliases=[
 'аналитик(?:у)?|analyst','трейдер(?:у)?|(?:paper )?trader',
 'программист(?:у)?|developer','дизайнер(?:у)?|designer',
 'джарвис|jarvis','секретар[ью]|secretary',
 'маркетолог(?:у)?|marketing','соцсети|соцсетям|social media',
 'монтаж[её]р(?:у)?|video editor'
]
const separator='[\\s,:.!?—–-]+'
export function route(text){
  const original=text.trim()
  const command=original.replace(new RegExp('^(?:jarvis|джарвис)'+separator,'i'),'')
    .replace(/^(?:(?:поручи|назначь|передай)(?: задачу)?|assign(?: to)?)\s+/i,'')
  for(const [role,name] of aliases.entries()){
    const match=command.match(new RegExp('^(?:'+name+')'+separator+'([\\s\\S]+)$','i'))
    if(match)return {role,task:match[1].trim()}
  }
  return {role:null,task:original}
}
function time(ms){
  const pad=n=>String(n).padStart(2,'0')
  return '00:'+pad(Math.floor(ms/60000))+':'+pad(Math.floor(ms/1000)%60)+','+String(ms%1000).padStart(3,'0')
}
// Distribute the chosen duration by text length. No audio is analysed.
export function captions(script,seconds){
  if(!Number.isInteger(seconds)||seconds<5||seconds>180||!script.trim())throw Error('duration')
  const cues=[]
  let line=''
  for(const word of script.trim().split(/\s+/)){
    if(word.length>42)throw Error('long')
    if(line&&(line.length+word.length>=42||/[.!?…]$/.test(line))){
      cues.push(line)
      line=''
    }
    line+=(line?' ':'')+word
  }
  cues.push(line)
  if(cues.length>seconds||cues.join('').length>seconds*22)throw Error('dense')
  const total=cues.reduce((n,s)=>n+s.length,0)
  let end=0,used=0
  return cues.map((s,i)=>{
    const start=end
    used+=s.length
    end=(i+1)*750+Math.round((seconds*1000-cues.length*750)*used/total)
    return (i+1)+'\n'+time(start)+' --> '+time(end)+'\n'+s.replaceAll('-->','→')
  }).join('\n\n')+'\n'
}
