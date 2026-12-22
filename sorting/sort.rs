// ブラウザからこの領域に Uint32Array で入力を書き込む。
static mut DATA: [u32; 10000] = [0; 10000];

#[no_mangle]
pub extern "C" fn buffer() -> *mut u32 {
    std::ptr::addr_of_mut!(DATA).cast()
}

#[no_mangle]
pub extern "C" fn sort(n: usize, algorithm: u32) {
    assert!(n <= 10000);
    // 単一スレッドの Wasm インスタンス内でのみ使用する。
    let a = unsafe { std::slice::from_raw_parts_mut(buffer(), n) };
    match algorithm {
        0 => bubble(a),
        1 => merge(a, &mut [0; 10000][..n]),
        2 => quick(a),
        _ => unreachable!(),
    }
}

fn bubble(a: &mut [u32]) {
    for end in (1..a.len()).rev() {
        let mut changed = false;
        for i in 0..end {
            if a[i] > a[i+1] {
                a.swap(i, i+1);
                changed = true;
            }
        }
        // 交換が一度もなければすでに整列済み。
        if !changed { break; }
    }
}

fn merge(a: &mut [u32], tmp: &mut [u32]) {
    if a.len() < 2 { return; }
    let m = a.len()/2;
    merge(&mut a[..m], &mut tmp[..m]);
    merge(&mut a[m..], &mut tmp[m..]);
    let (mut i, mut j) = (0, m);
    for x in tmp.iter_mut() {
        if i < m && (j == a.len() || a[i] <= a[j]) {
            *x = a[i];
            i += 1;
        } else {
            *x = a[j];
            j += 1;
        }
    }
    a.copy_from_slice(tmp);
}

fn quick(mut a: &mut [u32]) {
    while a.len() > 1 {
        let pivot = a[a.len()/2];
        let (mut i, mut j) = (0, a.len());
        while i < j {
            while a[i] < pivot { i += 1; }
            while a[j-1] > pivot { j -= 1; }
            if i >= j { break; }
            a.swap(i, j-1);
            i += 1;
            j -= 1;
        }
        // 小さい側だけ再帰し、スタックの深さを抑える。
        let (prefix, right) = a.split_at_mut(i);
        let left = &mut prefix[..j];
        if left.len() < right.len() {
            quick(left);
            a = right;
        } else {
            quick(right);
            a = left;
        }
    }
}
