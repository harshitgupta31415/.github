// From Bloodstride-Labs/timestride/tools/analyze.mjs via tools/sync-workflows.py
export function run(api,{window,intervals}){
  function pair(row){
    if(!Array.isArray(row)||row.length!==2)throw TypeError('Expected [start,end]')
    const times=row.map(v=>api.parse(v).epochMs)
    if(times[1]<=times[0])throw RangeError('End must follow start')
    return times
  }
  const [originMs,end]=pair(window)
  function relative(t){
    const value=t-originMs
    if(value< -2147483648||value>2147483647)throw RangeError('Use a shorter reporting window for int32 milliseconds')
    return value
  }
  if(!Array.isArray(intervals))throw TypeError('Supply intervals')
  return {originMs,window:[0,relative(end)],intervals:intervals.map(s=>pair(s).map(relative)).sort((a,b)=>a[0]-b[0])}
}
