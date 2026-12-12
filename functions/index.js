const { onDocumentCreated } = require('firebase-functions/v2/firestore');
const { beforeUserCreated, HttpsError } = require('firebase-functions/v2/identity');
const admin = require('firebase-admin');
admin.initializeApp();
const db = admin.firestore();

// FUNC-001 / ERR-001: 招待されていないメールのアカウント作成をサーバー側で拒否
exports.blockUninvited = beforeUserCreated(async (event) => {
  const email = (event.data.email || '').toLowerCase();
  const snap = await db.doc(`allowed_emails/${email}`).get();
  if (!snap.exists) throw new HttpsError('permission-denied', 'ERR-001: 招待されていないメールアドレスです');
  return {};
});

async function notifyUids(uids, title, body) {
  const snaps = await Promise.all(uids.map((uid) => db.collection(`users/${uid}/fcmTokens`).get()));
  const tokens = snaps.flatMap((s) => s.docs.map((d) => d.id));
  if (tokens.length) await admin.messaging().sendEachForMulticast({ tokens, notification: { title, body } });
}

// FUNC-008: チャット新着 → 同ルーム他メンバーへ通知
exports.onChatMessage = onDocumentCreated('rooms/{roomId}/messages/{mid}', async (event) => {
  const msg = event.data.data(); const room = (await db.doc(`rooms/${event.params.roomId}`).get()).data();
  const others = (room.memberIds || []).filter((id) => id !== msg.senderId);
  await notifyUids(others, `${msg.senderName}（${room.name}）`, msg.content.slice(0, 80));
});

// FUNC-005: ご褒美購入 → 同家族の親(admin)へ通知
exports.onRewardOrder = onDocumentCreated('families/{fid}/children/{childUid}/rewardOrders/{oid}', async (event) => {
  const o = event.data.data();
  const users = await db.collection('users').where('familyId', '==', event.params.fid).where('role', '==', 'admin').get();
  await notifyUids(users.docs.map((d) => d.id), 'ご褒美購入のお知らせ', `${o.rewardTitle}（${o.costPoints}pt）が購入されました`);
});
