// From Bloodstride-Labs/bloodframe/tools/analyze.mjs via tools/sync-workflows.py
export function run(api,rows,group='region',field='amount'){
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
  return {profile:api.profile(values,valid),groups:Array.from(names,([group,i])=>{
    const [count,sum,min,max]=sums.slice(4*i,4*i+4)
    return {group,count:Number(count),sum:String(sum),min:count?Number(min):null,max:count?Number(max):null}
  })}
}
