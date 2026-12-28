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
  return {merge:pairs=>scan(pairs,0),gaps:pairs=>scan(pairs,1)}
}
