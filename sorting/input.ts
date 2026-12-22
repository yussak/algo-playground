export function makeInput(n:number,order:number,swaps=1,seed=Math.random()*2**32){
  const a = Uint32Array.from({length:n},(_,i)=>{
    switch(order){
      case 1: case 4:return i+1
      case 2:return n-i
      case 3:return Math.ceil((1+Math.floor(Math.random()*8))*n/8)
      case 5:return (i+1)%n+1
      case 6:return Math.ceil(n/2)
      default:return 1+Math.floor(Math.random()*n)
    }
  })
  if(order===4 && n>1){
    // 同じシードなら、スライダーを戻したときも同じ交換列を再現できる。
    let state = (seed ^ n) || 1
    function index(limit:number){
      state ^= state << 13
      state ^= state >>> 17
      state ^= state << 5
      return Math.floor((state>>>0)/2**32*limit)
    }
    for(let k=0;k<swaps;k++){
      const i = index(n)
      const j = (i+1+index(n-1))%n
      ;[a[i],a[j]] = [a[j],a[i]]
    }
  }
  return a
}

export function crossings(differences:(number|undefined)[]){
  const changes:number[] = []
  for(let i=1;i<differences.length;i++){
    const a = differences[i-1], b = differences[i]
    if(a!==undefined && b!==undefined && a*b<0) changes.push(i)
  }
  return changes
}
