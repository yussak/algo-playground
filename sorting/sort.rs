// ブラウザからこの領域に Uint32Array で入力を書き込む。
const CAPACITY: usize = 1 << 20;
static mut DATA: [u32; CAPACITY] = [0; CAPACITY];

#[no_mangle]
pub extern "C" fn buffer() -> *mut u32 {
    std::ptr::addr_of_mut!(DATA).cast()
}

#[no_mangle]
pub extern "C" fn sort(n: usize, algorithm: u32) {
    sort_at(n, algorithm, 0);
}

// 短い処理をまとめて測るため、あらかじめ複製した入力を順に使う。
#[no_mangle]
pub extern "C" fn sort_at(n: usize, algorithm: u32, offset: usize) {
    assert!(n <= 10000 && offset <= CAPACITY - n);
    // 単一スレッドの Wasm インスタンス内でのみ使用する。
    let a = unsafe { std::slice::from_raw_parts_mut(buffer().add(offset), n) };
    dispatch::<0>(a, algorithm);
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
        dispatch::<1>(std::slice::from_raw_parts_mut(buffer(), n), algorithm);
        COUNT
    }
}

static mut COMPARISONS: u32 = 0;
static mut CHANGES: u32 = 0;

// 操作回数は時間計測とは別に集計する。
#[no_mangle]
pub extern "C" fn count(n: usize, algorithm: u32) -> u32 {
    assert!(n <= 10000);
    unsafe {
        COMPARISONS = 0;
        CHANGES = 0;
        dispatch::<2>(std::slice::from_raw_parts_mut(buffer(), n), algorithm);
        COMPARISONS
    }
}

#[no_mangle]
pub extern "C" fn changes() -> u32 {
    unsafe { CHANGES }
}

const COMPARE: u32 = 0;
const SWAP: u32 = 1;
const WRITE: u32 = 2;
const PIVOT: u32 = 3;
const FIXED: u32 = 4;
const SCAN: u32 = 5;

// 計測版ではコンパイル時に記録を取り除く。行番号は次の操作を指す。
#[inline(always)]
fn log<const RECORD: u8>(kind: u32, i: usize, value: usize, line: u32) {
    if RECORD == 2 {
        unsafe {
            match kind {
                COMPARE | SCAN => COMPARISONS += 1,
                SWAP | WRITE => CHANGES += 1,
                _ => (),
            }
        }
    } else if RECORD == 1 {
        unsafe {
            EVENTS[COUNT] = [kind, i as u32, value as u32, line + 1];
            COUNT += 1;
        }
    }
}

static mut CUTOFF: usize = 16;

#[no_mangle]
pub extern "C" fn set_cutoff(n: usize) {
    assert!((1..=128).contains(&n));
    unsafe { CUTOFF = n; }
}

fn dispatch<const R: u8>(a: &mut [u32], algorithm: u32) {
    match algorithm {
        0 => bubble::<R>(a),
        1 => merge::<R>(a, &mut [0; 10000][..a.len()], 0),
        2 => quick::<R>(a, 0, 1),
        3 => insertion::<R>(a, 0),
        4 => quick::<R>(a, 0, unsafe { CUTOFF }),
        _ => unreachable!(),
    }
}

fn bubble<const R: u8>(a: &mut [u32]) {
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

fn merge<const R: u8>(a: &mut [u32], tmp: &mut [u32], base: usize) {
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

fn insertion<const R: u8>(a: &mut [u32], base: usize) {
    for i in 1..a.len() {
        let mut j = i;
        while j > 0 {
            log::<R>(COMPARE, base+j-1, base+j, line!());
            if a[j-1] <= a[j] { break; }
            log::<R>(SWAP, base+j-1, base+j, line!());
            a.swap(j-1, j);
            j -= 1;
        }
    }
}

fn quick<const R: u8>(mut a: &mut [u32], mut base: usize, cutoff: usize) {
    while a.len() > 1 {
        if a.len() <= cutoff {
            insertion::<R>(a, base);
            return;
        }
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
            quick::<R>(left, base, cutoff);
            base += i;
            a = right;
        } else {
            quick::<R>(right, base+i, cutoff);
            a = left;
        }
    }
}
