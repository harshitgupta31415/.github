// From Bloodstride-Labs/docstride/tools/report.mjs via tools/sync-workflows.py
export function run(api,input){
  const rows=Array.isArray(input)?input:input?.groups
  const record=r=>r!==null&&typeof r==='object'&&!Array.isArray(r)
  if(!Array.isArray(rows)||!rows.length||!record(rows[0])||rows.length>10000)
    throw TypeError('Expected 1 to 10000 records or a grouped report')
  const keys=Object.keys(rows[0])
  if(keys.length<2||keys.length>16)throw RangeError('Expected 2 to 16 columns')
  function cell(x,row){
    if(x===null)return ''
    if(!['string','number','boolean'].includes(typeof x)||!String(x).isWellFormed()||
      (typeof x==='number'&&(!Number.isFinite(x)||(Number.isInteger(x)&&!Number.isSafeInteger(x))))||
      /[\u0000-\u001f]/.test(String(x)))throw TypeError('Invalid cell in row '+row)
    return String(x)
  }
  if(keys.some(k=>!k.trim()||k!==k.trimEnd()||k!==k.trimStart()))throw Error('Use nonempty trimmed column names')
  const header=keys.map(k=>cell(k,0))
  const data=rows.map((row,i)=>{
    if(!record(row)||Object.keys(row).length!==keys.length||!keys.every(k=>Object.hasOwn(row,k)))
      throw Error('Columns differ in row '+(i+1))
    return keys.map(k=>cell(row[k],i+1))
  })
  const title=Array.isArray(input)?'Record report':input.title??'Group report'
  if(typeof title!=='string'||!title.trim())throw Error('Use a nonempty title')
  const lines=[header,...data].map((row,i)=>{
    const text=row.join('\t')
    if(text.startsWith('# '))throw Error('Heading marker in first cell at row '+i)
    return text
  })
  return api.write('# '+cell(title,0)+'\nRecords: '+rows.length+'\n'+lines.join('\n'))
}
