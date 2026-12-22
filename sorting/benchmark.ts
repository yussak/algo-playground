import Bench from './worker?worker&inline'
import type {Result} from './worker'
import {makeInput,crossings} from './input'

const get = (id:string)=>document.getElementById(id)!
const select = (id:string)=>get(id) as HTMLSelectElement
const ranges = [[4,8,16,32,64,128,256],[100,250,500,1000,2500,5000,10000]]
const range = select('range')
const cutoff = select('cutoff')
const opponent = select('opponent')
const swaps = get('swaps') as HTMLInputElement
let seed = Math.random()*2**32
let sizes = ranges[0]
const names = ['バブル','マージ','クイック','挿入','ハイブリッド']
const colors = ['#3655ed','#cb5319','#008573','#bc2676','#7056c8']
const costs = ['O(n²)','O(n log n)','O(n log n)','O(n²)','O(n log n)']
const focus = select('focus')
const pattern = select('pattern')
const language = select('language')
const ruby = get('ruby') as HTMLInputElement
const labels = ['JavaScript','Rust / Wasm','Ruby / Wasm']
const environments = ()=>ruby.checked ? labels : labels.slice(0,2)
const log = get('log') as HTMLInputElement
const state = get('state')
const plot = document.querySelector<SVGSVGElement>('#plot')!
const fmt = (v:number)=>v.toLocaleString('en-US')
const results = new Map<number,Result>()
const result = (n:number,id:number)=>results.get(n*names.length+id)
const ms = (v?:number)=>v===undefined?'—':v===0?'< 分解能':v<0.01 ? Number((v*1000).toPrecision(3))+' µs' : Number(v.toPrecision(3))+' ms'
const ratio = (a?:number,b?:number)=>a && b ? (a/b < 0.01 ? '<0.01' : (a/b).toFixed(2))+'×':'—'
const enabled = names.map(()=>true)
let worker:Worker|undefined
let inputs:Uint32Array[] = []

export function cancel(){
  worker?.terminate()
  worker = undefined
}

function completed(){
  let count = 0
  for(const row of results.values()) count += row.times.length
  return count
}
function total(){ return sizes.length*names.length*environments().length }

function measure(fresh:boolean){
  cancel()
  results.clear()
  get('disorder').hidden = pattern.selectedIndex!==4
  if(fresh) inputs = sizes.map(n=>makeInput(n,pattern.selectedIndex,Number(swaps.value),seed))
  ;(get('fresh') as HTMLButtonElement).disabled = [1,2,5,6].includes(pattern.selectedIndex)
  const current = worker = new Bench()
  state.textContent = '計測中…'
  get('run').textContent = '中止'
  render()
  function finish(message:string){
    if(worker!==current) return
    cancel()
    state.textContent = message
    get('run').textContent = '再計測'
  }
  current.onerror = ()=>finish('計測エラー')
  current.onmessage = ({data:r}:MessageEvent<Result | {error:string} | {status:string} | {progress:{id:number,n:number}} | {id:number,n:number,ruby:number}>)=>{
    if(current!==worker) return
    if('error' in r) return finish(r.error)
    if('status' in r){ state.textContent=r.status; return }
    if('progress' in r){
      state.textContent = `Ruby · ${names[r.progress.id]} ${fmt(r.progress.n)} 件（${completed()}/${total()}）`
      return
    }
    if('ruby' in r) result(r.n,r.id)!.times[2] = r.ruby
    else results.set(r.n*names.length+r.id,r)
    state.textContent = '計測中 '+completed()+' / '+total()
    if(completed()===total()) finish('✓ 全'+total()+'条件で一致')
    render()
  }
  // 選択中のサイズを先に表示する。
  current.postMessage({
    inputs:[...inputs].sort((a,b)=>Number(b.length===Number(focus.value))-Number(a.length===Number(focus.value))),
    cutoff:Number(cutoff.value),
    rubyUrl:ruby.checked ? new URL('./ruby.wasm',document.baseURI).href : undefined
  })
}

export function start(){
  if(completed()!==total()) measure(!inputs.length)
  else render()
}

function showCrossings(){
  const other = Number(opponent.value)
  const n = Number(focus.value)
  get('crossings').innerHTML = environments().map((label,k)=>{
    const diff = sizes.map(size=>{
      const a = result(size,3)?.times[k], b = result(size,other)?.times[k]
      return a && b ? a-b : undefined
    })
    const changes = crossings(diff).map(i=>fmt(sizes[i-1])+'〜'+fmt(sizes[i])+'件')
    const d = diff[focus.selectedIndex]
    const winner = d===undefined?'—':d===0?'同タイム':(d<0?'挿入':names[other])+'が高速'
    const status = changes.length ? changes.join('、') : diff.some(v=>v===undefined) ? 'データ不足' : '逆転なし'
    return `<div><strong>${label}</strong><span>${fmt(n)}件で${winner}</span><small>逆転区間　${status}</small></div>`
  }).join('')
}

function render(){
  showCrossings()
  const n = Number(focus.value)
  const rows = names.map((_,id)=>result(n,id))
  const max = Math.max(0,...rows.flatMap(r=>r?.times??[]))
  get('pairs').innerHTML = rows.map((r,id)=>{
    const times = environments().map((_,k)=>r?.times[k])
    return `<div class="pair"><div><b>${names[id]}ソート</b><small>平均 ${costs[id]}</small></div>
      <div>${times.map((time,k)=>`<div class="timing"><span>${labels[k]}</span><div class="track"><div style="width:${time && max ? time/max*100:0}%"></div></div><b>${ms(time)}</b><span class="ratio">${k?ratio(times[0],time):"基準"}</span></div>`).join('')}</div>
      </div>`
  }).join('')
  get('detail').textContent = fmt(n)+' 件の操作回数'
  get('counts').innerHTML = rows.map((r,id)=>{
    const prev = result(n/2,id)
    return `<div><b>${names[id]}ソート</b><p>比較　${r?fmt(r.comparisons):'—'} 回<br>${id===1?'書込':'交換'}　${r?fmt(r.changes):'—'} 回</p>
      <small>${sizes.includes(n/2)?fmt(n/2)+' → '+fmt(n)+' 件<br>JS '+ratio(r?.times[0],prev?.times[0])+'　Rust '+ratio(r?.times[1],prev?.times[1])+(ruby.checked?'　Ruby '+ratio(r?.times[2],prev?.times[2]):''):'半分の要素数は計測対象外'}</small></div>`
  }).join('')
  draw()
}

function draw(){
  const width = plot.clientWidth
  if(!width) return
  const left = 58, right = width-24, top = 26, bottom = 226
  const x = (i:number)=>left+(right-left)*Math.log10(sizes[i]/sizes[0])/Math.log10(sizes[sizes.length-1]/sizes[0])
  const series = names.flatMap((_,id)=>environments().map((_,k)=>({
    id,k,points:sizes.map(n=>result(n,id)?.times[k])
  }))).filter(s=>enabled[s.id] && (!language.selectedIndex || language.selectedIndex===s.k+1))
  const values = series.flatMap(s=>s.points).filter((v):v is number=>v!==undefined && v>0)
  const high = Math.max(...values,0.001)
  const upper = log.checked?Math.ceil(Math.log10(high)):high
  const lower = log.checked?Math.min(upper-1,Math.floor(Math.log10(Math.min(...values,high)))):0
  const y = (v:number)=>bottom-(bottom-top)*(v-lower)/(upper-lower)
  const divisions = log.checked?upper-lower:4
  plot.setAttribute('viewBox',`0 0 ${width} 240`)
  let svg = '<text x="0" y="12">ms</text>'
  for(let i=0;i<=divisions;i++){
    const v = lower+(upper-lower)*i/divisions
    svg += `<path d="M${left} ${y(v)} H${right}" stroke="#e0e6f1"/><text x="50" y="${y(v)+4}" text-anchor="end">${Number((log.checked?10**v:v).toPrecision(3))}</text>`
  }
  svg += `<path d="M${x(focus.selectedIndex)} ${top} V${bottom}" stroke="#8794b9" stroke-dasharray="3 3"/>`
  for(const {id,k,points} of series){
    let path = '', dots = '', connected = false
    points.forEach((v,i)=>{
      if(v===undefined || (log.checked && !v)){ connected=false;return }
      const cy = y(log.checked?Math.log10(v):v)
      path += (connected?'L':'M')+x(i)+' '+cy
      connected = true
      dots += `<circle cx="${x(i)}" cy="${cy}" r="3.5" fill="${k?'white':colors[id]}" stroke="${colors[id]}" stroke-width="2"><title>${names[id]} ${labels[k]} · ${fmt(sizes[i])} 件 · ${ms(v)}</title></circle>`
    })
    svg += `<path d="${path}" stroke="${colors[id]}" fill="none" stroke-width="2" stroke-dasharray="${['none','6 4','2 3'][k]}"/>${dots}`
  }
  plot.innerHTML = svg
  const ticks = get('ticks').querySelectorAll('button')
  ticks.forEach((btn,i)=>{
    btn.style.left = x(i)+'px'
    btn.setAttribute('aria-pressed',String(i===focus.selectedIndex))
  })
  get('scale').textContent = '横軸は要素数の対数目盛り。'+(log.checked?'縦軸は1目盛りごとに10倍。分解能未満の点は省略。':'縦軸は0からの等間隔。')
}

function setRange(){
  sizes = ranges[range.selectedIndex]
  focus.replaceChildren()
  get('ticks').replaceChildren()
  sizes.forEach((n,i)=>{
  focus.add(new Option(fmt(n),String(n)))
  const btn = document.createElement('button')
  btn.textContent = fmt(n)
  btn.onclick = ()=>{focus.selectedIndex=i;render()}
  get('ticks').append(btn)
})
  focus.value=range.selectedIndex===0?'32':'10000'
}
if(new URLSearchParams(location.search).get('range')==='large') range.selectedIndex=1
setRange()
range.onchange=()=>{setRange();measure(true)}
cutoff.onchange=()=>measure(false)
opponent.onchange=showCrossings
swaps.oninput=()=>{get('disorder').querySelector('output')!.value=swaps.value}
swaps.onchange=()=>measure(true)
get('example').onclick=()=>{
  pattern.selectedIndex=5
  opponent.value='0'
  focus.value=range.selectedIndex===0?'256':'10000'
  measure(true)
}
names.forEach((name,id)=>{
  const btn = document.createElement('button')
  btn.innerHTML = `<i style="background:${colors[id]}"></i>${name}`
  btn.setAttribute('aria-pressed','true')
  btn.onclick = ()=>{
    if(enabled[id] && enabled.filter(Boolean).length===1) return
    enabled[id] = !enabled[id]
    btn.setAttribute('aria-pressed',String(enabled[id]))
    draw()
  }
  get('keys').append(btn)
})
if(location.protocol==="file:"){
  ruby.disabled = true
  ruby.parentElement!.append(" ※ Ruby は HTTP 配信時のみ利用できます")
}
ruby.onchange = ()=>{
  language.options[3].hidden = !ruby.checked
  get('rubyKey').hidden = !ruby.checked
  if(!ruby.checked && language.selectedIndex===3) language.selectedIndex=0
  measure(false)
}
focus.onchange = render
pattern.onchange = ()=>measure(true)
get('fresh').onclick = ()=>{seed=Math.random()*2**32; measure(true)}
language.onchange = log.onchange = draw
get('run').onclick = ()=>{
  if(!worker) return measure(false)
  cancel()
  state.textContent = '計測を中止しました'
  get('run').textContent = '再計測'
}
new ResizeObserver(draw).observe(plot)
