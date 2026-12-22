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

export function quick(a: Uint32Array, lo = 0, hi = a.length) {
  while (hi - lo > 1) {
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
      quick(a, lo, j)
      lo = i
    } else {
      quick(a, i, hi)
      hi = j
    }
  }
}
export const algorithms = [bubble, merge, quick]
