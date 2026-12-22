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

import {Replay} from './replay.ts'
for (let id=0; id<3; id++) {
  for (const n of [2,10,50,200]) {
    for (const f of [i=>i,i=>n-i,()=>7,()=>Math.random()*8,()=>Math.random()*n]) {
      const input = Uint32Array.from({length:n},(_,i)=>f(i))
      const r = new Replay(w,input,id)
      r.seek(r.length)
      assert.deepEqual(r.values,input.slice().sort())
      const counts = [r.comparisons,r.changes]
      if(id===0 && input.every((x,i)=>x===n-i))
        assert.deepEqual(counts,[n*(n-1)/2,n*(n-1)/2])
      r.seek(0)
      assert.deepEqual(r.values,input)
      r.seek(r.length)
      assert.deepEqual([r.comparisons,r.changes],counts)
    }
  }
}
console.log('Trace replay and rewind OK')

for(const [id] of algorithms.entries()){
  const n = 10000
  const input = Uint32Array.from({length:n},(_,i)=>n-i)
  const memory = new Uint32Array(w.memory.buffer,w.buffer(),2*n)
  memory.set(input)
  memory.set(input,n)
  w.sort_at(n,id,n)
  assert.deepEqual(memory.slice(n),input.slice().sort())
  assert.deepEqual(memory.slice(0,n),input)
  const comparisons = w.count(n,id)
  if(id===0) assert.deepEqual([comparisons,w.changes()],[49995000,49995000])
  assert.deepEqual(memory.slice(0,n),memory.slice(n))
  const small = input.slice(0,100)
  const replay = new Replay(w,small,id)
  replay.seek(replay.length)
  memory.set(small)
  assert.equal(w.count(small.length,id),replay.comparisons)
  assert.equal(w.changes(),replay.changes)
}
console.log('Batch offsets and operation counts OK')

import {DefaultRubyVM} from '@ruby/wasm-wasi/dist/browser'
const module = await WebAssembly.compile(readFileSync('node_modules/@ruby/3.4-wasm-wasi/dist/ruby.wasm'))
const {vm} = await DefaultRubyVM(module,{consolePrint:false})
vm.eval(readFileSync('sort.rb','utf8'))
for(const id of algorithms.keys()){
  for(const input of [[],[1],[3,2,1],[0,1,2],[5,1,3,5,1,1],Array.from({length:100},(_,i)=>i*57%100)]){
    const expected = input.slice().sort((a,b)=>a-b)
    const time = vm.eval(`measure([${input}], [${expected}], ${id})`).toString()
    assert.ok(Number.isFinite(Number(time)) && Number(time)>=0)
  }
}
assert.throws(()=>vm.eval('measure([2,1], [2,1], 0)'),/Ruby sort mismatch/)
console.log('Ruby Wasm sorts and validation OK')
