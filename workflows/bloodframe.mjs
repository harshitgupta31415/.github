// From Bloodstride-Labs/bloodframe/tools/analyze.mjs via tools/sync-workflows.py
export function run(api,rows,group='region',field='amount',subgroup){
  if(!Array.isArray(rows)||rows.length>500000)throw TypeError('Expected up to 500000 records')
  const names=new Map(),values=new Int32Array(rows.length)
  const valid=new Uint8Array(rows.length),keys=new Uint32Array(rows.length)
  for(const [i,row] of rows.entries()){
    if(!row||!Object.hasOwn(row,group)||!Object.hasOwn(row,field)||typeof row[group]!=='string')
      throw TypeError('Missing group or measure at row '+(i+1))
    const key=row[group],raw=row[field]
    if(!names.has(key))names.set(key,names.size)
    keys[i]=names.get(key)
    if(raw===null||raw==='')continue
    if(!(typeof raw==='number'||(typeof raw==='string'&&/^-?\d+$/.test(raw)))||
        !Number.isInteger(+raw)||+raw< -2147483648||+raw>2147483647)
      throw RangeError('Expected an int32 at row '+(i+1))
    valid[i]=1
    values[i]=Number(raw)
  }
  const ids=api.select(values,-2147483648,2147483647,valid)
  const sums=names.size?api.group(keys,values,ids,names.size):[]
  function quality(codes,count){
    const result=api.quality(codes,values,count,valid)
    return Array.from({length:count},(_,i)=>{
      const [rows,missing,zeros]=result.subarray(i*3,i*3+3)
      return {rows,missing,zeros,missingPercent:rows?100*missing/rows:null}
    })
  }
  const qualityByGroup=names.size?quality(keys,names.size):[]
  const result={quality:Array.from(names,([group,i])=>({group,...qualityByGroup[i]}))}
  if(subgroup!==undefined){
    const children=new Map(),codes=new Uint32Array(rows.length),labels=[]
    for(const [i,row] of rows.entries()){
      if(!Object.hasOwn(row,subgroup)||typeof row[subgroup]!=='string')throw Error('Invalid second dimension at row '+(i+1))
      const parent=row[group],name=row[subgroup]
      if(!children.has(parent))children.set(parent,new Map())
      const lookup=children.get(parent)
      if(!lookup.has(name)){
        lookup.set(name,labels.length)
        labels.push({group:parent,subgroup:name})
      }
      codes[i]=lookup.get(name)
    }
    const details=labels.length?api.group(codes,values,ids,labels.length):[]
    const counts=labels.length?quality(codes,labels.length):[]
    result.details=labels.map((label,i)=>({...label,...counts[i],count:Number(details[4*i]),sum:String(details[4*i+1])}))
    const total=api.group(new Uint32Array(rows.length),values,ids,1)
    result.total={count:Number(total[0]),sum:String(total[1])}
  }
  return {...result,profile:api.profile(values,valid),groups:Array.from(names,([group,i])=>{
    const [count,sum,min,max]=sums.slice(4*i,4*i+4)
    return {group,count:Number(count),sum:String(sum),min:count?Number(min):null,max:count?Number(max):null}
  })}
}
