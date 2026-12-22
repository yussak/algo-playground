import url from './sort.wasm?url&inline'
import { algorithms } from './algorithms'

type Wasm = {memory: WebAssembly.Memory, buffer(): number, sort(n:number,id:number):void}

self.onmessage = async ({data:{input,id}}: MessageEvent<{input:Uint32Array,id:number}>) => {
  try {
    const bytes = await (await fetch(url)).arrayBuffer()
    const {instance} = await WebAssembly.instantiate(bytes)
    const wasm = instance.exports as unknown as Wasm
    const n = input.length
    const js = new Uint32Array(n)
    const rust = new Uint32Array(wasm.memory.buffer, wasm.buffer(), n)
    const expected = input.slice().sort()
    const times:number[][] = [[],[]]
    const actions = [()=>algorithms[id](js), ()=>wasm.sort(n,id)]
    // 最初の1回を除外し、実行順を交互に変える。
    for (let trial = 0; trial <= 5; trial++) {
      for (const k of trial % 2 ? [0,1] : [1,0]) {
        const target = k ? rust : js
        target.set(input)
        const run = actions[k]
        const start = performance.now()
        run()
        const ms = performance.now() - start
        if (!target.every((v,i)=>v===expected[i])) throw Error('整列結果が一致しません')
        if (trial) times[k].push(ms)
      }
    }
    self.postMessage({times:times.map(t=>t.sort((a,b)=>a-b)[2]),expected:rust.slice()})
  } catch(e) { self.postMessage({error:String(e)}) }
}
