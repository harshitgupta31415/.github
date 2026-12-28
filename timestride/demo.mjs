import {createTimestride} from './timestride.mjs'
const get=id=>document.getElementById(id)
const input=get('input'),initial=input.value
const offsetLabel=minutes=>{
  if(minutes===0)return 'Z'
  const sign=minutes<0?'-':'+',total=Math.abs(minutes)
  return sign+String(Math.floor(total/60)).padStart(2,'0')+':'+String(total%60).padStart(2,'0')
}
try {
  const api=await createTimestride()
  function render(){
    get('preview').textContent=''
    try{
      const lines=input.value.trim().split(/\r?\n/)
      if(lines.length>500)throw Error('Use up to 500 rows.')
      const parsed=lines.map((line,i)=>{
        try{return api.parse(line.trim())}catch{throw Error('Check the timestamp and offset on line '+(i+1)+'.')}
      })
      const bins=api.bucket(BigInt64Array.from(parsed,x=>BigInt(x.epochMs)),Number(get('width').value))
      get('preview').textContent=parsed.map((x,i)=>new Date(x.epochMs).toISOString()+'  ['+offsetLabel(x.offsetMinutes)+']  →  '+new Date(Number(bins[i])).toISOString()).join('\n')
      get('status').textContent=parsed.length+' events · '+new Set(bins).size+' UTC buckets'
    }catch(e){get('status').textContent=e.message}
  }
  get('run').disabled=false
  get('run').onclick=render
  get('width').onchange=render
  get('reset').onclick=()=>{input.value=initial;get('width').value='60000';render()}
  render()
}catch{get('status').textContent='Could not load the module. Serve the web directory over HTTP.'}
