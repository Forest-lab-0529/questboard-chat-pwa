/* C案 firebase-sync.js のモックFirestore統合テスト（Nodeで実行）
   実Firestoreには一切触らない。2クライアントの同時操作を再現する。 */
'use strict';
const assert=require('assert');
const fs=require('fs');
const path=require('path');
const D=require('../js/qb-data.js');
const clone=o=>JSON.parse(JSON.stringify(o));
const tick=(ms=30)=>new Promise(r=>setTimeout(r,ms));

// ---------- モックFirestore（全クライアント共有） ----------
function createMockFirestore(seedDocs){
  const store=new Map(Object.entries(clone(seedDocs))); // path -> data
  const listeners=[]; // {kind:'doc'|'col',path,cb,query}
  const isInc=v=>v&&typeof v==='object'&&v.__increment!=null;
  function applySet(path,data,merge){
    const cur=store.get(path)||{};
    const next=merge?clone(cur):{};
    for(const[k,v]of Object.entries(data)){
      if(isInc(v)){
        if(k.includes('.')){
          const[a,b]=k.split('.');next[a]=next[a]||{};
          next[a][b]=(next[a][b]||0)+v.__increment;
        }else next[k]=(next[k]||0)+v.__increment;
      }else if(k.includes('.')){
        const[a,b]=k.split('.');next[a]=next[a]||{};next[a][b]=clone(v);
      }else next[k]=clone(v);
    }
    store.set(path,next);
  }
  function colDocs(colPath,query){
    let entries=[...store.entries()]
      .filter(([p])=>p.startsWith(colPath+'/')&&!p.slice(colPath.length+1).includes('/'));
    if(query&&query.orderBy)
      entries.sort((a,b)=>((b[1][query.orderBy]||0)-(a[1][query.orderBy]||0)));
    if(query&&query.limit)entries=entries.slice(0,query.limit);
    return entries;
  }
  function snapshotCol(colPath,query,prev){
    const entries=colDocs(colPath,query);
    const docs=entries.map(([p,data])=>({id:p.split('/').pop(),data:()=>clone(data)}));
    const changes=[];
    const curIds=new Set(docs.map(d=>d.id));
    for(const d of docs)
      if(!prev||!prev.has(d.id)||JSON.stringify(prev.get(d.id))!==JSON.stringify(d.data()))
        changes.push({type:prev&&prev.has(d.id)?'modified':'added',doc:d});
    if(prev)for(const id of prev.keys())
      if(!curIds.has(id))changes.push({type:'removed',doc:{id,data:()=>({})}});
    return{snap:{docs,docChanges:()=>changes,forEach:fn=>docs.forEach(fn)},
      state:new Map(docs.map(d=>[d.id,d.data()]))};
  }
  function notify(){
    for(const L of listeners){
      if(L.kind==='doc'){
        const data=store.get(L.path);
        const sig=JSON.stringify(data||null);
        if(sig!==L.sig){L.sig=sig;
          L.cb({exists:()=>!!data,data:()=>clone(data)})}
      }else{
        const{snap,state}=snapshotCol(L.path,L.query,L.state);
        if(snap.docChanges().length){L.state=state;L.cb(snap)}
      }
    }
  }
  const fsMod={
    initializeFirestore:()=>({}),
    persistentLocalCache:()=>({}),persistentMultipleTabManager:()=>({}),
    getFirestore:()=>({}),
    doc:(db,...segs)=>({path:segs.join('/')}),
    collection:(db,...segs)=>({path:segs.join('/')}),
    query:(col,...ops)=>{const q={path:col.path};
      for(const op of ops)Object.assign(q,op);return q},
    orderBy:field=>({orderBy:field}),limit:n=>({limit:n}),
    increment:n=>({__increment:n}),
    getDoc:async ref=>{const data=store.get(ref.path);
      return{exists:()=>!!data,data:()=>clone(data)}},
    getDocs:async col=>{
      const q=col.orderBy||col.limit?col:null;
      const{snap}=snapshotCol(col.path,q,null);return snap},
    onSnapshot:(target,cb)=>{
      const isDoc=store.has(target.path)||target.path===D.FAM||
        target.path.split('/').length%2===0;
      const L={kind:isDoc&&!target.orderBy?'doc':'col',path:target.path,cb,
        query:target.orderBy||target.limit?target:null,sig:undefined,state:null};
      listeners.push(L);
      // 初回コールバック
      setTimeout(()=>{
        if(L.kind==='doc'){
          const data=store.get(L.path);L.sig=JSON.stringify(data||null);
          cb({exists:()=>!!data,data:()=>clone(data)});
        }else{
          const{snap,state}=snapshotCol(L.path,L.query,null);
          L.state=state;cb(snap);
        }
      },0);
      return()=>{const i=listeners.indexOf(L);if(i>=0)listeners.splice(i,1)};
    },
    writeBatch:()=>{
      const ops=[];
      return{
        set:(ref,data,opts)=>ops.push(['set',ref.path,data,opts&&opts.merge]),
        delete:ref=>ops.push(['delete',ref.path]),
        commit:async()=>{for(const op of ops){
          if(op[0]==='set')applySet(op[1],op[2],op[3]);
          else store.delete(op[1])}notify()}
      };
    },
    runTransaction:async(db,fn)=>{
      // 直列実行の簡易トランザクション（読み取りは現在値、書き込みは即時適用。
      // 失敗時は巻き戻す）
      const backup=new Map([...store.entries()].map(([k,v])=>[k,clone(v)]));
      const tx={
        get:async ref=>{const data=store.get(ref.path);
          return{exists:()=>!!data,data:()=>clone(data)}},
        set:(ref,data,opts)=>applySet(ref.path,data,opts&&opts.merge),
        delete:ref=>store.delete(ref.path),
      };
      try{const r=await fn(tx);notify();return r}
      catch(e){store.clear();for(const[k,v]of backup)store.set(k,v);throw e}
    },
  };
  const authMod={
    getAuth:()=>({currentUser:null}),
    signInWithEmailAndPassword:async(auth,email)=>{auth.currentUser={email};return{user:{email}}},
    createUserWithEmailAndPassword:async(auth,email)=>{auth.currentUser={email};return{user:{email}}},
    signOut:async()=>{},
    onAuthStateChanged:(auth,cb)=>{cb(auth.currentUser);return()=>{}},
    GoogleAuthProvider:class{},
    signInWithPopup:async()=>({user:{email:'x@example.com'}}),
  };
  const appMod={initializeApp:()=>({})};
  return{store,mods:{
    'https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js':appMod,
    'https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js':authMod,
    'https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js':fsMod}};
}

// ---------- クライアント生成（firebase-sync.jsをモック注入で実行） ----------
const syncSrc=fs.readFileSync(path.join(__dirname,'../js/firebase-sync.js'),'utf8');
function createClient(mock,email,meUser){
  const storage=new Map();
  const localStorage={
    getItem:k=>storage.has(k)?storage.get(k):null,
    setItem:(k,v)=>storage.set(k,String(v)),
    removeItem:k=>storage.delete(k)};
  const window={
    QB_DATA:D,QB_FIREBASE_CONFIG:{apiKey:'test'},QB_DEMO_MODE:false,
    addEventListener:()=>{},
    QB:{
      save:db=>localStorage.setItem('qb_db_v1',JSON.stringify(db)),
      load:()=>JSON.parse(localStorage.getItem('qb_db_v1')),
      me:()=>meUser,
      toggleQuest:()=>{throw new Error('not used in this test')}},
    QB_notifyCheck:async()=>{},QB_toast:()=>{}};
  const sessionStorage={getItem:()=>null,setItem:()=>{}};
  const location={pathname:'/quest.html',reload:()=>{window.__reloads=(window.__reloads||0)+1}};
  const code=syncSrc.replace(/import\(([^)]+)\)/g,'Promise.resolve(__mods[$1])');
  const fn=new Function('window','localStorage','sessionStorage','location','__mods','console',code);
  fn(window,localStorage,sessionStorage,location,mock.mods,console);
  return{window,localStorage,email,
    db:()=>JSON.parse(localStorage.getItem('qb_db_v1')),
    save:db=>window.QB.save(db)};
}

function sampleDb(){
  return{
    allowed:{'papa@example.com':{role:'admin',familyId:'family-demo',createdAt:1},
      'kid1@example.com':{role:'member',familyId:'family-demo',createdAt:2,childUid:'c1'}},
    allowedDeleted:{},users:{u1:{uid:'u1',email:'papa@example.com',displayName:'パパ',role:'admin'}},
    family:{familyName:'マイファミリー',pointPerYen:10,pointRateV2:true,
      battleSettings:{defeatBonusPoints:100,postDefeatExpBoostPercent:20,updatedAt:1},
      monsterSet:'kirby20v7',dataResetAt:0,monsters:[],
      children:{c1:{uid:'c1',displayName:'あに',avatarColor:'#222',photoURL:'',updatedAt:5,
        currentPoints:100,totalExp:0,jobExp:{adventurer:0},currentJob:'adventurer',
        quests:[{id:'q1',title:'歯みがき',questType:'daily',points:10,isActive:true}],
        dailyLogs:{},rewards:[],rewardOrders:[],
        helpRequests:[{id:'h1',title:'お皿洗い',requestedPoints:30,approvalStatus:'pending',createdAt:50}],
        pointLedgers:[],monsterProgress:{}}}},
    rooms:[{id:'room-1',name:'家族連絡',memberIds:[],lastMessageText:'',lastMessageAt:0,
      readStatus:{},createdBy:'',messages:[]}]};
}

(async()=>{
  const mock=createMockFirestore(D.dbToDocs(sampleDb()));
  const papa={uid:'u1',email:'papa@example.com',displayName:'パパ',role:'admin'};
  const A=createClient(mock,'papa@example.com',papa);
  const B=createClient(mock,'papa@example.com',papa);
  await A.window.QB_firebaseLogin('papa@example.com','secret');
  await B.window.QB_firebaseLogin('papa@example.com','secret');
  await tick(50);
  assert.strictEqual(A.db().family.children.c1.currentPoints,100,'initial sync A');
  assert.strictEqual(B.db().family.children.c1.currentPoints,100,'initial sync B');
  console.log('ok - initial sync both clients');

  // Aでクエストクリア → Bへ伝わる（ポイント加算は1回だけ）
  let db=A.db();const ch=db.family.children.c1;
  ch.currentPoints+=10;ch.totalExp+=10;ch.jobExp.adventurer+=10;
  ch.dailyLogs['2026-12-27']={targetDate:'2026-12-27',completedQuestIds:['q1'],
    awardedPointsMap:{q1:10},awardedExpMap:{q1:10},bonusRateMap:{},comboCount:1,updatedAt:1};
  A.save(db);
  await A.window.QB_flushUpload();
  await tick(400);
  assert.strictEqual(B.db().family.children.c1.currentPoints,110,'quest points propagate');
  assert.deepStrictEqual(
    B.db().family.children.c1.dailyLogs['2026-12-27'].completedQuestIds,['q1']);
  console.log('ok - quest clear propagates, points +10 once');

  // 両端末で同じお手伝いを承認 → 二重加算しない
  const approve=client=>{
    const d=client.db();const c=d.family.children.c1;
    c.helpRequests[0].approvalStatus='approved';c.helpRequests[0].approvedPoints=30;
    c.currentPoints+=30;c.totalExp+=30;c.jobExp.adventurer+=30;
    client.save(d)};
  approve(A);approve(B); // BはAの結果をまだ受けていない前提で操作
  await A.window.QB_flushUpload();
  await B.window.QB_flushUpload();
  await tick(500);
  const childDoc=mock.store.get(D.FAM+'/children/c1');
  assert.strictEqual(childDoc.currentPoints,140,
    'help approval must not double-count, got '+childDoc.currentPoints);
  console.log('ok - double help approval does not double-count');

  // チャット送信が伝わる
  db=A.db();
  db.rooms[0].messages.push({id:'m1',senderId:'u1',senderName:'パパ',content:'ただいま',createdAt:1000});
  db.rooms[0].lastMessageText='ただいま';db.rooms[0].lastMessageAt=1000;
  A.save(db);
  await A.window.QB_flushUpload();
  await tick(400);
  assert.ok(B.db().rooms[0].messages.some(m=>m.content==='ただいま'),'chat propagates');
  assert.ok(mock.store.has(D.FAM+'/rooms/room-1/messages/m1'),'message is its own doc');
  console.log('ok - chat message propagates as its own document');

  console.log('\nmock sync tests passed');
})().catch(e=>{console.error(e);process.exit(1)});
