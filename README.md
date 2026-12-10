# ポケモンチャンピオンズ 対戦シミュレーター

指定したポケモン同士を自動で何千戦も対戦させ（モンテカルロ・シミュレーション）、勝率・平均ターン数・ポケモン別の成績を集計するWebアプリです。シングル／ダブル対応。計算はすべて閲覧している端末のブラウザ内（Web Worker）で行います。

- 対戦エンジン: [Pokémon Showdown](https://github.com/smogon/pokemon-showdown) のチャンピオンズ用実装をブラウザ用にバンドルしたもの（`engine.js`）。ライセンスは `LICENSE-pokemon-showdown.txt`（MIT）。
- 日本語名: [PokeAPI](https://pokeapi.co/) のデータを利用。
- アイコン: [Pokémon Showdown](https://play.pokemonshowdown.com/) のアイコン画像（`sprites/`）。
- 採用率: [Smogon の使用率統計](https://www.smogon.com/stats/)（チャンピオンズ BSS / VGC）。
- スクショ読み取り: [Tesseract.js](https://github.com/naptha/tesseract.js)（Apache-2.0、`ocr/`）と日本語の学習データ（tessdata）。画像は端末のブラウザ内だけで処理し、どこにも送信しません。
- レギュレーション: M-D

非公式のファンツールです。任天堂・株式会社ポケモン・株式会社ゲームフリークとは関係ありません。
