/* 移行専用ページ（C案）。
   旧 questboard_family/main を読み取り、新コレクション qb_families/main 配下へ
   書き写して、件数・残高を照合する。旧データは一切書き換えない。
   通常画面（index/quest/...）には組み込まない。 */
(function(){
 const D=window.QB_DATA;
 const $=id=>document.getElementById(id);
 let fb=null,oldDb=null,docs=null;

 async function init(){
   if(fb)return fb;
   const appMod=await import('https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js');
   const authMod=await import('https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js');
   const fsMod=await import('https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js');
   const app=appMod.initializeApp(window.QB_FIREBASE_CONFIG);
   fb={auth:authMod.getAuth(app),db:fsMod.getFirestore(app),authMod,fsMod};
   return fb;
 }
 const refOf=path=>fb.fsMod.doc(fb.db,...path.split('/'));
 const colOf=path=>fb.fsMod.collection(fb.db,...path.split('/'));

 function summarize(db,docs){
   const lines=[];
   const children=Object.values((db.family||{}).children||{});
   lines.push('招待: '+Object.keys(db.allowed||{}).length+'件'+
     '（削除済み墓標: '+Object.keys(db.allowedDeleted||{}).length+'件）');
   lines.push('ユーザー: '+Object.keys(db.users||{}).length+'件');
   lines.push('モンスター: '+(((db.family||{}).monsters)||[]).length+'件');
   for(const ch of children){
     lines.push('子ども「'+ch.displayName+'」: '+ch.currentPoints+'pt / EXP '+ch.totalExp+
       ' / クエスト'+(ch.quests||[]).length+'件'+
       ' / 日次ログ'+Object.keys(ch.dailyLogs||{}).length+'日分'+
       ' / ご褒美'+(ch.rewards||[]).length+'件'+
       ' / 交換申請'+(ch.rewardOrders||[]).length+'件'+
       ' / お手伝い'+(ch.helpRequests||[]).length+'件'+
       ' / 台帳'+(ch.pointLedgers||[]).length+'件');
   }
   let msgs=0;for(const r of db.rooms||[])msgs+=(r.messages||[]).length;
   lines.push('チャットルーム: '+(db.rooms||[]).length+'件 / メッセージ'+msgs+'件');
   lines.push('書き写すドキュメント総数: '+Object.keys(docs).length+'件');
   return lines.join('\n');
 }

 // 共通クエスト先着の取り合い記録を、過去のクリア記録から復元する
 function claimDocs(db){
   const out={};
   for(const[cid,ch]of Object.entries((db.family||{}).children||{})){
     for(const[date,log]of Object.entries(ch.dailyLogs||{})){
       for(const qid of log.completedQuestIds||[]){
         const q=(ch.quests||[]).find(x=>x.id===qid);
         if(!q||!q.commonId||q.commonMode!=='first')continue;
         const path=D.FAM+'/commonClaims/'+date+'_'+q.commonId;
         const at=(log.completedAtMap||{})[qid]||0;
         if(!out[path]||at<(out[path].claimedAt||Infinity))
           out[path]={childId:cid,questId:qid,date,commonId:q.commonId,claimedAt:at};
       }
     }
   }
   return out;
 }

 async function login(){
   const f=await init();
   const email=$('email').value.trim().toLowerCase(),pw=$('pw').value;
   if(!email||!pw)throw new Error('メールアドレスとパスワードを入力してください');
   await f.authMod.signInWithEmailAndPassword(f.auth,email,pw);
   return email;
 }

 $('check').onclick=async()=>{
   $('err').textContent='';
   try{
     await login();
     const snap=await fb.fsMod.getDoc(refOf('questboard_family/main'));
     if(!snap.exists()||!snap.data().db)
       throw new Error('旧データ（questboard_family/main）が見つかりません');
     oldDb=snap.data().db;
     docs={...D.dbToDocs(oldDb),...claimDocs(oldDb)};
     docs[D.FAM]={...docs[D.FAM],migratedAt:Date.now(),migratedFrom:'questboard_family/main'};
     const existing=await fb.fsMod.getDoc(refOf(D.FAM));
     $('summary').textContent=summarize(oldDb,docs)+
       (existing.exists()?'\n\n⚠️ 新コレクションには既にデータがあります。上書きする場合は下のチェックを入れてください。':'');
     $('summary-card').style.display='block';
     updateRunEnabled();
   }catch(e){$('err').textContent='エラー: '+(e.message||e.code||e)}
 };

 function updateRunEnabled(){
   $('run').disabled=!($('confirm-stop').checked&&docs);
 }
 $('confirm-stop').onchange=updateRunEnabled;

 $('run').onclick=async()=>{
   if(!docs)return;
   if(!confirm('移行を実行します。旧データは残りますが、新版は新コレクションを使います。よろしいですか？'))return;
   $('run').disabled=true;
   const out=[];
   try{
     const existing=await fb.fsMod.getDoc(refOf(D.FAM));
     if(existing.exists()&&!$('confirm-overwrite').checked)
       throw new Error('新コレクションに既にデータがあります。上書きチェックを入れるか中止してください');
     // 家族ドキュメントを最後に書く（途中失敗時に「移行済み」に見せない）
     const entries=Object.entries(docs).sort(([a],[b])=>
       (a===D.FAM?1:0)-(b===D.FAM?1:0));
     for(let i=0;i<entries.length;i+=400){
       const batch=fb.fsMod.writeBatch(fb.db);
       for(const[path,data]of entries.slice(i,i+400))
         batch.set(refOf(path),data);
       await batch.commit();
       out.push('書き込み: '+Math.min(i+400,entries.length)+' / '+entries.length+'件');
       $('result').textContent=out.join('\n');
       $('result-card').style.display='block';
     }
     // 照合: 読み戻して件数と残高を比べる
     const back=await fetchAllDocs();
     const backDb=D.docsToDb(back);
     const problems=[];
     for(const[cid,ch]of Object.entries((oldDb.family||{}).children||{})){
       const b=(backDb.family.children||{})[cid];
       if(!b){problems.push('子ども '+ch.displayName+' が読み戻せません');continue}
       if(b.currentPoints!==ch.currentPoints)
         problems.push(ch.displayName+' の残高不一致: 旧'+ch.currentPoints+'pt → 新'+b.currentPoints+'pt');
       if(b.totalExp!==ch.totalExp)
         problems.push(ch.displayName+' のEXP不一致: 旧'+ch.totalExp+' → 新'+b.totalExp);
       if((b.quests||[]).length!==(ch.quests||[]).length)
         problems.push(ch.displayName+' のクエスト件数不一致');
       if(Object.keys(b.dailyLogs||{}).length!==Object.keys(ch.dailyLogs||{}).length)
         problems.push(ch.displayName+' の日次ログ日数不一致');
     }
     if(Object.keys(backDb.allowed||{}).length!==Object.keys(oldDb.allowed||{}).length)
       problems.push('招待件数不一致');
     out.push('');
     out.push(problems.length?('⚠️ 照合で問題:\n'+problems.join('\n')):'✅ 照合OK（残高・EXP・件数が一致）');
     out.push('');
     out.push('次にやること:');
     out.push('1. 新版を本番へ反映する（mainへのマージは別途確認）');
     out.push('2. 家族全員の端末で再読み込みし、ログインと表示を確認する');
     out.push('3. 旧データはバックアップとして残す（消さない）');
     $('result').textContent=out.join('\n');
   }catch(e){
     out.push('❌ エラー: '+(e.message||e.code||e));
     out.push('旧データは変更されていません。旧版のまま運用を続けられます。');
     $('result').textContent=out.join('\n');
     $('result-card').style.display='block';
   }finally{updateRunEnabled()}
 };

 async function fetchAllDocs(){
   const fs=fb.fsMod,docs={};
   const famSnap=await fs.getDoc(refOf(D.FAM));
   if(famSnap.exists())docs[D.FAM]=famSnap.data();
   const grab=async colPath=>{
     const snap=await fs.getDocs(colOf(colPath));
     snap.forEach(s=>{docs[colPath+'/'+s.id]=s.data()});
     return snap.docs.map(s=>s.id);
   };
   await grab(D.FAM+'/invites');await grab(D.FAM+'/users');
   await grab(D.FAM+'/monsters');await grab(D.FAM+'/commonClaims');
   const childIds=await grab(D.FAM+'/children');
   for(const cid of childIds)
     for(const sub of['quests','dailyLogs','rewards','rewardOrders','helpRequests','pointLedgers','monsterProgress'])
       await grab(D.FAM+'/children/'+cid+'/'+sub);
   const roomIds=await grab(D.FAM+'/rooms');
   for(const rid of roomIds)await grab(D.FAM+'/rooms/'+rid+'/messages');
   return docs;
 }

 $('bootstrap').onclick=async()=>{
   $('err').textContent='';
   try{
     const email=await login();
     const existing=await fb.fsMod.getDoc(refOf(D.FAM));
     if(existing.exists())throw new Error('新コレクションに既にデータがあります');
     if(!confirm('空の新データを作成し、'+email+' を管理者にしますか？'))return;
     // ルール判定の都合で、家族ドキュメント→招待→ルームの順に書く
     await fb.fsMod.setDoc(refOf(D.FAM),{familyName:'マイファミリー',pointPerYen:10,pointRateV2:true,
       battleSettings:{defeatBonusPoints:100,postDefeatExpBoostPercent:20,updatedAt:Date.now()},
       monsterSet:'kirby20v7',dataResetAt:0,schemaVersion:2,bootstrapEmail:email});
     await fb.fsMod.setDoc(refOf(D.FAM+'/invites/'+email),
       {email,role:'admin',familyId:'family-demo',createdAt:Date.now()});
     await fb.fsMod.setDoc(refOf(D.FAM+'/rooms/room-1'),
       {id:'room-1',name:'家族連絡',memberIds:[],lastMessageText:'',lastMessageAt:0,readStatus:{},createdBy:''});
     $('result').textContent='✅ 空の新データを作成しました。管理者: '+email;
     $('result-card').style.display='block';
   }catch(e){$('err').textContent='エラー: '+(e.message||e.code||e)}
 };
})();
