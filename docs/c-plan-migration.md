# C案（Firestoreコレクション分割）移行手順

作成: 2026-12-27。実装ブランチ: `c-plan`。現行版バックアップ:
ブランチ `backup-pre-c-plan` / タグ `pre-c-plan-20261227`（qb-v101）。

## 新データ構造

旧: `questboard_family/main` の `db` フィールド1つに家族データ全体。

新: `qb_families/main` 配下に分割（詳細は `js/qb-data.js` 冒頭コメント）。

- 家族ドキュメント: 家族名・ポイント単価・討伐設定・dataResetAt・schemaVersion
- `invites/{email}`: 招待（削除は `deleted:true` の墓標）
- `users/{uid}` / `monsters/{id}`
- `children/{childId}`: 子ども本体。**ポイント残高の正はこのドキュメント**
  - `quests/` `dailyLogs/` `rewards/` `rewardOrders/` `helpRequests/`
    `pointLedgers/`（履歴表示用） `monsterProgress/`
- `rooms/{roomId}/messages/{id}`: 1メッセージ1ドキュメント
- `commonClaims/{日付}_{commonId}`: 共通クエスト先着の取り合い記録

画面側のDB形式は従来どおり。同期層（`js/firebase-sync.js`）が
ドキュメント単位の差分に分解して送受信する。

## 競合の扱い

- 後勝ちは「同じ項目を同時に編集した時」だけ。兄妹同時クリア・
  チャット同時送信では触るドキュメントが別なので消えない
- ポイント/EXP/モンスターへのダメージは `increment` で原子加算
- クエスト完了・共通先着・お手伝い承認・ご褒美交換はトランザクションで
  適用済み確認をしてから書く（二重加算防止）
- 永続キャッシュ有効。オフライン操作は復帰時に送信される。
  トランザクションはオフラインで使えないため、その場合は
  increment付きバッチへフォールバックし、共通先着の競合は
  受信時に検知して負けた側のクリアを取り消す

## 移行当日の段取り

1. 家族全員の端末でQuestBoardを閉じる（サービス一旦停止）
2. `functions/firestore.rules` の新版をFirebaseコンソールで公開する
   （たけしの操作。旧ルールのままでは新コレクションに書けない）
3. プレビューURL（または本番反映後のURL）で `migrate.html` を開き、
   管理者でログイン → 旧データ確認 → チェックを入れて移行実行
   - 旧データは読み取るだけで書き換えない
   - 実行後に件数・残高・EXPの照合結果が表示される
4. 新版を本番へ反映する（mainへのマージ。別途たけしの確認）
5. 家族全員の端末で再読み込みし、ログイン・表示・ポイント残高を確認
6. 旧データ `questboard_family/main` はバックアップとして残す（消さない）

## ロールバック

何かあったら、旧版（タグ `pre-c-plan-20261227`）へ戻す。
旧データは移行で書き換えていないので、そのまま再開できる。
ただし新構造で増えた分（移行後の操作）は旧データに戻らない。

移行が安定したら、Firestoreルールの旧ドキュメント
（`questboard_family`）を読み取りのみへ締めること。

## 検証

- `node tests/qb-data.test.js` — 変換・差分・マージの単体テスト
- `node tests/mock-sync.test.js` — モックFirestoreで2クライアントの
  同時操作（クエスト伝播・お手伝い二重承認防止・チャット伝播）
- 実Firestoreでの検証は未実施。プレビューURLで、テスト用初期化
  （migrate.html下部）または移行後に実機確認すること
