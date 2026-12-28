// From Bloodstride-Labs/csvstride/tools/convert.mjs via tools/sync-workflows.py
export function run(api,text,source='comma',destination='json'){
  const choices=new Map([['comma',','],['tab','\t'],['pipe','|'],['semicolon',';']])
  if(!choices.has(source))throw RangeError('Unknown source delimiter')
  const opts={delimiter:choices.get(source)}
  if(destination==='json')return api.records(text,opts)
  if(!choices.has(destination))throw RangeError('Unknown output format')
  return api.write(api.parse(text,opts),{delimiter:choices.get(destination)})
}
