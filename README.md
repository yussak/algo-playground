# algo-playground

アルゴリズムの動きと処理時間を自分で試すためのリポジトリです。

## [Sorting](sorting/)

同じ配列を JavaScript と Rust / WebAssembly で並べ替えて、実行時間を比較できます。バブルソート、マージソート、クイックソートに対応しています。

Node.js 24 で以下を実行し、表示された URL をブラウザで開きます。ビルド済みの Wasm を同梱しているので、試すだけなら Rust のインストールは不要です。

```sh
cd sorting
npm ci
npm test
npm run dev
```

最初はバブルソートで要素数を 10,000 に設定し、昇順と降順で処理時間がどう変わるか比べてみてください。
