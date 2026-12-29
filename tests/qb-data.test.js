/* C案 qb-data.js の単体テスト（Nodeで実行: node tests/qb-data.test.js） */
'use strict';
const assert=require('assert');
const D=require('../js/qb-data.js');

function sampleDb(){
  return {
    allowed:{
      'papa@example.com':{role:'admin',familyId:'family-demo',createdAt:1},
      'kid1@example.com':{role:'member',familyId:'family-demo',createdAt:2,childUid:'c1'},
      'kid2@example.com':{role:'member',familyId:'family-demo',createdAt:3,childUid:'c2'}},
    allowedDeleted:{'old@example.com':99},
    users:{
      u1:{uid:'u1',email:'papa@example.com',displayName:'パパ',avatarColor:'#111',photoURL:'',role:'admin'},
      c1:{uid:'c1',email:'kid1@example.com',displayName:'あに',avatarColor:'#222',photoURL:'',role:'member'}},
    family:{familyName:'マイファミリー',pointPerYen:10,pointRateV2:true,
      battleSettings:{defeatBonusPoints:100,postDefeatExpBoostPercent:20,updatedAt:1},
      monsterSet:'kirby20v7',dataResetAt:0,
      monsters:[{id:'k1',name:'ワドルディ',icon:'assets/monsters/m01.png',maxHp:3000,sortOrder:1,isActive:true}],
      children:{
        c1:{uid:'c1',displayName:'あに',avatarColor:'#222',photoURL:'',updatedAt:5,
          currentPoints:120,totalExp:340,jobExp:{adventurer:340},currentJob:'adventurer',
          quests:[
            {id:'q1',title:'歯みがき',questType:'daily',points:10,isActive:true,weekdays:[],targetDate:''},
            {id:'q2',title:'共通',questType:'daily',points:30,isActive:true,commonId:'cm1',commonMode:'first',weekdays:[],targetDate:''},
            {id:'q3',title:'削除済み',questType:'daily',points:5,isActive:true,isDeleted:true,deletedAt:7,weekdays:[],targetDate:''}],
          dailyLogs:{'2026-12-27':{targetDate:'2026-12-27',completedQuestIds:['q3'],
            awardedPointsMap:{q3:5},awardedExpMap:{q3:5},bonusRateMap:{},comboCount:1,updatedAt:9}},
          rewards:[{id:'r1',title:'アイス券',costYen:5,costPoints:50,icon:'🍨',isActive:true,createdAt:1}],
          rewardOrders:[],helpRequests:[],pointLedgers:[
            {id:'l1',ledgerType:'quest',description:'歯みがき',deltaPoints:10,deltaExp:10,createdAt:10}],
          monsterProgress:{'2026-12-b':{periodKey:'2026-12-b',monsterId:'k1',monsterName:'ワドルディ',
            monsterIcon:'',maxHp:3000,damageDealt:340,isDefeated:false,defeatedAt:null,bonusAwarded:false}}},
        c2:{uid:'c2',displayName:'いもうと',avatarColor:'#333',photoURL:'',updatedAt:5,
          currentPoints:80,totalExp:200,jobExp:{adventurer:200},currentJob:'adventurer',
          quests:[{id:'q4',title:'共通',questType:'daily',points:30,isActive:true,commonId:'cm1',commonMode:'first',weekdays:[],targetDate:''}],
          dailyLogs:{},rewards:[],rewardOrders:[],helpRequests:[],pointLedgers:[],monsterProgress:{}}}},
    rooms:[{id:'room-1',name:'家族連絡',memberIds:[],lastMessageText:'やあ',lastMessageAt:100,
      readStatus:{},createdBy:'',
      messages:[{id:'m1',senderId:'u1',senderName:'パパ',content:'やあ',createdAt:100}]}]};
}
const clone=o=>JSON.parse(JSON.stringify(o));
let passed=0;
function test(name,fn){fn();passed++;console.log('ok -',name)}

// 1. 往復変換で主要データが保たれる
test('roundtrip',()=>{
  const db=sampleDb();
  const back=D.docsToDb(D.dbToDocs(db));
  assert.strictEqual(back.family.children.c1.currentPoints,120);
  assert.strictEqual(back.family.children.c1.totalExp,340);
  assert.strictEqual(back.family.children.c2.displayName,'いもうと');
  assert.strictEqual(back.allowed['kid1@example.com'].childUid,'c1');
  assert.strictEqual(back.allowedDeleted['old@example.com'],99);
  assert.strictEqual(back.rooms[0].messages.length,1);
  assert.strictEqual(back.rooms[0].messages[0].content,'やあ');
  // 論理削除クエストが残る
  const q3=back.family.children.c1.quests.find(q=>q.id==='q3');
  assert.strictEqual(q3.isDeleted,true);
  assert.deepStrictEqual(back.family.children.c1.dailyLogs['2026-12-27'].completedQuestIds,['q3']);
});

// 2. 兄妹同時クリア: 書き込み先ドキュメントが重ならない
test('sibling quest clears are disjoint',()=>{
  const base=sampleDb();const baseDocs=D.dbToDocs(base);
  const a=clone(base); // 兄がq1クリア
  a.family.children.c1.currentPoints+=10;a.family.children.c1.totalExp+=10;
  a.family.children.c1.jobExp.adventurer+=10;
  a.family.children.c1.dailyLogs['2026-12-27'].completedQuestIds.push('q1');
  a.family.children.c1.dailyLogs['2026-12-27'].awardedPointsMap.q1=10;
  a.family.children.c1.dailyLogs['2026-12-27'].awardedExpMap.q1=10;
  const b=clone(base); // 妹がq4（共通）クリア
  b.family.children.c2.currentPoints+=30;b.family.children.c2.totalExp+=30;
  b.family.children.c2.jobExp.adventurer+=30;
  b.family.children.c2.dailyLogs['2026-12-27']={targetDate:'2026-12-27',completedQuestIds:['q4'],
    awardedPointsMap:{q4:30},awardedExpMap:{q4:30},bonusRateMap:{},comboCount:1,updatedAt:11};
  const pa=D.planUpload(baseDocs,a),pb=D.planUpload(baseDocs,b);
  const pathsA=new Set(pa.writes.map(w=>w.path));
  for(const w of pb.writes)assert.ok(!pathsA.has(w.path),'overlap: '+w.path);
  // ポイントは increment
  const childWrite=pa.writes.find(w=>w.path.endsWith('/children/c1'));
  assert.strictEqual(childWrite.inc.currentPoints,10);
  assert.strictEqual(childWrite.inc.totalExp,10);
  // ガードが付く
  assert.ok(pa.guards.some(g=>g.kind==='questDone'&&g.questId==='q1'));
  assert.ok(pb.guards.some(g=>g.kind==='questDone'&&g.commonId==='cm1'));
});

// 3. オフラインで2人がチャット → マージで両方残る
test('offline chat merge keeps both',()=>{
  const base=sampleDb();const baseDocs=D.dbToDocs(base);
  const a=clone(base);
  a.rooms[0].messages.push({id:'m2',senderId:'c1',senderName:'あに',content:'ただいま',createdAt:200});
  a.rooms[0].lastMessageText='ただいま';a.rooms[0].lastMessageAt=200;
  const b=clone(base);
  b.rooms[0].messages.push({id:'m3',senderId:'c2',senderName:'いもうと',content:'おかえり',createdAt:201});
  b.rooms[0].lastMessageText='おかえり';b.rooms[0].lastMessageAt=201;
  // aが先に送信済み（remote=a）、bの端末で受信マージ
  const merged=D.mergeDocs(baseDocs,D.dbToDocs(b),D.dbToDocs(a));
  const db=D.docsToDb(merged);
  const contents=db.rooms[0].messages.map(m=>m.content);
  assert.deepStrictEqual(contents,['やあ','ただいま','おかえり']);
});

// 4. お手伝い承認・ご褒美購入のガード
test('help/order guards',()=>{
  const base=sampleDb();
  base.family.children.c1.helpRequests.push({id:'h1',title:'お皿洗い',requestedPoints:30,
    approvalStatus:'pending',createdAt:50});
  const baseDocs=D.dbToDocs(base);
  const a=clone(base);
  a.family.children.c1.helpRequests[0].approvalStatus='approved';
  a.family.children.c1.helpRequests[0].approvedPoints=30;
  a.family.children.c1.currentPoints+=30;a.family.children.c1.totalExp+=30;
  const pa=D.planUpload(baseDocs,a);
  assert.ok(pa.guards.some(g=>g.kind==='helpStatus'&&g.from==='pending'&&g.to==='approved'));

  const b=clone(base);
  b.family.children.c1.currentPoints-=50;
  b.family.children.c1.rewardOrders.unshift({id:'o1',rewardId:'r1',rewardTitle:'アイス券',
    costPoints:50,status:'pending',createdAt:60});
  const pb=D.planUpload(baseDocs,b);
  assert.ok(pb.guards.some(g=>g.kind==='orderNew'&&g.orderId==='o1'));
  const cw=pb.writes.find(w=>w.path.endsWith('/children/c1'));
  assert.strictEqual(cw.inc.currentPoints,-50);
});

// 5. 台帳・メッセージは表示切り捨てで削除されない／初期化では削除される
test('ledger/message truncation does not delete',()=>{
  const base=sampleDb();const baseDocs=D.dbToDocs(base);
  const a=clone(base);
  a.family.children.c1.pointLedgers=[]; // 表示側で切り捨てられた想定
  a.rooms[0].messages=[];
  const pa=D.planUpload(baseDocs,a);
  assert.ok(!pa.writes.some(w=>w.type==='delete'));
  const b=clone(a);b.family.dataResetAt=12345; // データ初期化
  const pb=D.planUpload(baseDocs,b);
  assert.ok(pb.writes.some(w=>w.type==='delete'&&w.path.includes('pointLedgers')));
  assert.ok(pb.writes.some(w=>w.type==='delete'&&w.path.includes('messages')));
});

// 6. 招待削除は墓標になり、子ども削除は配下ドキュメントも消える
test('invite tombstone and child delete',()=>{
  const base=sampleDb();const baseDocs=D.dbToDocs(base);
  const a=clone(base);
  delete a.allowed['kid2@example.com'];
  a.allowedDeleted['kid2@example.com']=500;
  delete a.family.children.c2;
  const pa=D.planUpload(baseDocs,a);
  const inv=pa.writes.find(w=>w.path.endsWith('/invites/kid2@example.com'));
  assert.strictEqual(inv.type,'set');
  assert.strictEqual(inv.data.deleted,true);
  assert.ok(pa.writes.some(w=>w.type==='delete'&&w.path.endsWith('/children/c2')));
  assert.ok(pa.writes.some(w=>w.type==='delete'&&w.path.includes('/children/c2/quests/')));
});

// 7. 無変更なら書き込みゼロ
test('no change no writes',()=>{
  const base=sampleDb();
  const plan=D.planUpload(D.dbToDocs(base),clone(base));
  assert.strictEqual(plan.writes.length,0);
  assert.strictEqual(plan.guards.length,0);
});

// 8. クイズ申請: 往復変換と承認ステータス変更のガード
test('quiz claim roundtrip and status guard',()=>{
  const base=sampleDb();
  base.family.children.c1.quizClaims=[{id:'nonce-12345678',subject:'kokugo',subjectLabel:'国語',
    date:'2026-12-29',score:15,total:15,points:30,status:'pending',createdAt:20}];
  const back=D.docsToDb(D.dbToDocs(base));
  assert.strictEqual(back.family.children.c1.quizClaims.length,1);
  assert.strictEqual(back.family.children.c1.quizClaims[0].status,'pending');
  assert.deepStrictEqual(back.family.children.c2.quizClaims,[]);
  const baseDocs=D.dbToDocs(base);
  const a=clone(base);
  a.family.children.c1.quizClaims[0].status='approved';
  a.family.children.c1.currentPoints+=30;a.family.children.c1.totalExp+=30;
  const plan=D.planUpload(baseDocs,a);
  const g=plan.guards.find(x=>x.kind==='quizStatus');
  assert.ok(g,'quizStatus guard exists');
  assert.strictEqual(g.from,'pending');assert.strictEqual(g.to,'approved');
  assert.strictEqual(g.childId,'c1');assert.strictEqual(g.claimId,'nonce-12345678');
  assert.ok(plan.writes.some(w=>w.path.endsWith('/children/c1/quizClaims/nonce-12345678')));
});

console.log('\n'+passed+' tests passed');
