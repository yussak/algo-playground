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
for (let id=0; id<algorithms.length; id++) {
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

import {makeInput,crossings} from './input.ts'
import {hybrid} from './algorithms.ts'
assert.deepEqual(crossings([-1,2,3,-1,undefined,2,0,-1]),[1,3])
assert.deepEqual(makeInput(32,4,7,2026),makeInput(32,4,7,2026))
assert.deepEqual(makeInput(32,4,0),makeInput(32,1))
const tail = makeInput(256,5)
for(const [id,expected] of [[0,32640],[3,509]]){
  new Uint32Array(w.memory.buffer,w.buffer(),256).set(tail)
  assert.equal(w.count(256,id),expected)
  assert.equal(w.changes(),255)
}
for(const cutoff of [2,4,8,16,32,64,128]){
  w.set_cutoff(cutoff)
  for(const n of [cutoff,cutoff+1,200]){
    const input = makeInput(n,4,12,4567)
    const expected = input.slice().sort()
    const r = new Replay(w,input,4)
    r.seek(r.length)
    assert.deepEqual(r.values,expected)
    assert.equal(r.events[0]===3,n>cutoff)
    vm.eval(`measure([${input}], [${expected}], 4, ${cutoff})`)
    hybrid(input,cutoff)
    assert.deepEqual(input,expected)
  }
}
console.log('Crossings, input patterns and hybrid cutoffs OK')
