# algo-playground

[Algo Playground をブラウザで開く](https://yussak.github.io/algo-playground/)

アルゴリズムの動きと処理時間を自分で試すためのリポジトリです。

## [Sorting](sorting/)

「アニメーション」で Rust / Wasm のソートを1操作ずつ再生できます。5種類の同時再生にも対応しています。

[速度比較](https://yussak.github.io/algo-playground/?mode=bench) では JavaScript と Rust / WebAssembly を7段階の要素数で一括計測し、実行時間と操作回数を比較できます。バブル、マージ、クイック、挿入、ハイブリッド（クイック＋挿入）に対応しています。「Ruby も計測」を選ぶと、Wasm で動く Ruby 3.4 も同じ入力で比較できます。

## ローカルで起動する

Node.js 24 で以下を実行し、表示された URL をブラウザで開きます。ビルド済みの Wasm を同梱しているので、試すだけなら Rust のインストールは不要です。

```sh
cd sorting
npm ci
npm test
npm run dev
```

「速度比較」で「末尾に最小値を置いて試す」を押し、挿入とバブルの比較回数を見てみましょう。どちらも平均 O(n²) ですが、この入力に対する挿入ソートの比較回数は線形に増えます。

## GitHub Pages を更新する

公開元は `gh-pages` ブランチのルートです。`main` への push だけでは公開版は更新されません。最新の `main` でリポジトリのルートから次の手順を実行します。Rust を変更した場合は、先に [Wasm を再ビルド](sorting/README.md#自分で変更する) してください。

```sh
(cd sorting && npm ci && npm test && npm run build)
```

ビルド成功後、公開用の作業ディレクトリに HTML、Ruby 本体とライセンスをコピーして push します。

```sh
git fetch origin gh-pages
git worktree add --detach ../algo-pages-deploy origin/gh-pages
cp sorting/dist/index.html sorting/dist/ruby.wasm sorting/dist/ruby-*.txt ../algo-pages-deploy/
git -C ../algo-pages-deploy add index.html ruby.wasm ruby-LICENSE.txt ruby-NOTICE.txt
git -C ../algo-pages-deploy commit -m "Update Algo Playground on GitHub Pages"
git -C ../algo-pages-deploy push origin HEAD:gh-pages
git worktree remove ../algo-pages-deploy
```

[Actions](https://github.com/yussak/algo-playground/actions) でデプロイ完了を確認し、公開ページを再読み込みします。
