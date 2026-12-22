import {DefaultRubyVM} from '@ruby/wasm-wasi/dist/browser'
import rubySource from './sort.rb?raw'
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

type Request = {inputs:Uint32Array[], rubyUrl?:string}

async function measureRuby(url:string, inputs:Uint32Array[]){
  self.postMessage({status:'Ruby を読み込み中…'})
  const response = await fetch(url)
  if(!response.ok) throw Error('Ruby VM unavailable')
  const module = await WebAssembly.compile(await response.arrayBuffer())
  const {vm} = await DefaultRubyVM(module,{consolePrint:false})
  vm.eval(rubySource)
  // Complete the cheaper sorts before the quadratic pass.
  for(const ids of [[1,2],[0]]){
    const ordered = ids[0]===0 ? [...inputs].sort((a,b)=>a.length-b.length) : inputs
    for(const input of ordered){
      const expected = input.slice().sort()
      // Only decimal values from Uint32Array are interpolated.
      vm.eval(`$input = [${input.join(',')}]; $expected = [${expected.join(',')}]`)
      for(const id of ids){
        const n = input.length
        self.postMessage({progress:{id,n}})
        const ruby = Number(vm.eval(`measure($input, $expected, ${id})`).toString())
        if(!Number.isFinite(ruby) || ruby<0) throw Error('Invalid timing')
        self.postMessage({id,n,ruby})
      }
    }
  }
}

self.onmessage = async ({data:{inputs,rubyUrl}}: MessageEvent<Request>) => {
  try {
    const bytes = await (await fetch(url)).arrayBuffer()
    const {instance} = await WebAssembly.instantiate(bytes)
    const wasm = instance.exports as unknown as Wasm
    for(const input of inputs){
      const expected = input.slice().sort()
      for(const id of [1,2,0]) self.postMessage(measure(wasm,input,expected,id))
    }
    if(rubyUrl){
      try { await measureRuby(rubyUrl,inputs) }
      catch(e){
        console.error(e)
        self.postMessage({error:'Ruby の計測に失敗しました。JS と Rust の結果を表示しています。'})
      }
    }
  } catch(e) { self.postMessage({error:String(e)}) }
}
