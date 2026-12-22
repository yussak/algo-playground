import url from './sort.wasm?url&inline'
import { algorithms } from './algorithms'

type Wasm = {
  memory: WebAssembly.Memory
  buffer(): number
  sort_at(n:number,id:number,offset:number):void
  count(n:number,id:number):number
  changes():number
}

export type Result = { n:number, id:number, times:number[], comparisons:number, changes:number }

function measure(wasm:Wasm, input:Uint32Array, expected:Uint32Array, id:number): Result {
  const n = input.length
  const limit = Math.floor((1<<20)/n)
  const js = new Uint32Array(n*limit)
  const rust = new Uint32Array(wasm.memory.buffer,wasm.buffer(),n*limit)
  const views = Array.from({length:limit},(_,i)=>js.subarray(i*n,(i+1)*n))
  const actions = [(i:number)=>algorithms[id](views[i]), (i:number)=>wasm.sort_at(n,id,i*n)]
  function trial(k:number, repeats:number){
    const target = k ? rust : js
    const run = actions[k]
    for(let i=0;i<repeats;i++) target.set(input,i*n)
    const start = performance.now()
    for(let i=0;i<repeats;i++) run(i)
    const elapsed = performance.now()-start
    for(let i=0;i<repeats*n;i++){
      if(target[i]!==expected[i%n]) throw Error('整列結果が一致しません')
    }
    return elapsed
  }

  // タイマーの分解能に対して短い処理は複数の入力をまとめて測る。
  const repeats = [0,1].map(k=>{
    let r = 1
    while(trial(k,r)<2 && r<limit) r = Math.min(limit,r*4)
    return r
  })
  const times:number[][] = [[],[]]
  for(let round=0;round<5;round++){
    for(const k of round%2 ? [1,0] : [0,1]){
      times[k].push(trial(k,repeats[k])/repeats[k])
    }
  }
  rust.set(input)
  const comparisons = wasm.count(n,id)
  return {n,id,comparisons,changes:wasm.changes(),times:times.map(t=>t.sort((a,b)=>a-b)[2])}
}

self.onmessage = async ({data}: MessageEvent<Uint32Array[]>) => {
  try {
    const bytes = await (await fetch(url)).arrayBuffer()
    const {instance} = await WebAssembly.instantiate(bytes)
    const wasm = instance.exports as unknown as Wasm
    for(const input of data){
      const expected = input.slice().sort()
      for(const id of [1,2,0]) self.postMessage(measure(wasm,input,expected,id))
    }
  } catch(e) { self.postMessage({error:String(e)}) }
}
