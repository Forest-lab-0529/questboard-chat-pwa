/* Firebase連携（C案）: 家族データを Firestore コレクション分割で同期する。
   画面側は従来どおり localStorage のDBを読み書きし、この層が
   ドキュメント単位の差分に分解して送受信する（js/qb-data.js）。
   - 触った項目だけ更新するので、同時操作の後勝ちは同じ項目だけに狭まる
   - ポイント/EXP/モンスターへのダメージは increment で原子加算
   - クエスト完了・共通先着・お手伝い承認・ご褒美交換はトランザクションで
     「既に適用済みでないか」を確認してから書く（二重加算防止）
   - 永続キャッシュ有効。オフラインの書き込みはSDKが保持し復帰時に送る。
     トランザクションはオフラインで使えないため、その場合は
     increment付きバッチ（オフラインキュー）へフォールバックする
   - チャットは1メッセージ1ドキュメント。2人がオフラインで送っても両方残る
   旧ドキュメント questboard_family/main には一切触らない（移行は migrate.html）。 */
(function(){
 const D=window.QB_DATA;
 let fb=null,syncReady=null,ready=false,unmigrated=false;
 let baseDocs={};        // 最後に同期したドキュメント群（差分の基準）
 let remoteDocs={};      // リスナーで受けた最新のリモート状態
 let uploading=false,writeTimer=null,assembleTimer=null;
 const unsubs=[];const childSubs=new Map();const roomSubs=new Map();

 const reloadOnce=()=>{const now=Date.now();const last=parseInt(sessionStorage.getItem('qb_last_reload')||'0');
   if(now-last<10000)return;sessionStorage.setItem('qb_last_reload',String(now));location.reload()};
 const localDb=()=>{try{return JSON.parse(localStorage.getItem('qb_db_v1'))}catch(e){return null}};
 const setLocalDb=db=>localStorage.setItem('qb_db_v1',JSON.stringify(db));

 // 保存は同期準備前から捕捉する。アップロードは0.2秒遅延でまとめる（従来どおり）
 const origSave=window.QB?window.QB.save:null;
 window.QB_markDirty=function(){localStorage.setItem('qb_dirty','1');scheduleUpload()};
 if(origSave)window.QB.save=function(db){origSave(db);window.QB_markDirty()};
 function scheduleUpload(){clearTimeout(writeTimer);writeTimer=setTimeout(uploadNow,200)}
 window.QB_flushUpload=async function(){
   clearTimeout(writeTimer);
   if(syncReady)try{await syncReady}catch(e){}
   for(let i=0;i<50&&localStorage.getItem('qb_dirty');i++){
     if(uploading){await new Promise(r=>setTimeout(r,100));continue}
     if(!await uploadNow())break;
   }
   return !localStorage.getItem('qb_dirty');
 };
 window.addEventListener('pagehide',()=>{if(localStorage.getItem('qb_dirty'))uploadNow()});

 async function init(){
  if(window.QB_DEMO_MODE||!window.QB_FIREBASE_CONFIG||window.QB_FIREBASE_CONFIG.apiKey==='YOUR_API_KEY')return null;
  if(fb)return fb;
  const appMod=await import('https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js');
  const authMod=await import('https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js');
  const fsMod=await import('https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js');
  const app=appMod.initializeApp(window.QB_FIREBASE_CONFIG);
  // 永続キャッシュ有効化（オフライン操作→復帰時に送信、初期表示も速い）
  const db=fsMod.initializeFirestore(app,{
    localCache:fsMod.persistentLocalCache({tabManager:fsMod.persistentMultipleTabManager()})});
  fb={auth:authMod.getAuth(app),db,authMod,fsMod};
  return fb;
 }
 window.QB_firebaseLogout=async function(){try{const f=await init();if(f)await f.authMod.signOut(f.auth)}catch(e){}};
 window.QB_firebaseLogin=async function(email,password){
  const f=await init();if(!f)return{mode:'demo'};
  try{await f.authMod.signInWithEmailAndPassword(f.auth,email,password)}
  catch(e){
   if(e.code==='auth/user-not-found'||e.code==='auth/invalid-credential'){
     try{await f.authMod.createUserWithEmailAndPassword(f.auth,email,password)}
     catch(e2){if(e2.code==='auth/email-already-in-use')throw new Error('パスワードが違います');throw e2}
   }else throw e;
  }
  await startSync(f);
  return{mode:'firebase'};
 };
 window.QB_googleLogin=async function(){
  const f=await init();if(!f)throw new Error('Firebase未接続です');
  const provider=new f.authMod.GoogleAuthProvider();
  const cred=await f.authMod.signInWithPopup(f.auth,provider);
  await startSync(f);
  return cred.user.email;
 };

 const refOf=path=>fb.fsMod.doc(fb.db,...path.split('/'));
 const colOf=path=>fb.fsMod.collection(fb.db,...path.split('/'));

 async function fetchAll(){
   const fs=fb.fsMod,docs={};
   const famSnap=await fs.getDoc(refOf(D.FAM));
   if(!famSnap.exists())return null; // 未移行
   docs[D.FAM]=famSnap.data();
   const grab=async colPath=>{
     const snap=await fs.getDocs(colOf(colPath));
     snap.forEach(s=>{docs[colPath+'/'+s.id]=s.data()});
     return snap.docs.map(s=>s.id);
   };
   await grab(D.FAM+'/invites');await grab(D.FAM+'/users');
   await grab(D.FAM+'/monsters');await grab(D.FAM+'/commonClaims');
   const childIds=await grab(D.FAM+'/children');
   for(const cid of childIds)
     for(const sub of['quests','dailyLogs','rewards','rewardOrders','helpRequests','pointLedgers','quizClaims','monsterProgress'])
       await grab(D.FAM+'/children/'+cid+'/'+sub);
   const roomIds=await grab(D.FAM+'/rooms');
   for(const rid of roomIds){
     const q=fs.query(colOf(D.FAM+'/rooms/'+rid+'/messages'),
       fs.orderBy('createdAt','desc'),fs.limit(100));
     const snap=await fs.getDocs(q);
     snap.forEach(s=>{docs[D.FAM+'/rooms/'+rid+'/messages/'+s.id]=s.data()});
   }
   return docs;
 }

 async function startSync(f){
   if(ready||unmigrated)return;
   const docs=await fetchAll();
   if(!docs){
     // 新コレクションがまだ無い＝未移行。旧データには触らず、ローカル動作のみ。
     // 移行は migrate.html から行う（本番ページに移行処理を組み込まない）
     unmigrated=true;window.QB_SYNC_STATE='unmigrated';
     console.warn('[QuestBoard] 新データが未移行のため同期しません。migrate.html で移行してください');
     return;
   }
   const preLocal=localDb();
   const hadDirty=!!localStorage.getItem('qb_dirty')&&preLocal&&!localStorage.getItem('qb_db_corrupt');
   baseDocs=D.clone(docs);remoteDocs=D.clone(docs);
   if(hadDirty){
     // 同期前にこの端末で操作した分は、リモートへ差分として送る（全体上書きしない）
     const merged=D.mergeDocs(baseDocs,D.dbToDocs(preLocal),remoteDocs);
     setLocalDb(D.docsToDb(merged));
   }
   const changed=!hadDirty&&(!preLocal||!D.same(preLocal,D.docsToDb(docs)));
   if(!hadDirty){
     setLocalDb(D.docsToDb(docs));
     localStorage.removeItem('qb_dirty');
   }
   ready=true;window.QB_SYNC_STATE='ready';
   attachListeners();
   if(hadDirty)scheduleUpload();
   else if(changed&&!location.pathname.endsWith('index.html'))reloadOnce();
 }

 function attachListeners(){
   const fs=fb.fsMod;
   const watch=(colPath,cb)=>{
     const unsub=fs.onSnapshot(colOf(colPath),snap=>{
       snap.docChanges().forEach(ch=>{
         const path=colPath+'/'+ch.doc.id;
         if(ch.type==='removed')delete remoteDocs[path];
         else remoteDocs[path]=ch.doc.data();
       });
       if(cb)cb(snap.docs.map(s=>s.id));
       scheduleAssemble();
     },e=>console.warn('[QuestBoard] listener error',colPath,e&&e.code));
     unsubs.push(unsub);return unsub;
   };
   unsubs.push(fs.onSnapshot(refOf(D.FAM),snap=>{
     if(snap.exists())remoteDocs[D.FAM]=snap.data();
     scheduleAssemble();
   }));
   watch(D.FAM+'/invites');watch(D.FAM+'/users');watch(D.FAM+'/monsters');
   watch(D.FAM+'/commonClaims');
   watch(D.FAM+'/children',childIds=>{
     for(const cid of childIds){
       if(childSubs.has(cid))continue;
       const subs=[];
       for(const sub of['quests','dailyLogs','rewards','rewardOrders','helpRequests','pointLedgers','quizClaims','monsterProgress'])
         subs.push(watch(D.FAM+'/children/'+cid+'/'+sub));
       childSubs.set(cid,subs);
     }
   });
   watch(D.FAM+'/rooms',roomIds=>{
     for(const rid of roomIds){
       if(roomSubs.has(rid))continue;
       const q=fs.query(colOf(D.FAM+'/rooms/'+rid+'/messages'),
         fs.orderBy('createdAt','desc'),fs.limit(100));
       const unsub=fs.onSnapshot(q,snap=>{
         snap.docChanges().forEach(ch=>{
           const path=D.FAM+'/rooms/'+rid+'/messages/'+ch.doc.id;
           if(ch.type==='removed')delete remoteDocs[path];
           else remoteDocs[path]=ch.doc.data();
         });
         scheduleAssemble();
       },e=>console.warn('[QuestBoard] listener error messages',e&&e.code));
       roomSubs.set(rid,unsub);unsubs.push(unsub);
     }
   });
 }

 function scheduleAssemble(){
   clearTimeout(assembleTimer);
   assembleTimer=setTimeout(assembleRemote,150);
 }
 async function assembleRemote(){
   if(!ready)return;
   const cur=localDb();if(!cur)return;
   const plan=D.planUpload(baseDocs,cur);
   const hasLocalChanges=plan.writes.length>0||plan.guards.length>0;
   // ローカル未送信分はドキュメント単位で残し、それ以外はリモートを採用
   const merged=hasLocalChanges?D.mergeDocs(baseDocs,plan.localDocs,remoteDocs):D.clone(remoteDocs);
   const newDb=D.docsToDb(merged);
   const changed=!D.same(cur,newDb);
   baseDocs=D.clone(remoteDocs);
   if(changed){
     try{if(window.QB_notifyCheck)
       await Promise.race([QB_notifyCheck(cur,newDb),new Promise(r=>setTimeout(r,2000))])}catch(e){}
     setLocalDb(newDb);
     if(hasLocalChanges){localStorage.setItem('qb_dirty','1');scheduleUpload()}
     reloadOnce();
   }else if(hasLocalChanges){
     scheduleUpload();
   }
   checkCommonClaims(newDb);
 }

 /* 共通クエスト先着の競合検知（主にオフライン同時クリア時）。
    自分がクリア済みなのに取り合い記録の勝者が別の子なら、自分のクリアを取り消す。 */
 let reverting=false;
 function checkCommonClaims(db){
   if(reverting||!window.QB)return;
   for(const[cid,ch]of Object.entries(db.family.children||{})){
     for(const[date,log]of Object.entries(ch.dailyLogs||{})){
       for(const qid of log.completedQuestIds||[]){
         const q=(ch.quests||[]).find(x=>x.id===qid);
         if(!q||!q.commonId||q.commonMode!=='first')continue;
         const claim=remoteDocs[D.FAM+'/commonClaims/'+date+'_'+q.commonId];
         if(claim&&claim.childId&&claim.childId!==cid){
           const mark='qb_claim_reverted_'+date+'_'+q.commonId+'_'+cid;
           if(localStorage.getItem(mark))continue;
           localStorage.setItem(mark,'1');
           reverting=true;
           try{
             QB.toggleQuest(cid,date,qid,{role:'admin'}); // ポイント・HPも差し戻す
             if(window.QB_toast)QB_toast('共通クエストは他の子が先にクリアしたため取り消しました');
           }catch(e){}finally{reverting=false}
           return;
         }
       }
     }
   }
 }

 function writeData(w){
   const fs=fb.fsMod,data={...(w.set||{})};
   for(const[k,v]of Object.entries(w.inc||{}))data[k]=fs.increment(v);
   return data;
 }

 async function uploadNow(){
   if(uploading)return false;
   if(!ready)return false; // 同期準備前・未移行時は印だけ残す
   const cur=localDb();
   if(!cur||localStorage.getItem('qb_db_corrupt'))return false;
   const plan=D.planUpload(baseDocs,cur);
   if(!plan.writes.length&&!plan.guards.length){
     localStorage.removeItem('qb_dirty');return true;
   }
   uploading=true;
   try{
     if(plan.guards.length){
       try{await uploadWithTransaction(plan)}
       catch(e){
         if(e&&e.code==='qb/claim-lost'){
           uploading=false;
           baseDocs=D.clone(remoteDocs);
           setLocalDb(D.docsToDb(remoteDocs));
           localStorage.removeItem('qb_dirty');
           if(window.QB_toast)QB_toast('共通クエストは他の子が先にクリア済みです');
           reloadOnce();
           return true;
         }
         // オフライン等でトランザクションが使えない場合はバッチへ
         console.warn('[QuestBoard] transaction fallback',e&&e.code);
         await uploadWithBatch(plan);
       }
     }else{
       await uploadWithBatch(plan);
     }
     const after=localDb();
     baseDocs=plan.localDocs;
     for(const p of Object.keys(plan.localDocs))remoteDocs[p]=plan.localDocs[p];
     if(after&&D.same(D.dbToDocs(after),plan.localDocs)){
       localStorage.removeItem('qb_dirty');
     }else{
       scheduleUpload();
     }
     uploading=false;
     return !localStorage.getItem('qb_dirty');
   }catch(e){
     uploading=false;
     console.warn('[QuestBoard] upload failed',e&&e.code);
     clearTimeout(writeTimer);writeTimer=setTimeout(uploadNow,3000); // 失敗時は再送予約
     return false;
   }
 }

 async function uploadWithBatch(plan){
   const fs=fb.fsMod;
   const all=[...plan.writes,...claimWritesFor(plan)];
   for(let i=0;i<all.length;i+=400){
     const batch=fs.writeBatch(fb.db);
     for(const w of all.slice(i,i+400)){
       const ref=refOf(w.path);
       if(w.type==='delete')batch.delete(ref);
       else if(w.type==='update')batch.set(ref,writeData(w),{merge:true});
       else batch.set(ref,w.data);
     }
     await batch.commit();
   }
 }

 function claimWritesFor(plan){
   const out=[];
   // 先着記録の削除は、記録の勝者が自分の時だけ（他人の記録を消さない）
   const claimDeleteAllowed=g=>{
     const claim=remoteDocs[D.FAM+'/commonClaims/'+g.date+'_'+g.commonId];
     return !claim||claim.childId===g.childId;
   };
   for(const g of plan.guards){
     if(!g.commonId)continue;
     const path=D.FAM+'/commonClaims/'+g.date+'_'+g.commonId;
     if(g.kind==='questDone')
       out.push({path,type:'set',data:{childId:g.childId,questId:g.questId,
         date:g.date,commonId:g.commonId,claimedAt:Date.now()}});
     else if(g.kind==='questUndone'&&claimDeleteAllowed(g))
       out.push({path,type:'delete'});
   }
   return out;
 }

 /* ガード付きアップロード:
    クエスト完了/取消・お手伝い承認/却下/取消・ご褒美購入/交換/差し戻し・共通先着を
    トランザクションで確認し、既に適用済みなら二重加算しない。 */
 async function uploadWithTransaction(plan){
   const fs=fb.fsMod;
   await fs.runTransaction(fb.db,async tx=>{
     const reads=new Map();
     const read=async path=>{
       if(!reads.has(path)){
         const snap=await tx.get(refOf(path));
         reads.set(path,snap.exists()?snap.data():null);
       }
       return reads.get(path);
     };
     for(const g of plan.guards){
       if(g.kind==='questDone'||g.kind==='questUndone'){
         await read(D.FAM+'/children/'+g.childId+'/dailyLogs/'+g.date);
         if(g.commonId)await read(D.FAM+'/commonClaims/'+g.date+'_'+g.commonId);
       }else{
         await read(g.path);
       }
     }
     const adjust={}; // childId -> {currentPoints,totalExp} 適用済み分の打ち消し
     const adj=(cid,dp,de)=>{
       adjust[cid]=adjust[cid]||{currentPoints:0,totalExp:0};
       adjust[cid].currentPoints+=dp;adjust[cid].totalExp+=de;
     };
     const skipPaths=new Set();
     const cancelChildInc=cid=>{
       const w=plan.writes.find(x=>x.type==='update'&&x.childId===cid&&
         x.path===D.FAM+'/children/'+cid);
       if(w&&w.inc)adj(cid,-(w.inc.currentPoints||0),-(w.inc.totalExp||0));
     };
     for(const g of plan.guards){
       if(g.kind==='questDone'){
         const log=reads.get(D.FAM+'/children/'+g.childId+'/dailyLogs/'+g.date);
         if(log&&(log.completedQuestIds||[]).includes(g.questId)){
           adj(g.childId,-g.points,-g.exp); // 既にクリア済み＝加算済み
         }else if(g.commonId){
           const claim=reads.get(D.FAM+'/commonClaims/'+g.date+'_'+g.commonId);
           if(claim&&claim.childId&&claim.childId!==g.childId){
             const err=new Error('common quest already claimed');
             err.code='qb/claim-lost';throw err;
           }
         }
       }else if(g.kind==='questUndone'){
         const log=reads.get(D.FAM+'/children/'+g.childId+'/dailyLogs/'+g.date);
         if(!log||!(log.completedQuestIds||[]).includes(g.questId)){
           adj(g.childId,g.points,g.exp); // 既に取消済み＝差し戻し済み
         }
       }else if(g.kind==='helpStatus'||g.kind==='orderStatus'||g.kind==='quizStatus'){
         const doc=reads.get(g.path);
         const curStatus=g.kind==='helpStatus'?(doc&&doc.approvalStatus):(doc&&doc.status);
         if(doc&&curStatus!==g.from){
           skipPaths.add(g.path); // 他端末で処理済み。リモートを正とする
           cancelChildInc(g.childId);
         }
       }else if(g.kind==='helpDelete'){
         const doc=reads.get(g.path);
         if(doc&&doc.approvalStatus!==g.from)
           skipPaths.add(g.path); // 承認・却下済みなら取り下げない
       }else if(g.kind==='orderNew'){
         const doc=reads.get(g.path);
         if(doc){ // 既に購入記録あり＝減算済み
           const order=plan.localDocs[g.path]||{};
           adj(g.childId,order.costPoints||0,0);
           skipPaths.add(g.path);
         }
       }
     }
     for(const w of plan.writes){
       if(skipPaths.has(w.path))continue;
       const ref=refOf(w.path);
       if(w.type==='delete'){tx.delete(ref);continue}
       if(w.type==='update'){
         const data=writeData(w);
         const a=w.childId&&adjust[w.childId];
         if(a&&w.path===D.FAM+'/children/'+w.childId){
           const baseInc=w.inc||{};
           const dp=(baseInc.currentPoints||0)+a.currentPoints;
           const de=(baseInc.totalExp||0)+a.totalExp;
           if(dp)data.currentPoints=fs.increment(dp);else delete data.currentPoints;
           if(de)data.totalExp=fs.increment(de);else delete data.totalExp;
           if(a.totalExp){
             for(const k of Object.keys(data)){
               if(k.startsWith('jobExp.')){
                 const cur=(baseInc[k]||0)+a.totalExp;
                 if(cur)data[k]=fs.increment(cur);else delete data[k];
               }
             }
           }
         }
         if(Object.keys(data).length)tx.set(ref,data,{merge:true});
         continue;
       }
       tx.set(ref,w.data);
     }
     for(const w of claimWritesFor(plan)){
       const ref=refOf(w.path);
       if(w.type==='delete'){
         const claim=reads.get(w.path);
         const g=plan.guards.find(x=>x.kind==='questUndone'&&x.commonId&&
           D.FAM+'/commonClaims/'+x.date+'_'+x.commonId===w.path);
         if(claim&&g&&claim.childId===g.childId)tx.delete(ref);
       }else{
         tx.set(ref,w.data);
       }
     }
   });
 }

 // ログイン済みセッションがあればページ表示時に同期を開始
 if(window.QB&&window.QB.me()){
   syncReady=init().then(async f=>{
     if(!f)return;
     if(f.auth.currentUser)await startSync(f);
     else await new Promise(res=>{
       const unsub=f.authMod.onAuthStateChanged(f.auth,async u=>{
         if(u){unsub();await startSync(f)}
         res();
       });
     });
   }).catch(e=>console.warn('[QuestBoard] sync init failed',e&&e.code));
 }
})();
