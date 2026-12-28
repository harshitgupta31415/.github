import {createTimestride} from '../timestride.mjs'
async function load(url){
  const response=await fetch(url)
  if(!response.ok)throw Error('Cannot load the library')
  return response.arrayBuffer()
}

export async function execute(input,read=load){
  const bytes=await read(new URL('../timestride.wasm',import.meta.url))
  const api=await createTimestride(bytes)
  const valid=[],errors=[]
  const entries=input.events.split(/\r?\n/)
  if(entries.length>50001)throw Error('Use at most 50,000 events.')
  for(const [i,line] of entries.entries()){
    if(!line.trim())continue
    try{valid.push({line:i+1,...api.parse(line.trim())})}catch{errors.push(i+1)}
  }
  if(!valid.length)throw Error('No timestamps parsed. Include seconds and a time zone.')
  const width=Number(input.width)
  const starts=api.bucket(BigInt64Array.from(valid,x=>BigInt(x.epochMs)),width)
  const totals=new Map()
  for(const [i,t] of starts.entries()){
    const utc=new Date(Number(t)).toISOString()
    valid[i].bucket=utc
    totals.set(utc,(totals.get(utc)??0)+1)
  }
  const rows=Array.from(totals,([start,events])=>({start,events})).sort((a,b)=>Date.parse(a.start)-Date.parse(b.start))
  const peak=rows.reduce((a,b)=>b.events>a.events?b:a)
  return {stats:{Events:valid.length,Windows:rows.length,Rejected:errors.length},rows,
    report:{widthMs:width,buckets:rows,events:valid,rejectedLines:errors},
    message:'Peak: '+peak.events+' events at '+peak.start+'. '+(errors.length?'Check lines '+errors.slice(0,10).join(', ')+'.':'Empty windows are omitted.')}
}
