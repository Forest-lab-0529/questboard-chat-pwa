/* Firebase連携: Auth（メール/パスワード）で門番をし、家族データ全体を
   Firestore の questboard_family/main ドキュメント1件で同期する。
   画面側は従来どおり localStorage のDBを読み書きし、この層が裏で同期する。
   Authプロバイダが未有効化の場合はデモ動作にフォールバックする。 */
(function(){
 const clientId='c-'+Math.random().toString(36).slice(2,10);
 let fb=null,writeTimer=null,lastSynced='',pendingUpload=false,syncF=null,syncRef=null,syncReady=null;
 const reloadOnce=()=>{const now=Date.now();const last=parseInt(sessionStorage.getItem('qb_last_reload')||'0');
   if(now-last<10000)return;sessionStorage.setItem('qb_last_reload',String(now));location.reload()};
 const stable=o=>{if(o===null||typeof o!=='object')return JSON.stringify(o);
   if(Array.isArray(o))return '['+o.map(stable).join(',')+']';
   return '{'+Object.keys(o).sort().map(k=>JSON.stringify(k)+':'+stable(o[k])).join(',')+'}'};
 const sameDb=(a,b)=>{try{return stable(JSON.parse(a))===stable(typeof b==='string'?JSON.parse(b):b)}catch(e){return false}};

 // 保存は同期準備前から捕捉し、未送信印を残す。アップロードは0.2秒遅延でまとめる
 const origSave0=window.QB?window.QB.save:null;
 let uploading=false;
 async function uploadNow(){
   if(uploading)return false; // 送信中は重ねない。完了後に最新分を送り直す
   if(!syncF||!syncRef)return false;
   uploading=true;pendingUpload=true;
   try{
     while(localStorage.getItem('qb_dirty')){
       const cur=localStorage.getItem('qb_db_v1');
       if(!cur||localStorage.getItem('qb_db_corrupt'))break;
       if(sameDb(cur,lastSynced||'{}')){localStorage.removeItem('qb_dirty');break}
       await syncF.fsMod.setDoc(syncRef,{db:JSON.parse(cur),updatedAt:Date.now(),updatedBy:clientId});
       lastSynced=cur;
       // 送信中に次の操作があったら印は消さず、最新データを続けて送る
       if(localStorage.getItem('qb_db_v1')===cur)localStorage.removeItem('qb_dirty');
     }
     uploading=false;pendingUpload=!!localStorage.getItem('qb_dirty');
     return !pendingUpload;
   }catch(e){
     uploading=false;pendingUpload=true;
     clearTimeout(writeTimer);writeTimer=setTimeout(uploadNow,3000); // 失敗時は再送予約
     return false;
   }
 }
 function scheduleUpload(){clearTimeout(writeTimer);writeTimer=setTimeout(uploadNow,200)}
 window.QB_markDirty=function(){localStorage.setItem('qb_dirty','1');pendingUpload=true;scheduleUpload()};
 if(origSave0)window.QB.save=function(db){origSave0(db);window.QB_markDirty()};
 // 画面遷移前に未送信分を送り切る（遷移側がこれを待つ）
 window.QB_flushUpload=async function(){
   clearTimeout(writeTimer);
   if(syncReady)try{await syncReady}catch(e){}
   while(localStorage.getItem('qb_dirty')){
     if(uploading){await new Promise(r=>setTimeout(r,100));continue} // 送信完了を待つ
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
  fb={auth:authMod.getAuth(app),db:fsMod.getFirestore(app),authMod,fsMod};
  return fb;
 }
 const mergeLocalUsers=remoteDb=>{
   try{const local=JSON.parse(localStorage.getItem('qb_db_v1')||'{}');
     // 招待削除の記録（墓標）を両側から統合し、削除済み招待が古い端末から復活しないようにする
     const tomb={...(local.allowedDeleted||{})};
     for(const[em,at]of Object.entries(remoteDb.allowedDeleted||{}))tomb[em]=Math.max(tomb[em]||0,at||0);
     remoteDb.allowedDeleted=tomb;
     remoteDb.allowed=remoteDb.allowed||{};remoteDb.users=remoteDb.users||{};
     for(const[em,at]of Object.entries(tomb))
       if(remoteDb.allowed[em]&&!(remoteDb.allowed[em].createdAt>at))delete remoteDb.allowed[em];
     // ローカルにだけある招待は、明示的に追加されたもの（createdAt付き）だけ補う。
     // 初期シードのデモ招待（@demo.local、createdAtなし）は補わない＝消したら消えたまま
     for(const[em,ev]of Object.entries(local.allowed||{}))
       if(!remoteDb.allowed[em]&&ev&&ev.createdAt&&ev.createdAt>(tomb[em]||0))remoteDb.allowed[em]=ev;
     // ユーザーは招待が生きているメール分だけ補う（削除済み招待のユーザーを復活させない）
     for(const[uid,ev]of Object.entries(local.users||{})){
       if(!ev||!remoteDb.allowed[ev.email])continue;
       const rv=remoteDb.users[uid];
       if(!rv||(ev.updatedAt||0)>(rv.updatedAt||0))remoteDb.users[uid]=ev;
     }
     // 子どもプロフィール（名前・色・画像）も新しい方を優先
     for(const[cid,ev]of Object.entries((local.family||{}).children||{})){
       const rv=((remoteDb.family||{}).children||{})[cid];
       if(rv&&ev&&(ev.updatedAt||0)>(rv.updatedAt||0)){
         rv.displayName=ev.displayName;rv.avatarColor=ev.avatarColor;rv.photoURL=ev.photoURL;rv.updatedAt=ev.updatedAt;
       }
     }
   }catch(e){}
   return remoteDb;
 };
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
 async function startSync(f){
  const ref=f.fsMod.doc(f.db,'questboard_family','main');syncF=f;syncRef=ref;
  if(localStorage.getItem('qb_dirty')&&localStorage.getItem('qb_db_v1')&&!localStorage.getItem('qb_db_corrupt')){
    // 未送信の変更をクラウドの古いデータで上書きしない。先にアップロードする
    if(await uploadNow()){attachSnapshot(f,ref);return}
  }
  let snap=null;try{snap=await f.fsMod.getDoc(ref)}catch(e){snap=null}
  const local=localStorage.getItem('qb_db_v1');
  if(snap&&snap.exists()&&snap.data().db){
    const remoteBefore=JSON.stringify(snap.data().db);
    const remoteDb=mergeLocalUsers(snap.data().db);
    const mergeChanged=!sameDb(remoteBefore,remoteDb);
    const localDb=local?JSON.parse(local):null;
    if(localDb&&((localDb.family.dataResetAt||0)>(remoteDb.family.dataResetAt||0))){
      await f.fsMod.setDoc(ref,{db:localDb,updatedAt:Date.now(),updatedBy:clientId});
      lastSynced=local;
    }else{
    const remote=JSON.stringify(remoteDb);
    if(!sameDb(local,remoteDb)){localStorage.setItem('qb_db_v1',remote);lastSynced=remote;
      if(mergeChanged)f.fsMod.setDoc(ref,{db:remoteDb,updatedAt:Date.now(),updatedBy:clientId}).catch(()=>{});
      if(!location.pathname.endsWith('index.html'))reloadOnce();}
    }
  }else if(local&&!localStorage.getItem('qb_db_corrupt')){
    await f.fsMod.setDoc(ref,{db:JSON.parse(local),updatedAt:Date.now(),updatedBy:clientId});
    lastSynced=local;
  }
  attachSnapshot(f,ref);
 }
 function attachSnapshot(f,ref){
  f.fsMod.onSnapshot(ref,async s=>{
    if(!s.exists())return;const d=s.data();
    if(d.updatedBy===clientId)return;
    if(pendingUpload||localStorage.getItem('qb_dirty'))return; // 未送信の変更を他端末の受信で消さない
    const localDb2=JSON.parse(localStorage.getItem('qb_db_v1')||'{}');
    if(((localDb2.family||{}).dataResetAt||0)>((d.db.family||{}).dataResetAt||0))return;
    const remote=JSON.stringify(mergeLocalUsers(d.db));
    if(!sameDb(localStorage.getItem('qb_db_v1'),JSON.parse(remote))){
      try{if(window.QB_notifyCheck)await Promise.race([QB_notifyCheck(JSON.parse(localStorage.getItem('qb_db_v1')||'null'),JSON.parse(remote)),new Promise(r=>setTimeout(r,2000))])}catch(e){} // 通知表示が終わる前にreloadで消えないよう待つ（最大2秒）
      localStorage.setItem('qb_db_v1',remote);lastSynced=remote;reloadOnce()}
  });
 }
 // ログイン済みセッションがあればページ表示時に同期を開始
 if(window.QB&&window.QB.me()){
   syncReady=init().then(async f=>{if(f&&f.auth.currentUser)await startSync(f);
     else if(f)await new Promise(res=>f.authMod.onAuthStateChanged(f.auth,async u=>{if(u)await startSync(f);res()}))}).catch(()=>{});
 }
})();
