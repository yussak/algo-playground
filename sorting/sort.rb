# Rust / JS と同じ分割方法、早期終了条件で比較する。
def bubble(a)
  (a.length - 1).downto(1) do |last|
    changed = false
    i = 0
    while i < last
      if a[i] > a[i + 1]
        a[i], a[i + 1] = a[i + 1], a[i]
        changed = true
      end
      i += 1
    end
    break unless changed
  end
end

def merge(a, lo = 0, hi = a.length, tmp = Array.new(a.length))
  return if hi - lo < 2
  mid = (lo + hi) / 2
  merge(a, lo, mid, tmp)
  merge(a, mid, hi, tmp)
  i, j = lo, mid
  (lo...hi).each do |k|
    if i < mid && (j == hi || a[i] <= a[j])
      tmp[k] = a[i]
      i += 1
    else
      tmp[k] = a[j]
      j += 1
    end
  end
  (lo...hi).each { |k| a[k] = tmp[k] }
end

def insertion(a, lo = 0, hi = a.length)
  (lo + 1...hi).each do |i|
    j = i
    while j > lo && a[j - 1] > a[j]
      a[j - 1], a[j] = a[j], a[j - 1]
      j -= 1
    end
  end
end

def quick(a, lo = 0, hi = a.length, cutoff = 1)
  while hi - lo > 1
    return insertion(a, lo, hi) if hi - lo <= cutoff
    pivot = a[(lo + hi) / 2]
    i, j = lo, hi
    while i < j
      i += 1 while a[i] < pivot
      j -= 1 while a[j - 1] > pivot
      break if i >= j
      a[i], a[j - 1] = a[j - 1], a[i]
      i += 1
      j -= 1
    end
    if j - lo < hi - i
      quick(a, lo, j, cutoff)
      lo = i
    else
      quick(a, i, hi, cutoff)
      hi = j
    end
  end
end

def measure(input, expected, id, cutoff = 16)
  run = id == 4 ? ->(a) { quick(a, 0, a.length, cutoff) } : method([:bubble, :merge, :quick, :insertion].fetch(id))
  repeats = 1
  trial = lambda do
    copies = Array.new(repeats) { input.dup }
    start = Process.clock_gettime(Process::CLOCK_MONOTONIC)
    copies.each { |a| run.call(a) }
    elapsed = Process.clock_gettime(Process::CLOCK_MONOTONIC) - start
    raise 'Ruby sort mismatch' unless copies.all? { |a| a == expected }
    elapsed * 1000
  end
  repeats *= 4 while trial.call < 2 && repeats < 256
  Array.new(5) { trial.call / repeats }.sort[2]
end
