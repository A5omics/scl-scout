// SCL Scout · Node.js 22+. One request, no dependencies or automatic retries.
// Use --sample or --miss for archived data. Only --live FILE sends a site.
import {readFileSync,statSync} from 'node:fs'
const base='https://scl-scout.9f2rz92f8p.workers.dev'
const [mode,path,...extra]=process.argv.slice(2)
const stop=error=>{console.error(JSON.stringify({error}));process.exit(1)}
const live=mode==='--live'
if(extra.length||(live?!path:path!==undefined||!['--sample','--miss'].includes(mode)))
 stop('Use --sample, --miss or --live site.json')
const options={redirect:'error',signal:AbortSignal.timeout(75000)}
if(live){
 const key=process.env.SCL_KEY
 if(!/^scl_[a-f0-9]{64}$/.test(key||''))stop('Set SCL_KEY privately to the API key.')
 let q
 try{
  const s=statSync(path)
  if(!s.isFile()||s.size>4096)stop('Use a regular JSON file of up to 4096 bytes.')
  q=JSON.parse(readFileSync(path,'utf8'))
 }catch{stop('Cannot read the site JSON file.')}
 const pair=p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite)&&Math.abs(p[0])<=179.95&&Math.abs(p[1])<=75
 const ring=q?.polygon?.coordinates
 const point=pair([q?.lon,q?.lat])&&[200,400,1000,undefined].includes(q?.width_m)
 const polygon=q?.polygon?.type==='Polygon'&&Array.isArray(ring)&&ring.length===1&&Array.isArray(ring[0])&&
  ring[0].length>=4&&ring[0].length<=33&&ring[0].every(pair)&&ring[0][0].every((v,i)=>v===ring[0].at(-1)[i])
 const fields=point?['lat','lon','width_m','min_clear']:['polygon','min_clear']
 if((!point&&!polygon)||Object.keys(q).some(k=>!fields.includes(k))||
   ('min_clear' in q&&(!Number.isFinite(q.min_clear)||q.min_clear<0||q.min_clear>100)))
  stop('Check the point or Polygon and min_clear in /docs. Send only the expected fields.')
 // Copy only the geometry, dropping foreign members, IDs and properties.
 const shape=point?{lat:q.lat,lon:q.lon,width_m:q.width_m}:{polygon:{type:'Polygon',coordinates:ring}}
 Object.assign(options,{method:'POST',body:JSON.stringify({...shape,min_clear:q.min_clear}),
  headers:{Authorization:'Bearer '+key,'Content-Type':'application/json','X-SCL-Client':'skill-v1'}})
}
const route=live?'/v1/latest':mode==='--miss'?'/field-no-match.json':'/field-ndvi.json'
try{
 const response=await fetch(base+route,options)
 if(!response.ok){
  const delay=response.headers.get('retry-after')
  const hint={400:'Review geometry and threshold.',401:'Check the API key.',429:'Check plan and rate limits.',503:'Upstream service unavailable.'}
  stop({http:response.status,message:hint[response.status]||'Check the service.',retry_after_seconds:delay?Number(delay):null})
 }
 const d=await response.json()
 if(!Array.isArray(d.checked)||typeof d.attribution!=='string'||!('latest' in d)||
   (d.latest!==null&&d.latest.pass!==true)||(d.latest===null&&d.best&&d.best.pass!==false))
  stop('Unexpected search result.')
 const detail=s=>{
  if(!s)return null
  const c=s.class_counts
  if(!Array.isArray(c)||c.length!==12||!c.every(n=>Number.isSafeInteger(n)&&n>=0)||
    !Number.isSafeInteger(s.pixels)||s.pixels<1||c.reduce((a,b)=>a+b)!==s.pixels||
    c[4]+c[5]+c[6]!==s.clear_pixels||!Number.isFinite(d.min_clear)||d.min_clear<0||d.min_clear>100)
   stop('Inconsistent classification counts or threshold.')
  // Use whole cells, including all excluded classes in the denominator.
  const baseCount=Math.floor(d.min_clear*s.pixels/100)
  const minimum=Math.max(1,baseCount+(100*baseCount/s.pixels<d.min_clear?1:0))
  if(s.pass!==(s.clear_pixels>=minimum))stop('Inconsistent screening decision.')
  return {id:s.id,acquired_utc:s.time,clear_pct:s.clear_pct,qualifying:s.clear_pixels,total:s.pixels,
   needed_to_pass:Math.max(0,minimum-s.clear_pixels),
   no_data_cells:c[0],saturated_or_defective_cells:c[1],topographic_shadow_cells:c[2],
   cloud_shadow_cells:c[3],unclassified_cells:c[7],medium_high_cloud_cells:c[8]+c[9],
   thin_cirrus_cells:c[10],snow_ice_cells:c[11],
   tile_cloud_pct:s.tile_cloud_pct,catalog:s.item_url,classification:s.scl_url}
 }
 console.log(JSON.stringify({source:live?'api':'archive',as_of:d.as_of,min_clear:d.min_clear,
  outcome:d.latest?'match':d.checked.length?'below_threshold':'no_coverage',passes_checked:d.checked.length,
  latest:detail(d.latest),best_rejected:d.latest?null:detail(d.best),catalog_truncated:d.catalog_truncated,
  remaining:live?response.headers.get('x-quota-remaining'):null,attribution:d.attribution},null,2))
}catch{stop('Request or response failed. Check usage before retrying.')}
