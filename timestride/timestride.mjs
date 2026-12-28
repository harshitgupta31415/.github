// Typed-array adapter for the same Blood exports used by native callers.
export async function createTimestride(source = new URL('./timestride.wasm', import.meta.url)) {
  if (source instanceof URL || typeof source === 'string') {
    const response = await fetch(source)
    if (!response.ok) throw Error('Failed to load Timestride: ' + response.status)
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

  function parse(text) {
    if(typeof text!=='string'||text.length<20||text.length>29)throw RangeError('Expected a timestamp with seconds and UTC offset')
    const src=new TextEncoder().encode(text)
    if(src.length!==text.length)throw RangeError('Expected ASCII')
    return withMemory(48,p=>{
      new Uint8Array(e.memory.buffer,p,src.length).set(src)
      if(e.ts_parse(p,src.length,p+32,2)!==1)throw RangeError('Invalid timestamp or missing offset')
      const [ms,offset]=new BigInt64Array(e.memory.buffer,p+32,2)
      return {epochMs:Number(ms),offsetMinutes:Number(offset)}
    })
  }
  function bucket(times,widthMs) {
    if(!(times instanceof BigInt64Array))throw TypeError('Expected BigInt64Array')
    if(!Number.isInteger(widthMs)||widthMs<1||widthMs>86400000)throw RangeError('Width must be 1 to 86400000 ms')
    const n=times.length
    return withMemory(Math.max(16,n*16),p=>{
      new BigInt64Array(e.memory.buffer,p,n).set(times)
      if(e.ts_bucket(p,n,BigInt(widthMs),p+8*n,n)!==1)throw RangeError('Timestamp outside supported range')
      return new BigInt64Array(e.memory.buffer,p+8*n,n).slice()
    })
  }

  function runs(times,width,mode) {
    if(!(times instanceof BigInt64Array))throw TypeError('Expected BigInt64Array')
    if(!Number.isSafeInteger(width)||width<0||(!mode&&(width===0||width>86400000)))
      throw RangeError('Invalid width in milliseconds')
    const n=times.length
    return withMemory(Math.max(16,24*n),p=>{
      new BigInt64Array(e.memory.buffer,p,n).set(times)
      const used=e.ts_runs(p,n,BigInt(width),mode,p+8*n,2*n)
      if(used<0)throw RangeError('Expected supported timestamps in ascending order')
      return new BigInt64Array(e.memory.buffer,p+8*n,used*2).slice()
    })
  }
  return {parse,bucket,histogram:(t,width)=>runs(t,width,0),sessions:(t,idle)=>runs(t,idle,1)}
}
