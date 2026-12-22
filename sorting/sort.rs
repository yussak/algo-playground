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
    dispatch::<false>(a, algorithm);
}

// 200件の降順バブルソートでも比較・交換は各19,900回。
static mut EVENTS: [[u32; 4]; 41000] = [[0; 4]; 41000];
static mut COUNT: usize = 0;

#[no_mangle]
pub extern "C" fn events() -> *mut [u32; 4] {
    std::ptr::addr_of_mut!(EVENTS).cast()
}

#[no_mangle]
pub extern "C" fn trace(n: usize, algorithm: u32) -> usize {
    assert!(n <= 200);
    unsafe {
        COUNT = 0;
        dispatch::<true>(std::slice::from_raw_parts_mut(buffer(), n), algorithm);
        COUNT
    }
}

const COMPARE: u32 = 0;
const SWAP: u32 = 1;
const WRITE: u32 = 2;
const PIVOT: u32 = 3;
const FIXED: u32 = 4;
const SCAN: u32 = 5;

// 計測版ではコンパイル時に記録を取り除く。行番号は次の操作を指す。
#[inline(always)]
fn log<const RECORD: bool>(kind: u32, i: usize, value: usize, line: u32) {
    if RECORD {
        unsafe {
            EVENTS[COUNT] = [kind, i as u32, value as u32, line + 1];
            COUNT += 1;
        }
    }
}

fn dispatch<const R: bool>(a: &mut [u32], algorithm: u32) {
    match algorithm {
        0 => bubble::<R>(a),
        1 => merge::<R>(a, &mut [0; 10000][..a.len()], 0),
        2 => quick::<R>(a, 0),
        _ => unreachable!(),
    }
}

fn bubble<const R: bool>(a: &mut [u32]) {
    for end in (1..a.len()).rev() {
        let mut changed = false;
        for i in 0..end {
            log::<R>(COMPARE, i, i+1, line!());
            if a[i] > a[i+1] {
                log::<R>(SWAP, i, i+1, line!());
                a.swap(i, i+1);
                changed = true;
            }
        }
        // 交換が一度もなければすでに整列済み。
        log::<R>(FIXED, end, end, line!());
        if !changed { break; }
    }
}

fn merge<const R: bool>(a: &mut [u32], tmp: &mut [u32], base: usize) {
    if a.len() < 2 { return; }
    let m = a.len()/2;
    merge::<R>(&mut a[..m], &mut tmp[..m], base);
    merge::<R>(&mut a[m..], &mut tmp[m..], base+m);
    let (mut i, mut j) = (0, m);
    for x in tmp.iter_mut() {
        if i < m && j < a.len() { log::<R>(COMPARE, base+i, base+j, line!()); }
        if i < m && (j == a.len() || a[i] <= a[j]) {
            *x = a[i];
            i += 1;
        } else {
            *x = a[j];
            j += 1;
        }
    }
    for (i, &value) in tmp.iter().enumerate() {
        log::<R>(WRITE, base+i, value as usize, line!());
        a[i] = value;
    }
}

fn quick<const R: bool>(mut a: &mut [u32], mut base: usize) {
    while a.len() > 1 {
        log::<R>(PIVOT, base+a.len()/2, 0, line!());
        let pivot = a[a.len()/2];
        let (mut i, mut j) = (0, a.len());
        while i < j {
            loop {
                log::<R>(SCAN, base+i, pivot as usize, line!());
                if a[i] >= pivot { break; }
                i += 1;
            }
            loop {
                log::<R>(SCAN, base+j-1, pivot as usize, line!());
                if a[j-1] <= pivot { break; }
                j -= 1;
            }
            if i >= j { break; }
            log::<R>(SWAP, base+i, base+j-1, line!());
            a.swap(i, j-1);
            i += 1;
            j -= 1;
        }
        // 小さい側だけ再帰し、スタックの深さを抑える。
        let (prefix, right) = a.split_at_mut(i);
        let left = &mut prefix[..j];
        if left.len() < right.len() {
            quick::<R>(left, base);
            base += i;
            a = right;
        } else {
            quick::<R>(right, base+i);
            a = left;
        }
    }
}
