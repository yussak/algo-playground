import {prepare,stop} from './player'
import {start,cancel} from './benchmark'
import {makeInput} from './input'

const get = (id:string)=>document.getElementById(id)!
const [algo,size,order] = document.querySelectorAll('select')
const lessons = [
  ['O(n²)','隣り合う数を比べ、大きい方を右へ移します。端まで進むたびに、残りの最大値の位置が決まります。','昇順で試そう。交換が一度も起きなければ、最初の1周で終了します。'],
  ['O(n log n)','配列を半分ずつに分け、短い配列から順に、先頭の小さい方を選んで結合します。','降順で試そう。並びが変わっても、分割する段数は同じです。'],
  ['O(n log n)','中央の値を基準に、小さい値を左、大きい値を右に集めます。左右で同じ操作を繰り返します。','重複が多い配列で試そう。基準値と同じ数も交換対象です。分割が偏り続けると最悪 O(n²) です。'],
  ['O(n²)','左側の整列済みの列に次の値を挿入します。左隣が大きい間だけ交換します。','末尾に最小値を置き、バブルと比較してみよう。どちらも交換は n−1 回ですが、比較回数は大きく変わります。'],
  ['O(n log n)','クイックソートで分割し、設定した長さ以下の部分配列は挿入ソートで仕上げます。','配列全体が閾値以下なら、最初から挿入ソートになります。']
]
const swaps = get('animswaps') as HTMLInputElement
let seed = Math.random()*2**32
let input:Uint32Array
function generate(){
  get('animdisorder').hidden = order.selectedIndex!==4
  input = makeInput(Number(size.value),order.selectedIndex,Number(swaps.value),seed)
  ;(get('new') as HTMLButtonElement).disabled = [1,2,5,6].includes(order.selectedIndex)
  prepare(input,algo.selectedIndex)
}
function lesson(){
  const [cost,desc,tip] = lessons[algo.selectedIndex]
  get('name').textContent=algo.selectedOptions[0].text
  get('cost').textContent='平均 '+cost
  get('explain').textContent=desc
  get('tip').textContent=tip
}
get('help').onclick=()=>document.querySelector('dialog')!.showModal()
get('new').onclick=()=>{seed = Math.random()*2**32;generate()}
swaps.oninput=()=>{
  get('animdisorder').querySelector('output')!.value=swaps.value
  generate()
}
get('animcutoff').onchange=()=>prepare(input,algo.selectedIndex)
algo.onchange=()=>{lesson();prepare(input,algo.selectedIndex)}
size.onchange=order.onchange=generate
size.replaceChildren(...[4,8,10,16,20,32,50,100,200].map(n=>new Option(String(n),String(n))))
size.value = '20'
function mode(watch:boolean){
  get('animation').hidden = !watch
  get('benchmark').hidden = get('help').hidden = watch
  get('watch').setAttribute('aria-pressed',String(watch))
  get('bench').setAttribute('aria-pressed',String(!watch))
  if(watch){
    cancel()
    if(input) prepare(input,algo.selectedIndex)
    else generate()
  } else {
    stop()
    start()
  }
}
get('watch').onclick=()=>{if(get('animation').hidden) mode(true)}
get('bench').onclick=()=>{if(get('benchmark').hidden) mode(false)}
lesson()
mode(new URLSearchParams(location.search).get('mode')!=='bench')
