import {createSpanstride} from './spanstride.mjs'
const get=id=>document.getElementById(id)
const input=get('input'),initial=input.value
try{
  const api=await createSpanstride()
  function render(){
    get('preview').textContent=''
    try{
      const lines=input.value.trim().split(/\r?\n/)
      if(lines.length>500)throw Error('Use up to 500 rows.')
      const numbers=lines.flatMap((line,i)=>{
        const values=line.trim().split(/\s*,\s*/)
        if(values.length!==2||values.some(x=>!/^[-+]?\d+$/.test(x)||Number(x)<-2147483648||Number(x)>2147483647))throw Error('Check the endpoints on line '+(i+1)+'.')
        return values.map(Number)
      })
      const inputPairs=Int32Array.from(numbers)
      const joined=api.merge(inputPairs), gaps=api.gaps(inputPairs)
      const format=a=>Array.from({length:a.length/2},(_,i)=>'['+a[2*i]+', '+a[2*i+1]+')').join('  ')||'none'
      get('status').textContent=joined.covered+' covered · '+joined.uncovered+' idle · longest gap '+joined.longestGap
      get('preview').textContent='Merged   '+format(joined.ranges)+'\nGaps     '+format(gaps.ranges)
    }catch(e){get('status').textContent=e.message}
  }
  get('run').disabled=false
  get('run').onclick=render
  get('reset').onclick=()=>{input.value=initial;render()}
  render()
}catch{get('status').textContent='Could not load the module. Serve the web directory over HTTP.'}
