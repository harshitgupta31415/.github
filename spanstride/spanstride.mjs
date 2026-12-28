// Typed-array adapter for the same Blood exports used by native callers.
export async function createSpanstride(source = new URL('./spanstride.wasm', import.meta.url)) {
  if (source instanceof URL || typeof source === 'string') {
    const response = await fetch(source)
    if (!response.ok) throw Error('Failed to load Spanstride: ' + response.status)
    source = await response.arrayBuffer()
  }
  const wasm = await WebAssembly.instantiate(source)
  const e=(wasm.instance ?? wasm).exports
  e.__wasm_call_ctors?.()
  function withMemory(size,fn) {
    if(size>128*1024*1024)throw RangeError('Maximum scratch space is 128 MiB')
    const ptr=e.blood_alloc(size,16)
    if(!ptr)throw RangeError('Insufficient WebAssembly memory')
    try{return fn(ptr)}finally{e.blood_free(ptr,size)}
  }

  function scan(pairs,mode) {
    if(!(pairs instanceof Int32Array))throw TypeError('Expected Int32Array')
    const n=pairs.length
    if(n%2)throw RangeError('Expected pairs of endpoints')
    return withMemory(n*8+24,p=>{
      new Int32Array(e.memory.buffer,p,n).set(pairs)
      const size=e.ss_scan(p,n,mode,p+4*n,n,p+8*n,3)
      if(size<0)throw RangeError('Use positive-length spans sorted by start')
      const [covered,uncovered,longestGap]=new BigInt64Array(e.memory.buffer,p+8*n,3)
      return {ranges:new Int32Array(e.memory.buffer,p+4*n,2*size).slice(),
        covered:Number(covered),uncovered:Number(uncovered),longestGap:Number(longestGap)}
    })
  }
  function report(pairs,start,end) {
    if(!(pairs instanceof Int32Array))throw TypeError('Expected Int32Array')
    if(![start,end].every(x=>Number.isInteger(x)&&x>=-2147483648&&x<=2147483647)||pairs.length%2)
      throw RangeError('Expected int32 bounds and complete intervals')
    return withMemory(pairs.byteLength+24,p=>{
      new Int32Array(e.memory.buffer,p,pairs.length).set(pairs)
      const out=p+pairs.byteLength
      if(e.ss_report(p,pairs.length,start,end,out,3)!==1)throw RangeError('Invalid interval or window')
      const [covered,uncovered,longestGap]=Array.from(new BigInt64Array(e.memory.buffer,out,3),Number)
      return {covered,uncovered,longestGap}
    })
  }

  function combine(left,right,mode) {
    const a=scan(left,0).ranges,b=scan(right,0).ranges
    const n=a.length+b.length
    return withMemory(Math.max(16,8*n),p=>{
      new Int32Array(e.memory.buffer,p,a.length).set(a)
      new Int32Array(e.memory.buffer,p+4*a.length,b.length).set(b)
      const used=e.ss_combine(p,a.length,p+4*a.length,b.length,mode,p+4*n,n)
      if(used<0)throw RangeError('Invalid normalized intervals')
      return new Int32Array(e.memory.buffer,p+4*n,2*used).slice()
    })
  }

  // Integer parts per million keep the target exact across all int32 endpoints.
  function budgets(pairs,bounds,targetPpm){
    if(!(bounds instanceof Int32Array)||bounds.length<2||
      !Number.isInteger(targetPpm)||targetPpm<0||targetPpm>1000000)
      throw TypeError('Expected period boundaries and integer target ppm')
    const normalized=scan(pairs,0).ranges
    let j=0
    return Array.from({length:bounds.length-1},(_,i)=>{
      const start=bounds[i],end=bounds[i+1]
      if(end<=start)throw RangeError('Period boundaries must increase')
      while(j<normalized.length&&normalized[j+1]<=start)j+=2
      let k=j
      while(k<normalized.length&&normalized[k]<end)k+=2
      const {covered}=report(normalized.subarray(j,k),start,end)
      const allowed=(end-start)*(1000000-targetPpm),used=covered*1000000
      return {start,end,downtime:covered,allowedMicroticks:allowed,usedMicroticks:used,
        remainingMicroticks:Math.max(0,allowed-used),overspentMicroticks:Math.max(0,used-allowed),
        met:used<=allowed}
    })
  }

  function attribute(incidents,{maxMemberships=1000000}={}){
    if(!Array.isArray(incidents)||incidents.length>100000||
       !Number.isSafeInteger(maxMemberships)||maxMemberships<1)throw RangeError('Invalid incident budget')
    const changes=new Map(),ids=new Set()
    function boundary(t){
      if(!changes.has(t))changes.set(t,{start:[],end:[]})
      return changes.get(t)
    }
    for(const {id,start,end} of incidents){
      if(typeof id!=='string'||!id||ids.has(id)||![start,end].every(
        x=>Number.isInteger(x)&&x>=-2147483648&&x<=2147483647)||start>=end)
        throw RangeError('Expected unique IDs and increasing int32 endpoints')
      ids.add(id);boundary(start).start.push(id);boundary(end).end.push(id)
    }
    const ticks=[...changes.keys()].sort((a,b)=>a-b),active=new Set(),periods=[]
    let memberships=0,exclusive=0,peak=0
    const bySource=new Map([...ids].sort().map(id=>[id,0]))
    for(let i=0;i+1<ticks.length;i++){
      const start=ticks[i],end=ticks[i+1],change=changes.get(start)
      for(const id of change.end)active.delete(id)
      for(const id of change.start)active.add(id)
      if(!active.size)continue
      memberships+=active.size
      if(memberships>maxMemberships)throw RangeError('Attribution exceeds membership budget')
      const sources=[...active].sort()
      periods.push({start,end,sources})
      peak=Math.max(peak,sources.length)
      if(sources.length===1){
        exclusive+=end-start
        bySource.set(sources[0],bySource.get(sources[0])+end-start)
      }
    }
    const packed=Int32Array.from(periods.flatMap(p=>[p.start,p.end]))
    const union=scan(packed,0).covered
    const peakRanges=scan(Int32Array.from(periods.filter(p=>p.sources.length===peak)
      .flatMap(p=>[p.start,p.end])),0).ranges
    return {periods,union,exclusive,shared:union-exclusive,bySource:Object.fromEntries(bySource),peak,peakRanges}
  }
  return {attribute,budgets,intersection:(a,b)=>combine(a,b,0),subtract:(a,b)=>combine(a,b,1),
    report,merge:pairs=>scan(pairs,0),gaps:pairs=>scan(pairs,1)}
}
