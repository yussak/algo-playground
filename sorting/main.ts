import {prepare,stop} from './player'
import Bench from './worker?worker&inline'

const get = (id:string)=>document.getElementById(id)!
const [algo,size,order] = document.querySelectorAll('select')
const canvas = document.querySelector('#preview canvas') as HTMLCanvasElement
const dialog = document.querySelector('dialog')!
const after = get('after') as HTMLButtonElement
const lessons = [
  ['O(n²)','隣り合う数を比べ、大きい方を右へ移します。端まで進むたびに、残りの最大値の位置が決まります。','昇順で試そう。交換が一度も起きなければ、最初の1周で終了します。'],
  ['O(n log n)','配列を半分ずつに分け、短い配列から順に、先頭の小さい方を選んで結合します。','降順で試そう。並びが変わっても、分割する段数は同じです。'],
  ['O(n log n)','中央の値を基準に、小さい値を左、大きい値を右に集めます。左右で同じ操作を繰り返します。','重複が多い配列で試そう。基準値と同じ数も交換対象です。分割が偏り続けると最悪 O(n²) です。']
]
let input:Uint32Array, sorted:Uint32Array|undefined, worker:Worker|undefined
let showAfter = false
function draw(){
  if(watching) return
  const a = showAfter && sorted ? sorted : input
  const d = devicePixelRatio
  canvas.width = canvas.clientWidth*d
  canvas.height = canvas.clientHeight*d
  const ctx = canvas.getContext('2d')!
  const step = canvas.width/100
  const gradient = ctx.createLinearGradient(0,0,0,canvas.height)
  gradient.addColorStop(0,'#304fe8')
  gradient.addColorStop(1,'#859aff')
  ctx.fillStyle = gradient
  for(let i=0;i<100;i++){
    const h = Math.max(2*d,canvas.height*a[Math.round(i*(a.length-1)/99)]/a.length)
    ctx.beginPath()
    ctx.roundRect(i*step,canvas.height-h,step*.73,h,[2*d,2*d,0,0])
    ctx.fill()
  }
  get('before').setAttribute('aria-pressed',String(!showAfter))
  after.setAttribute('aria-pressed',String(showAfter))
}
function results(times?:number[]){
  document.querySelectorAll('output').forEach((out,i)=>{
    const t = times?.[i]
    out.textContent = t===undefined?'—':t<0.1?'< 0.1 ms':t.toFixed(2)+' ms'
    const bar = out.parentElement!.querySelector<HTMLElement>('.track div')!
    bar.style.width = times && Math.max(...times)>0 ? times[i]/Math.max(...times)*100+'%' : '0%'
  })
}
function run(){
  worker?.terminate()
  worker = undefined
  if(watching) return prepare(input,algo.selectedIndex)
  stop()
  const state = get('state')
  state.textContent='計測中…'
  results()
  after.disabled = true
  showAfter = false
  draw()
  worker = new Bench()
  const current = worker
  current.onerror = ()=>{if(current===worker) state.textContent='計測エラー'}
  current.onmessage = ({data})=>{
    if(current!==worker) return
    current.terminate()
    if(data.error){state.textContent=data.error; return}
    sorted = data.expected
    results(data.times)
    after.disabled=false
    state.textContent='✓ 結果一致'
  }
  current.postMessage({input,id:algo.selectedIndex})
}
function generate(){
  const n = Number(size.value)
  input = Uint32Array.from({length:n},(_,i)=>{
    switch(order.selectedIndex){
      case 1:return i+1
      case 2:return n-i
      case 3:return Math.ceil((1+Math.floor(Math.random()*8))*n/8)
      default:return 1+Math.floor(Math.random()*n)
    }
  })
  ;(get('shuffle') as HTMLButtonElement).disabled = [1,2].includes(order.selectedIndex)
  ;(get('new') as HTMLButtonElement).disabled = [1,2].includes(order.selectedIndex)
  run()
}
function lesson(){
  const [cost,desc,tip] = lessons[algo.selectedIndex]
  get('name').textContent=algo.selectedOptions[0].text
  get('cost').textContent='平均 '+cost
  get('explain').textContent=desc
  get('tip').textContent=tip
}
get('before').onclick=()=>{showAfter=false; draw()}
after.onclick=()=>{showAfter=true; draw()}
get('help').onclick=()=>dialog.showModal()
get('shuffle').onclick=generate
get('run').onclick=run
algo.onchange=()=>{lesson();run()}
size.onchange=order.onchange=generate
let watching = true
const sizes = [10000,20]
function mode(watch:boolean){
  if(size.dataset.ready) sizes[Number(watching)] = Number(size.value)
  size.dataset.ready = "1"
  watching = watch
  for(const id of ["player","source","stats","new"]) get(id).hidden = !watch
  for(const id of ["preview","results","run","help"]) get(id).hidden = watch
  get("watch").setAttribute("aria-pressed",String(watch))
  get("bench").setAttribute("aria-pressed",String(!watch))
  size.replaceChildren(...(watch?[10,20,50,100,200]:[100,1000,5000,10000]).map(n=>new Option(n.toLocaleString("ja-JP"),String(n))))
  size.value = String(sizes[Number(watch)])
  generate()
}
get("new").onclick=generate
get("watch").onclick=()=>{if(!watching) mode(true)}
get("bench").onclick=()=>{if(watching) mode(false)}
lesson()
mode(true)
new ResizeObserver(draw).observe(canvas)
