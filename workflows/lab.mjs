import {createLab} from './core.mjs'
const get=id=>document.getElementById(id)
const csv='region,amount,id\nEast,120,001\nWest,0,002\nEast,,003\nWest,-35,004\nNorth,215,005\nEast,60,006'
const incidents='start,end\n2025-01-01T05:30:00+05:30,2025-01-01T05:32:00+05:30\n2025-01-01T00:01:00Z,2025-01-01T00:03:00Z\n2025-01-01T00:07:00Z,2025-01-01T00:08:00Z'
const drafts={
  sales:{input:csv,delimiter:'comma',group:'region',amount:'amount',subgroup:''},
  outages:{input:incidents,delimiter:'comma',start:'2025-01-01T00:00:00Z',end:'2025-01-01T00:10:00Z'}
}
const defaults=structuredClone(drafts)
let mode='sales',report,lab,version=0
function el(tag,value){
  const node=document.createElement(tag)
  if(value!==undefined)node.textContent=value??'—'
  return node
}
function clear(){
  version++
  report=null
  get('grid').replaceChildren()
  get('metrics').replaceChildren()
  get('exports').hidden=true
  get('status').textContent='Build a report to see your results.'
  get('error').textContent=''
}
function build(){
  clear()
  if(!lab)return
  try{
    const options={mode}
    for(const id of Object.keys(drafts[mode]))options[id]=get(id).value
    report=lab.build(options.input,options)
    const {profile,summary}=report
    const groups=report.details??report.groups
    const metrics=profile?{'Rows':profile.rows,'Missing':profile.missing,'Zeros':profile.zeros,'Groups':groups.length}:
      {'Availability':groups[0].availability_pct+'%','Downtime':summary.covered/1000+' s','Longest uptime':summary.longestGap/1000+' s'}
    for(const [label,value] of Object.entries(metrics)){
      const item=el('div',label)
      item.append(el('strong',value))
      get('metrics').append(item)
    }
    const table=el('table'),head=table.createTHead().insertRow(),body=table.createTBody()
    for(const name of Object.keys(groups[0]))head.append(el('th',name))
    for(const row of groups.slice(0,100)){
      const tr=body.insertRow()
      for(const [name,value] of Object.entries(row))
        tr.append(el('td',name==='missingPercent'?value.toFixed(2)+'%':value))
    }
    get('grid').append(table)
    get('status').textContent=profile?(groups.length>100?'First 100 groups shown. ':'')+'Missing amounts are excluded from counts and sums.':
      'Overlapping outages count once. Durations in the table are milliseconds.'
    get('exports').hidden=false
  }catch(error){
    get('status').textContent='No report generated.'
    get('error').textContent=error.message
  }
}
function choose(next,reset=false){
  for(const id of Object.keys(drafts[mode]))drafts[mode][id]=get(id).value
  mode=next
  if(reset)drafts[mode]={...defaults[mode]}
  const sales=mode==='sales'
  get('file').value=''
  for(const [id,value] of Object.entries(drafts[mode]))get(id).value=value
  for(const id of Object.keys(drafts))get(id).setAttribute('aria-pressed',String(id===mode))
  get('columns').hidden=!sales
  get('period').hidden=sales
  get('heading').textContent=sales?'Transaction data':'Outage log'
  get('help').textContent=sales?'Use a header row and a signed 32-bit integer measure. Blank amounts are missing. Zero counts as a reading.':
    'Use start and end headers with explicit UTC offsets. Keep all endpoints within 24 days of the window start.'
  build()
}
for(const id of Object.keys(drafts))get(id).onclick=()=>choose(id)
get('reset').onclick=()=>choose(mode,true)
get('calculate').onclick=build
for(const node of document.querySelectorAll('input:not([type=file]),select:not(#paper),textarea'))node.oninput=clear
get('file').onchange=async()=>{
  const file=get('file').files[0]
  if(!file)return
  clear()
  const pending=version
  try{
    if(file.size>1048576)throw Error('Choose a file up to 1 MiB.')
    const text=new TextDecoder('utf-8',{fatal:true}).decode(await file.arrayBuffer())
    if(version!==pending)return
    get('input').value=text
    get('delimiter').value=file.name.toLowerCase().endsWith('.tsv')?'tab':'comma'
    build()
  }catch(e){if(version===pending)get('error').textContent=e.message}
}
for(const button of document.querySelectorAll('[data-format]'))button.onclick=()=>{
  if(!report)return
  get('error').textContent=''
  try{
    const format=button.dataset.format
    const bytes=lab.encode(report,format,{paper:get('paper').value})
    const url=URL.createObjectURL(new Blob([bytes],{type:'application/octet-stream'}))
    const link=el('a')
    link.href=url
    link.download=mode+'-report.'+format
    link.click()
    setTimeout(()=>URL.revokeObjectURL(url),30000)
  }catch(e){get('error').textContent=e.message+' Try JSON for the complete result.'}
}
get('input').value=csv
try{
  lab=await createLab()
  get('calculate').disabled=false
  build()
}catch(e){get('status').textContent='Unable to load the libraries. Reload the page to try again.'}
