export function makeInput(n:number,order:number){
  return Uint32Array.from({length:n},(_,i)=>{
    switch(order){
      case 1:return i+1
      case 2:return n-i
      case 3:return Math.ceil((1+Math.floor(Math.random()*8))*n/8)
      default:return 1+Math.floor(Math.random()*n)
    }
  })
}
