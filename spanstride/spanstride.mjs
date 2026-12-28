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
  return {budgets,intersection:(a,b)=>combine(a,b,0),subtract:(a,b)=>combine(a,b,1),
    report,merge:pairs=>scan(pairs,0),gaps:pairs=>scan(pairs,1)}
}
