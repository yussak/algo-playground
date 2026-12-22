import {algorithms} from './algorithms.ts'
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const {instance:{exports:w}} = await WebAssembly.instantiate(readFileSync('sort.wasm'))
for (const [id,sort] of algorithms.entries()) {
  for (const n of [0,1,2,3,7,12,99,10000]) {
    for (const f of [i=>i,i=>n-i,()=>5,()=>Math.random()*4,()=>Math.random()*2**32]) {
      const a = Uint32Array.from({length:n},(_,i)=>f(i))
      const expected = a.slice().sort()
      const b = new Uint32Array(w.memory.buffer,w.buffer(),n)
      b.set(a)
      sort(a)
      w.sort(n,id)
      assert.deepEqual(a,expected)
      assert.deepEqual(b,expected)
    }
  }
  console.log(sort.name,'OK')
}
