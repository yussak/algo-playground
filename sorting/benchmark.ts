import Bench from './worker?worker&inline'
import type {Result} from './worker'
import {makeInput} from './input'

const get = (id:string)=>document.getElementById(id)!
const select = (id:string)=>get(id) as HTMLSelectElement
const sizes = [100,250,500,1000,2500,5000,10000]
const names = ['バブル','マージ','クイック']
const colors = ['#3655ed','#cb5319','#008573']
const costs = ['O(n²)','O(n log n)','O(n log n)']
const focus = select('focus')
const pattern = select('pattern')
const language = select('language')
const log = get('log') as HTMLInputElement
const state = get('state')
const plot = document.querySelector<SVGSVGElement>('#plot')!
const fmt = (v:number)=>v.toLocaleString('en-US')
const results = new Map<number,Result>()
const result = (n:number,id:number)=>results.get(n*3+id)
const ms = (v?:number)=>v===undefined?'—':v===0?'< 分解能':Number(v.toPrecision(3))+' ms'
const ratio = (a?:number,b?:number)=>a && b ? (a/b).toFixed(2)+'×':'—'
const enabled = [true,true,true]
let worker:Worker|undefined
let inputs:Uint32Array[] = []

export function cancel(){
  worker?.terminate()
  worker = undefined
}

function measure(fresh:boolean){
  cancel()
  results.clear()
  if(fresh) inputs = sizes.map(n=>makeInput(n,pattern.selectedIndex))
  ;(get('fresh') as HTMLButtonElement).disabled = [1,2].includes(pattern.selectedIndex)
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
  current.onmessage = ({data:r}:MessageEvent<Result & {error?:string}>)=>{
    if(current!==worker) return
    if(r.error) return finish(r.error)
    results.set(r.n*3+r.id,r)
    state.textContent = '計測中 '+results.size*2+' / '+sizes.length*6
    if(results.size===sizes.length*3) finish('✓ 全42条件で一致')
    render()
  }
  // 選択中のサイズを先に表示する。
  current.postMessage([...inputs].sort((a,b)=>Number(b.length===Number(focus.value))-Number(a.length===Number(focus.value))))
}

export function start(){
  if(results.size!==sizes.length*3) measure(!inputs.length)
  else render()
}

function render(){
  const n = Number(focus.value)
  const rows = names.map((_,id)=>result(n,id))
  const max = Math.max(0,...rows.flatMap(r=>r?.times??[]))
  get('pairs').innerHTML = rows.map((r,id)=>{
    const [js,wasm] = r?.times??[]
    return `<div class="pair"><div><b>${names[id]}ソート</b><small>平均 ${costs[id]}</small></div>
      <div>${[js,wasm].map((time,k)=>`<div class="timing"><span>${k?'Rust / Wasm':'JavaScript'}</span><div class="track"><div style="width:${time && max ? time/max*100:0}%"></div></div><b>${ms(time)}</b></div>`).join('')}</div>
      <div class="ratio"><small>速度比</small>${ratio(js,wasm)}</div></div>`
  }).join('')
  get('detail').textContent = fmt(n)+' 件の操作回数'
  get('counts').innerHTML = rows.map((r,id)=>{
    const prev = result(n/2,id)
    return `<div><b>${names[id]}ソート</b><p>比較　${r?fmt(r.comparisons):'—'} 回<br>${id===1?'書込':'交換'}　${r?fmt(r.changes):'—'} 回</p>
      <small>${sizes.includes(n/2)?fmt(n/2)+' → '+fmt(n)+' 件<br>JS '+ratio(r?.times[0],prev?.times[0])+'　Wasm '+ratio(r?.times[1],prev?.times[1]):'半分の要素数は計測対象外'}</small></div>`
  }).join('')
  draw()
}

function draw(){
  const width = plot.clientWidth
  if(!width) return
  const left = 58, right = width-24, top = 26, bottom = 226
  const x = (i:number)=>left+(right-left)*Math.log10(sizes[i]/sizes[0])/2
  const series = names.flatMap((_,id)=>[0,1].map(k=>({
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
      dots += `<circle cx="${x(i)}" cy="${cy}" r="3.5" fill="${k?'white':colors[id]}" stroke="${colors[id]}" stroke-width="2"><title>${names[id]} ${k?'Wasm':'JS'} · ${fmt(sizes[i])} 件 · ${ms(v)}</title></circle>`
    })
    svg += `<path d="${path}" stroke="${colors[id]}" fill="none" stroke-width="2" stroke-dasharray="${k?'6 4':'none'}"/>${dots}`
  }
  plot.innerHTML = svg
  const ticks = get('ticks').querySelectorAll('button')
  ticks.forEach((btn,i)=>{
    btn.style.left = x(i)+'px'
    btn.setAttribute('aria-pressed',String(i===focus.selectedIndex))
  })
  get('scale').textContent = '横軸は要素数の対数目盛り。'+(log.checked?'縦軸は1目盛りごとに10倍。分解能未満の点は省略。':'縦軸は0からの等間隔。')
}

sizes.forEach((n,i)=>{
  focus.add(new Option(fmt(n),String(n)))
  const btn = document.createElement('button')
  btn.textContent = fmt(n)
  btn.onclick = ()=>{focus.selectedIndex=i;render()}
  get('ticks').append(btn)
})
focus.value='10000'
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
focus.onchange = render
pattern.onchange = get('fresh').onclick = ()=>measure(true)
language.onchange = log.onchange = draw
get('run').onclick = ()=>{
  if(!worker) return measure(false)
  cancel()
  state.textContent = '計測を中止しました'
  get('run').textContent = '再計測'
}
new ResizeObserver(draw).observe(plot)
