export function bubble(a: Uint32Array) {
  for (let end = a.length - 1; end > 0; end--) {
    let changed = false
    for (let i = 0; i < end; i++) {
      if (a[i] > a[i+1]) {
        const x = a[i]
        a[i] = a[i+1]
        a[i+1] = x
        changed = true
      }
    }
    if (!changed) break
  }
}

export function merge(a: Uint32Array, lo = 0, hi = a.length, tmp = new Uint32Array(a.length)) {
  if (hi - lo < 2) return
  const mid = (lo + hi) >>> 1
  merge(a, lo, mid, tmp)
  merge(a, mid, hi, tmp)
  let i = lo, j = mid
  for (let k = lo; k < hi; k++) {
    tmp[k] = i < mid && (j === hi || a[i] <= a[j]) ? a[i++] : a[j++]
  }
  for (let k = lo; k < hi; k++) a[k] = tmp[k]
}

export function insertion(a: Uint32Array, lo = 0, hi = a.length) {
  for(let i=lo+1;i<hi;i++){
    for(let j=i;j>lo && a[j-1]>a[j];j--){
      const x = a[j]
      a[j] = a[j-1]
      a[j-1] = x
    }
  }
}

export function hybrid(a:Uint32Array, cutoff=16){
  quick(a,0,a.length,cutoff)
}

export function quick(a: Uint32Array, lo = 0, hi = a.length, cutoff = 1) {
  while (hi - lo > 1) {
    if(hi-lo<=cutoff) return insertion(a,lo,hi)
    const pivot = a[(lo + hi) >>> 1]
    let i = lo, j = hi
    while (i < j) {
      while (a[i] < pivot) i++
      while (a[j-1] > pivot) j--
      if (i >= j) break
      const x = a[i]
      a[i++] = a[j-1]
      a[--j] = x
    }
    if (j - lo < hi - i) {
      quick(a, lo, j, cutoff)
      lo = i
    } else {
      quick(a, i, hi, cutoff)
      hi = j
    }
  }
}
export const algorithms = [bubble, merge, quick, insertion, hybrid]
