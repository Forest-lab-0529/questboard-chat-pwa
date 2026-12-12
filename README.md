# QuestBoard 家族向けクエスト＆グループチャットPWA

設計書（完全版・モンスター討伐搭載）から生成したソースコード一式です。

## すぐ試す（デモモード）
`index.html` をブラウザで開くだけで全画面が動きます（データは端末の localStorage）。
- 親: `papa@demo.local` / `mama@demo.local`（パスワード任意）
- 子: `g4@demo.local`（小学4年生） / `yo@demo.local`（年少さん）

## 本番（Firebase）セットアップ
1. Firebaseプロジェクトを作成（または既存プロジェクトを使用）し、Authentication（メール/パスワード）と Firestore を有効化
2. `js/firebase-config.js` に Web アプリの firebaseConfig を貼り、`QB_DEMO_MODE=false` に変更
   ※ データ層は `js/store.js` が担います。本番では store.js の各操作を Firestore 呼び出しへ差し替えるアダプタ実装が接続点です（コレクション構成は設計書6章・rules と一致）
3. `functions/firestore.rules` を Firestore ルールへ、`functions/firestore.indexes.json` をデプロイ
4. `cd functions && npm i && firebase deploy --only functions`（招待ブロック＋FCM通知）
5. 初期投入: `allowed_emails/{親メール}` に `{role:'admin', familyId:'...'}` を作成し、モンスター初期3種と battleSettings/config を作成
6. GitHub Pages 等の HTTPS ホスティングへフォルダごと配置（PWA/FCM は HTTPS 必須）

## 実装済みの業務ルール
- 半月サイクル（1〜14日=P1 / 15日〜月末=P2）、全兄妹共通モンスターの決定論的選出、子ども別HP
- クエスト達成EXP＝モンスターへのダメージ、HP数値非表示、討伐で特別pt＋次回更新日までEXP%アップ（切り上げ）
- 取消時のダメージ回復・討伐解除・特別pt差し戻しロールバック
- ランダムボーナス: 全体20%、内訳 +10%×50% / +20%×25% / +30%×12.5% / +40%×7.5% / +50%×5%、再達成は初回同額
- 子どもの操作は当日・前日のみ（親は無制限）、レベル=100EXPごと、称号表示、レベルアップモーダル＋効果音
- タイムライン 6:00〜23:00、重なり最大3件まで横等分、4件目以降と時刻未定は「時間未定エリア」
- ご褒美購入→未交換、親の交換済み／差し戻し（pt返還）、お手伝い承認者名の記録・表示
- チャット直近20件、既読3秒デバウンス＋離脱時フラッシュ、XSS対策（textContent描画）
- 下部ナビ中央のクエストボタン突出（60px円形・-16px）、子どもには親管理タブ非表示
