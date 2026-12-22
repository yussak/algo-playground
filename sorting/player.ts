import url from './sort.wasm?url&inline'
import source from './sort.rs?raw'
import { Replay, COMPARE, SWAP, WRITE, PIVOT, FIXED, SCAN } from './replay'

const get = (id:string)=>document.getElementById(id)!
const canvas = get('bars') as HTMLCanvasElement
const seek = get('seek') as HTMLInputElement
const speed = get('speed') as HTMLSelectElement
const pre = document.querySelector('pre')!
const lines = source.split('\n')
const multi = get('multi') as HTMLInputElement
const lanes = get('lanes')
const tracks = ['バブルソート','マージソート','クイックソート','挿入ソート','ハイブリッドソート'].map(name=>{
  const label = document.createElement('b')
  const chart = document.createElement('canvas')
  chart.setAttribute('aria-label',name)
  lanes.append(label,chart)
  return {name,label,chart}
})
let group:Replay[] = []
let cursor = 0
let total = 0
let replay:Replay | undefined
let timer = 0
let version = 0
let algorithm = 0
let engine: ConstructorParameters<typeof Replay>[0] | undefined

export function stop(){
  version++
  pause()
  replay = undefined
  group = []
}

export async function prepare(input:Uint32Array,id:number){
  stop()
  const token = version
  algorithm = id
  try {
    if(!engine){
      const bytes = await (await fetch(url)).arrayBuffer()
      const {instance} = await WebAssembly.instantiate(bytes)
      if(token!==version) return
      engine = instance.exports as unknown as ConstructorParameters<typeof Replay>[0]
    }
    engine.set_cutoff(Number((get('animcutoff') as HTMLSelectElement).value))
    group = multi.checked ? tracks.map((_,i)=>new Replay(engine!, input,i)) : [new Replay(engine,input,id)]
    replay = multi.checked ? group[id] : group[0]
    cursor = 0
    total = Math.max(...group.map(r=>r.length))
    seek.max = String(total)
    lanes.hidden = !multi.checked
    canvas.hidden = multi.checked
    const start = lines.findIndex(l=>l.startsWith('fn '+['bubble','merge','quick','insertion','insertion'][id]+'<'))
    const end = id===4 ? lines.length-1 : lines.findIndex((l,i)=>i>start && l==='}')
    pre.replaceChildren()
    for(let i=start;i<=end;i++){
      if(lines[i].includes('log::<R>')) continue
      const line = document.createElement('span')
      line.id = 'line'+(i+1)
      line.textContent = lines[i]
      pre.append(line)
    }
    pre.scrollTop = pre.scrollLeft = 0
    render()
  } catch {
    get('action').textContent = 'Wasm の読み込みに失敗しました。再読み込みしてください。'
  }
}

function paint(){
  if(!replay) return
  if(!multi.checked) return draw(canvas,replay)
  group.forEach((r,i)=>{
    const {name,label,chart} = tracks[i]
    label.textContent = name+'　'+r.position+' / '+r.length+(r.position===r.length?'　✓ 完了':'')
    draw(chart,r)
  })
}

function draw(canvas:HTMLCanvasElement,replay:Replay){
  if(!canvas.clientWidth) return
  const {values:a,current,position,length,pivot,fixed} = replay
  const [kind,i,j] = current
  const d = devicePixelRatio
  canvas.width = canvas.clientWidth*d
  canvas.height = canvas.clientHeight*d
  const ctx = canvas.getContext('2d')!
  ctx.scale(d,d)
  const step = canvas.clientWidth/a.length
  const height = canvas.clientHeight
  ctx.textAlign = 'center'
  ctx.font = '600 12px monospace'
  a.forEach((v,k)=>{
    const h = Math.max(3,(height-22)*v/a.length)
    const active = k===i || ((kind===COMPARE || kind===SWAP) && k===j)
    ctx.fillStyle = position===length || k>=fixed ? '#109b78'
      : active && (kind===COMPARE || kind===SCAN) ? '#edaa17'
      : active && (kind===SWAP || kind===WRITE) ? '#f15c55'
      : k===pivot ? '#9354d7' : '#506bea'
    const gap = Math.min(6, step*.22)
    ctx.beginPath()
    ctx.roundRect(step*k+gap/2,height-h,step-gap,h,[4,4,0,0])
    ctx.fill()
    if(step>=24){
      ctx.fillStyle='#35415b'
      ctx.fillText(String(v),step*(k+.5),height-h-6)
    }
  })
}

function render(){
  if(!replay) return
  const {values:a,current,position,length,comparisons,changes} = replay
  const [kind,i,j,line] = current
  const done = cursor===total
  seek.value = String(cursor)
  get('count').textContent = cursor+' / '+total+' ステップ'
  get('stats').textContent = '比較 '+comparisons+' 回　'+(algorithm===1?'書き込み ':'交換 ')+changes+' 回'
  get('play').textContent = timer?'Ⅱ 一時停止':done?'▶ もう一度':position?'▶ 再開':'▶ 再生'
  ;(get('back') as HTMLButtonElement).disabled = !position
  ;(get('next') as HTMLButtonElement).disabled = done
  let message = '再生、または「次へ」で1操作ずつ確認できます'
  switch(kind){
    case COMPARE: message = a[i]+' と '+a[j]+' を比較'; break
    case SCAN: message = a[i]+' と基準値 '+j+' を比較'; break
    case SWAP: message = (i+1)+' 番目と '+(j+1)+' 番目を交換'; break
    case WRITE: message = (i+1)+' 番目に '+j+' を書き込み'; break
    case PIVOT: message = a[i]+' を基準値に選択'; break
    case FIXED: message = (i+1)+' 番目の値 '+a[i]+' が確定'; break
  }
  if(algorithm===4 && line){
    const split = lines.findIndex(l=>l.startsWith('fn quick<'))
    message = (line<=split?'挿入':'クイック')+' ・ '+message
  }
  if(multi.checked){
    const completed = group.filter(r=>r.position===r.length).length
    if(done) message = '全アルゴリズムの整列完了'
    else if(position===length) message = `${completed} / ${group.length} 種類が整列完了`
    else message = tracks[algorithm].name+' ・ '+message
  } else if(done){
    message = '整列完了'
  }
  get('action').textContent = message
  pre.querySelector('.active')?.classList.remove('active')
  const active = get('line'+line)
  if(active && position<length){
    active.classList.add('active')
    pre.scrollTop = active.offsetTop - pre.clientHeight/2
    pre.scrollLeft = Math.max(0,active.textContent!.search(/\S/)*7-18)
  }
  paint()
}

function pause(){
  cancelAnimationFrame(timer)
  timer = 0
}
function advance(step:number){
  cursor = Math.max(0, Math.min(step,total))
  group.forEach(r=>r.seek(cursor))
}
multi.onchange = ()=>{
  if(replay) prepare(replay.input,algorithm)
}
function move(step:number){
  pause()
  advance(step)
  render()
}
get('play').onclick = ()=>{
  if(!replay) return
  if(timer) return move(cursor)
  if(cursor===total) advance(0)
  let last = performance.now(), budget = 0
  function tick(now:number){
    if(!replay) return
    budget += Math.min(100,now-last)*parseFloat(speed.value)/100
    last = now
    const steps = Math.floor(budget)
    budget -= steps
    advance(cursor+steps)
    timer = cursor===total ? 0 : requestAnimationFrame(tick)
    if(steps) render()
  }
  timer = requestAnimationFrame(tick)
  render()
}
get('next').onclick = ()=>move(cursor+1)
get('back').onclick = ()=>move(cursor-1)
document.addEventListener('keydown', event=>{
  if(!replay || get('animation').hidden || event.defaultPrevented || event.isComposing) return
  if(event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return
  if(event.key!=='ArrowLeft' && event.key!=='ArrowRight') return
  // スライダーなどの標準キー操作と二重に移動しないようにする。
  const target = event.target
  if(target instanceof HTMLElement && (target.isContentEditable ||
    target.closest('select, textarea, input:not([type=checkbox]), dialog'))) return
  event.preventDefault()
  move(cursor + (event.key==='ArrowRight' ? 1 : -1))
})
get('reset').onclick = ()=>move(0)
seek.oninput = ()=>move(Number(seek.value))
new ResizeObserver(paint).observe(get('player'))
