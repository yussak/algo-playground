import {DefaultRubyVM} from '@ruby/wasm-wasi/dist/browser'
import rubySource from './sort.rb?raw'
import url from './sort.wasm?url&inline'
import { algorithms, hybrid } from './algorithms'

type Wasm = {
  memory: WebAssembly.Memory
  buffer(): number
  set_cutoff(n:number):void
  sort_at(n:number,id:number,offset:number):void
  count(n:number,id:number):number
  changes():number
}

export type Result = { n:number, id:number, times:number[], comparisons:number, changes:number }

function prepareBatch(wasm:Wasm, input:Uint32Array){
  const n = input.length
  const limit = Math.min(65536,Math.floor((1<<20)/n))
  const js = new Uint32Array(n*limit)
  const rust = new Uint32Array(wasm.memory.buffer,wasm.buffer(),n*limit)
  const views = Array.from({length:limit},(_,i)=>js.subarray(i*n,(i+1)*n))
  return {js,rust,views,limit}
}

function measure(wasm:Wasm, input:Uint32Array, expected:Uint32Array, id:number, cutoff:number, batch:ReturnType<typeof prepareBatch>): Result {
  const n = input.length
  const {js,rust,views,limit} = batch
  const sort = id===4 ? (a:Uint32Array)=>hybrid(a,cutoff) : algorithms[id]
  const actions = [(i:number)=>sort(views[i]), (i:number)=>wasm.sort_at(n,id,i*n)]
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
    let r = n<=256 ? 256 : 1
    while(trial(k,r)<2 && r<limit) r = Math.min(limit,r*4)
    return r
  })
  const times:number[][] = [[],[]]
  for(let round=0;round<5;round++){
    for(const k of round%2 ? [1,0] : [0,1]){
      let elapsed = trial(k,repeats[k])
      // JIT の最適化後に予備計測より短くなった場合は再調整する。
      while(elapsed<0.5 && repeats[k]<limit){
        repeats[k] = Math.min(limit,repeats[k]*4)
        elapsed = trial(k,repeats[k])
      }
      times[k].push(elapsed/repeats[k])
    }
  }
  rust.set(input)
  const comparisons = wasm.count(n,id)
  return {n,id,comparisons,changes:wasm.changes(),times:times.map(t=>t.sort((a,b)=>a-b)[2])}
}

type Request = {inputs:Uint32Array[], cutoff:number, rubyUrl?:string}

async function measureRuby(url:string, inputs:Uint32Array[], cutoff:number){
  self.postMessage({status:'Ruby を読み込み中…'})
  const response = await fetch(url)
  if(!response.ok) throw Error('Ruby VM unavailable')
  const module = await WebAssembly.compile(await response.arrayBuffer())
  const {vm} = await DefaultRubyVM(module,{consolePrint:false})
  vm.eval(rubySource)
  // Complete the cheaper sorts before the quadratic pass.
  for(const ids of [[1,2,4],[0,3]]){
    const ordered = ids[0]===0 ? [...inputs].sort((a,b)=>a.length-b.length) : inputs
    for(const input of ordered){
      const expected = input.slice().sort()
      // Only decimal values from Uint32Array are interpolated.
      vm.eval(`$input = [${input.join(',')}]; $expected = [${expected.join(',')}]`)
      for(const id of ids){
        const n = input.length
        self.postMessage({progress:{id,n}})
        const ruby = Number(vm.eval(`measure($input, $expected, ${id}, ${cutoff})`).toString())
        if(!Number.isFinite(ruby) || ruby<0) throw Error('Invalid timing')
        self.postMessage({id,n,ruby})
      }
    }
  }
}

self.onmessage = async ({data:{inputs,rubyUrl,cutoff}}: MessageEvent<Request>) => {
  try {
    const bytes = await (await fetch(url)).arrayBuffer()
    const {instance} = await WebAssembly.instantiate(bytes)
    const wasm = instance.exports as unknown as Wasm
    wasm.set_cutoff(cutoff)
    for(const input of inputs){
      const expected = input.slice().sort()
      const batch = prepareBatch(wasm,input)
      for(const id of [1,2,4,3,0]) self.postMessage(measure(wasm,input,expected,id,cutoff,batch))
    }
    if(rubyUrl){
      try { await measureRuby(rubyUrl,inputs,cutoff) }
      catch(e){
        console.error(e)
        self.postMessage({error:'Ruby の計測に失敗しました。JS と Rust の結果を表示しています。'})
      }
    }
  } catch(e) { self.postMessage({error:String(e)}) }
}
