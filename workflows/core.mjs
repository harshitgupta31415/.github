// Each workflow pairs the library's file adapter with its Blood WebAssembly build.
async function load(name,read){
  const [adapter,workflow,bytes]=await Promise.all([
    import('../'+name+'/'+name+'.mjs'),import('./'+name+'.mjs'),
    read(new URL('../'+name+'/'+name+'.wasm',import.meta.url))
  ])
  const create=adapter['create'+name[0].toUpperCase()+name.slice(1)]
  return workflow.run.bind(null,await create(bytes))
}

export async function createLab(read=async url=>{
  const response=await fetch(url)
  if(!response.ok)throw Error('Failed to load '+url.pathname)
  return response.arrayBuffer()
}){
  const [csv,group,normalize,analyze,xlsx,docx,pdf]=await Promise.all(
    ['csvstride','bloodframe','timestride','spanstride','sheetstride','docstride','pagestride']
      .map(n=>load(n,read)))
  function build(text,options){
    if(new TextEncoder().encode(text).length>1048576)throw Error('Input exceeds 1 MiB.')
    const rows=csv(text,options.delimiter)
    if(!rows.length)throw Error('Include a header and at least one data row.')
    if(rows.length>50000)throw Error('Limit the report to 50,000 rows.')
    if(options.mode==='sales'){
      const report=group(rows,options.group,options.amount,options.subgroup||undefined)
      return {title:'Grouped transactions',...report}
    }
    if(options.mode!=='outages')throw Error('Unknown report type')
    const spans=normalize({window:[options.start,options.end],
      intervals:rows.map(row=>[row.start,row.end])})
    const result=analyze(spans)
    const groups=[{outage_ms:result.covered,available_ms:result.uncovered,
      longest_uptime_ms:result.longestGap,availability_pct:Number((result.availability*100).toFixed(6))}]
    return {title:'Service availability',groups,summary:result,originMs:spans.originMs,window:spans.window}
  }
  function encode(report,format,{paper='A4'}={}){
    if(format==='json')return new TextEncoder().encode(JSON.stringify(report,null,2))
    const writer=new Map([['xlsx',xlsx],['docx',docx],['pdf',pdf]]).get(format)
    if(!writer)throw Error('Unknown format')
    if(!report.profile)return writer(format==='pdf'?{...report,paper}:report)
    const groups=report.details?report.details.map(({group,subgroup,count,sum,missing,zeros})=>
      ({group,subgroup,count,sum,missing,zeros})):report.groups
    const summary={title:report.title,groups:report.groups}
    const detail={title:'Breakdown',groups}
    if(format==='xlsx'){
      if(report.details)return writer({sheets:[
        {name:'Summary',groups:report.groups,types:{group:'text'}},
        {name:'Breakdown',groups,types:{group:'text',subgroup:'text'}}
      ]})
      return writer({groups,types:{group:'text'}})
    }
    if(format==='docx'&&report.details)return writer({sections:[
      summary,{...detail,layout:{orientation:'landscape',margin:720}}
    ]})
    if(format==='pdf'){
      const overview={...summary,paper,layout:{group:{width:20}}}
      if(!report.details)return writer(overview)
      return writer({paper,sections:[overview,
        {...detail,layout:{group:{width:12},subgroup:{width:12}}}
      ]})
    }
    return writer(report)
  }
  return {build,encode}
}
