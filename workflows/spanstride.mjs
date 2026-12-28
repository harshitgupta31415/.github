// From Bloodstride-Labs/spanstride/tools/analyze.mjs via tools/sync-workflows.py
export function run(api,{window,intervals}){
  const pair=a=>Array.isArray(a)&&a.length===2&&a.every(v=>Number.isInteger(v)&&v>=-2147483648&&v<=2147483647)
  if(!pair(window)||!Array.isArray(intervals)||!intervals.every(pair))throw TypeError('Expected integer endpoint pairs')
  const ordered=intervals.slice().sort((a,b)=>a[0]-b[0])
  const result=api.report(Int32Array.from(ordered.flat()),...window)
  return {...result,availability:result.uncovered/(window[1]-window[0])}
}
