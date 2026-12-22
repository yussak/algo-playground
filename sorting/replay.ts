// Rust の EVENTS と同じ順序。各操作は 4 個の u32 で表す。
export const [COMPARE, SWAP, WRITE, PIVOT, FIXED, SCAN] = [0,1,2,3,4,5]

type Engine = {
  memory: WebAssembly.Memory
  buffer(): number
  trace(n:number,id:number): number
  set_cutoff(n:number):void
  events(): number
}

export class Replay {
  input: Uint32Array
  values: Uint32Array
  events: Uint32Array
  position = 0
  comparisons = 0
  changes = 0
  pivot = -1
  fixed = Infinity
  constructor(engine:Engine, input:Uint32Array, id:number) {
    this.input = input
    this.values = input.slice()
    new Uint32Array(engine.memory.buffer,engine.buffer(),input.length).set(input)
    const length = engine.trace(input.length,id)
    this.events = new Uint32Array(engine.memory.buffer,engine.events(),length*4).slice()
  }
  get length(){ return this.events.length / 4 }
  get current(){ return this.events.subarray((this.position-1)*4,this.position*4) }
  seek(step:number){
    if(step < this.position){
      this.values.set(this.input)
      this.position = this.comparisons = this.changes = 0
      this.pivot = -1
      this.fixed = Infinity
    }
    while(this.position < Math.min(step,this.length)){
      this.position++
      const [kind,i,j] = this.current
      const a = this.values
      switch(kind){
        case COMPARE: this.pivot = -1; this.comparisons++; break
        case SCAN: this.comparisons++; break
        case SWAP:
          ;[a[i],a[j]] = [a[j],a[i]]
          if(this.pivot === i) this.pivot = j
          else if(this.pivot === j) this.pivot = i
          this.changes++
          break
        case WRITE: a[i] = j; this.changes++; break
        case PIVOT: this.pivot = i; break
        case FIXED: this.fixed = i; break
      }
    }
  }
}
