import {createSpanstride} from '../spanstride.mjs'
async function load(url){
  const response=await fetch(url)
  if(!response.ok)throw Error('Cannot load the library')
  return response.arrayBuffer()
}

export async function execute(input,read=load){
  const bytes=await read(new URL('../spanstride.wasm',import.meta.url))
  const api=await createSpanstride(bytes)
  const lines=input.spans.split(/\r?\n/).filter(x=>x.trim())
  const intervals=lines.map((line,i)=>{
    const fields=line.split(',').map(x=>x.trim())
    if(fields.length!==2||fields.some(x=>!/^[-+]?\d+$/.test(x)||Number(x)<-2147483648||Number(x)>2147483647))
      throw Error('Check interval '+(i+1))
    if(+fields[0]>=+fields[1])throw Error('End must follow start for interval '+(i+1))
    return fields.map(Number)
  }).sort((a,b)=>a[0]-b[0])
  const pairs=Int32Array.from(intervals.flat())
  const totals=api.report(pairs,input.from,input.to)
  const inside=intervals.map(([a,b])=>[Math.max(a,input.from),Math.min(b,input.to)]).filter(([a,b])=>a<b)
  const merged=api.merge(Int32Array.from(inside.flat())).ranges
  const rows=Array.from({length:merged.length/2},(_,i)=>({start:merged[2*i],end:merged[2*i+1],duration:merged[2*i+1]-merged[2*i]}))
  const window=input.to-input.from
  const milli=Math.round(input.target*1000)
  if(!Number.isFinite(input.target)||input.target<0||input.target>100||Math.abs(milli-input.target*1000)>1e-7)
    throw Error('Use a target from 0 to 100 with at most three decimal places.')
  const budgetUnits=window*(100000-milli)
  const remaining=(budgetUnits-totals.covered*100000)/100000
  const availability=100*totals.uncovered/window
  return {rows,stats:{Uptime:availability.toFixed(4)+'%',Downtime:totals.covered,'Budget left':remaining},
    report:{window:[input.from,input.to],totals,availability,target:input.target,budget:budgetUnits/100000,remaining,merged:rows},
    message:remaining<0?'Target missed by '+(-remaining)+' ticks.':'Target met. Adjacent and overlapping incidents count only once.'}
}
