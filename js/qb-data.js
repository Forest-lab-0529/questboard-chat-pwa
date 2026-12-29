/* C案: 家族DB（画面が使う従来形式）⇔ Firestoreドキュメント群 の変換と差分計算。
   ブラウザでもNode（テスト）でも読める純粋ロジック。Firestore自体には触らない。

   ドキュメント構成（qb_families/main 配下）:
     (家族ドキュメント自体)        家族名・単価・討伐設定・dataResetAt・schemaVersion
     invites/{email}              招待。削除は {deleted:true,deletedAt} の墓標
     users/{uid}                  ユーザー
     monsters/{id}                敵（sortOrder付き）
     children/{childId}           子ども本体（残高・EXP・ジョブ等。残高の正はここ）
       quests/{id} dailyLogs/{date} rewards/{id} rewardOrders/{id}
       helpRequests/{id} pointLedgers/{id} quizClaims/{id} monsterProgress/{periodKey}
     rooms/{roomId}               ルーム本体
       messages/{id}              1メッセージ1ドキュメント
     commonClaims/{date}_{commonId} 共通クエスト先着の取り合い記録（同期層専用） */
(function(root){
 'use strict';
 const FAM='qb_families/main';
 const clone=o=>o==null?o:JSON.parse(JSON.stringify(o));
 const stable=o=>{if(o===null||typeof o!=='object')return JSON.stringify(o);
   if(Array.isArray(o))return '['+o.map(stable).join(',')+']';
   return '{'+Object.keys(o).sort().map(k=>JSON.stringify(k)+':'+stable(o[k])).join(',')+'}'};
 const same=(a,b)=>stable(a)===stable(b);
 // Firestoreは undefined を受け付けないので落とす
 const clean=o=>{if(Array.isArray(o))return o.map(clean);
   if(o&&typeof o==='object'){const r={};for(const[k,v]of Object.entries(o))if(v!==undefined)r[k]=clean(v);return r}
   return o};

 const CHILD_SCALARS=['uid','displayName','avatarColor','photoURL','updatedAt',
   'currentPoints','totalExp','jobExp','currentJob'];
 const CHILD_SUBS=['quests','rewards','rewardOrders','helpRequests','pointLedgers','quizClaims'];

 function dbToDocs(db){
   const docs={};
   const fam=db.family||{};
   docs[FAM]=clean({familyName:fam.familyName,pointPerYen:fam.pointPerYen,
     pointRateV2:fam.pointRateV2,battleSettings:fam.battleSettings,jobTitles:fam.jobTitles,
     monsterSet:fam.monsterSet,dataResetAt:fam.dataResetAt||0,schemaVersion:2});
   for(const[em,v]of Object.entries(db.allowed||{}))
     docs[FAM+'/invites/'+em]=clean({...v,email:em});
   for(const[em,at]of Object.entries(db.allowedDeleted||{}))
     if(!db.allowed||!db.allowed[em])
       docs[FAM+'/invites/'+em]={email:em,deleted:true,deletedAt:at||0};
   for(const[uid,u]of Object.entries(db.users||{}))
     docs[FAM+'/users/'+uid]=clean(clone(u));
   (fam.monsters||[]).forEach((m,i)=>{
     docs[FAM+'/monsters/'+m.id]=clean({...clone(m),sortOrder:m.sortOrder!=null?m.sortOrder:i+1})});
   for(const[cid,ch]of Object.entries(fam.children||{})){
     const body={};
     for(const k of CHILD_SCALARS)if(ch[k]!==undefined)body[k]=clone(ch[k]);
     body.uid=cid;
     docs[FAM+'/children/'+cid]=clean(body);
     for(const sub of CHILD_SUBS)
       (ch[sub]||[]).forEach((it,i)=>{
         const d=clone(it);
         if(sub==='quests'||sub==='rewards')d.sortOrder=i;
         docs[FAM+'/children/'+cid+'/'+sub+'/'+it.id]=clean(d)});
     for(const[date,log]of Object.entries(ch.dailyLogs||{}))
       docs[FAM+'/children/'+cid+'/dailyLogs/'+date]=clean(clone(log));
     for(const[pk,p]of Object.entries(ch.monsterProgress||{}))
       docs[FAM+'/children/'+cid+'/monsterProgress/'+pk]=clean(clone(p));
   }
   for(const room of db.rooms||[]){
     const{ messages,...body}=room;
     docs[FAM+'/rooms/'+room.id]=clean(clone(body));
     for(const m of messages||[])
       docs[FAM+'/rooms/'+room.id+'/messages/'+m.id]=clean(clone(m));
   }
   return docs;
 }

 function docsToDb(docs){
   const famDoc=docs[FAM]||{};
   const db={allowed:{},allowedDeleted:{},users:{},
     family:{familyName:famDoc.familyName||'マイファミリー',
       pointPerYen:famDoc.pointPerYen!=null?famDoc.pointPerYen:10,
       pointRateV2:famDoc.pointRateV2,jobTitles:famDoc.jobTitles,battleSettings:famDoc.battleSettings||
         {defeatBonusPoints:100,postDefeatExpBoostPercent:20,updatedAt:0},
       monsters:[],monsterSet:famDoc.monsterSet,dataResetAt:famDoc.dataResetAt||0,
       children:{}},
     rooms:[]};
   const bySort=(a,b)=>((a.sortOrder||0)-(b.sortOrder||0));
   const byCreatedDesc=(a,b)=>((b.createdAt||0)-(a.createdAt||0));
   const rooms={};
   for(const[path,data]of Object.entries(docs)){
     if(path===FAM)continue;
     const p=path.slice(FAM.length+1).split('/');
     if(p[0]==='invites'){
       const em=p.slice(1).join('/');
       if(data.deleted)db.allowedDeleted[em]=data.deletedAt||0;
       else{const{email,...v}=data;db.allowed[em]=v}
     }else if(p[0]==='users'){db.users[p[1]]=clone(data)}
     else if(p[0]==='monsters'){db.family.monsters.push(clone(data))}
     else if(p[0]==='children'){
       const cid=p[1];
       if(!db.family.children[cid])
         db.family.children[cid]={uid:cid,quests:[],dailyLogs:{},rewards:[],
           rewardOrders:[],helpRequests:[],pointLedgers:[],quizClaims:[],monsterProgress:{}};
       const ch=db.family.children[cid];
       if(p.length===2)Object.assign(ch,clone(data));
       else if(p[2]==='dailyLogs')ch.dailyLogs[p[3]]=clone(data);
       else if(p[2]==='monsterProgress')ch.monsterProgress[p[3]]=clone(data);
       else if(CHILD_SUBS.includes(p[2]))ch[p[2]].push(clone(data));
     }else if(p[0]==='rooms'){
       const rid=p[1];
       if(!rooms[rid])rooms[rid]={id:rid,messages:[]};
       if(p.length===2)Object.assign(rooms[rid],clone(data));
       else if(p[2]==='messages')rooms[rid].messages.push(clone(data));
     }
     // commonClaims は画面DBには出さない
   }
   db.family.monsters.sort(bySort);
   for(const ch of Object.values(db.family.children)){
     ch.quests.sort(bySort);ch.rewards.sort(bySort);
     ch.rewardOrders.sort(byCreatedDesc);ch.helpRequests.sort(byCreatedDesc);
    ch.quizClaims=(ch.quizClaims||[]).sort(byCreatedDesc);
     ch.pointLedgers.sort(byCreatedDesc);
     ch.pointLedgers=ch.pointLedgers.slice(0,100); // 従来どおり履歴は直近100件表示
     ch.jobExp=ch.jobExp||{};ch.currentJob=ch.currentJob||'adventurer';
     if(ch.currentPoints==null)ch.currentPoints=0;
     if(ch.totalExp==null)ch.totalExp=0;
   }
   db.rooms=Object.values(rooms);
   for(const r of db.rooms){
     r.messages.sort((a,b)=>(a.createdAt||0)-(b.createdAt||0));
     r.messages=r.messages.slice(-100); // 表示は直近20件。古い分はFirestoreに残る
     r.memberIds=r.memberIds||[];r.readStatus=r.readStatus||{};
     r.lastMessageText=r.lastMessageText||'';r.lastMessageAt=r.lastMessageAt||0;
   }
   return db;
 }

 /* 差分計画: base（最後に同期したドキュメント群）→ local（今の画面DB）の変更を
    ドキュメント単位の書き込みに分解する。
    - ポイント/EXP/モンスターHPダメージは increment（原子加算）にする
    - クエスト完了・お手伝い承認・ご褒美交換・共通先着は guards に記録し、
      同期層がトランザクションで「既に適用済みでないか」を確認してから書く
    - 台帳とメッセージは、表示の切り捨てでローカルから消えても削除しない
      （データ初期化 dataResetAt が進んだ時だけ削除を許可する） */
 function planUpload(baseDocs,localDb){
   const localDocs=dbToDocs(localDb);
   const writes=[];const guards=[];
   const resetAdvanced=((localDocs[FAM]||{}).dataResetAt||0)>((baseDocs[FAM]||{}).dataResetAt||0);
   const paths=new Set([...Object.keys(baseDocs),...Object.keys(localDocs)]);
   for(const path of paths){
     if(path.startsWith(FAM+'/commonClaims/'))continue; // 同期層専用
     const b=baseDocs[path],l=localDocs[path];
     if(b&&l&&same(b,l))continue;
     const seg=path.slice(FAM.length+1).split('/');
     // この版が知らない子サブコレクション（将来追加分）は触らない・消さない
     if(seg[0]==='children'&&seg.length>2&&
        ![...CHILD_SUBS,'dailyLogs','monsterProgress'].includes(seg[2]))continue;
     if(!l){ // 削除
       const isLedger=seg[0]==='children'&&seg[2]==='pointLedgers';
       const isMessage=seg[0]==='rooms'&&seg[2]==='messages';
       if((isLedger||isMessage)&&!resetAdvanced)continue;
       writes.push({path,type:'delete'});
       if(seg[0]==='children'&&seg[2]==='helpRequests')
         guards.push({kind:'helpDelete',path,childId:seg[1],helpId:seg[3],
           from:b.approvalStatus});
       continue;
     }
     if(!b){ // 新規
       writes.push({path,type:'set',data:l});
       if(seg[0]==='children'&&seg[2]==='rewardOrders')
         guards.push({kind:'orderNew',path,childId:seg[1],orderId:seg[3]});
       if(seg[0]==='children'&&seg[2]==='dailyLogs')
         collectQuestGuards(guards,seg[1],seg[3],null,l,localDb);
       continue;
     }
     // 更新
     if(seg[0]==='children'&&seg.length===2){
       // 子ども本体: 残高・EXPは increment、その他は set(merge)
       const inc={},set={};
       for(const k of['currentPoints','totalExp']){
         const d=(l[k]||0)-(b[k]||0);if(d)inc[k]=d;
       }
       const bj=b.jobExp||{},lj=l.jobExp||{};
       for(const job of new Set([...Object.keys(bj),...Object.keys(lj)])){
         const d=(lj[job]||0)-(bj[job]||0);if(d)inc['jobExp.'+job]=d;
       }
       for(const k of Object.keys(l))
         if(!['currentPoints','totalExp','jobExp'].includes(k)&&!same(b[k],l[k]))set[k]=l[k];
       if(Object.keys(inc).length||Object.keys(set).length)
         writes.push({path,type:'update',inc,set,childId:seg[1]});
       continue;
     }
     if(seg[0]==='children'&&seg[2]==='monsterProgress'){
       const inc={},set={};
       const d=(l.damageDealt||0)-(b.damageDealt||0);if(d)inc.damageDealt=d;
       for(const k of Object.keys(l))
         if(k!=='damageDealt'&&!same(b[k],l[k]))set[k]=l[k];
       if(Object.keys(inc).length||Object.keys(set).length)
         writes.push({path,type:'update',inc,set,childId:seg[1]});
       continue;
     }
     writes.push({path,type:'set',data:l});
     if(seg[0]==='children'&&seg[2]==='dailyLogs')
       collectQuestGuards(guards,seg[1],seg[3],b,l,localDb);
     if(seg[0]==='children'&&seg[2]==='helpRequests'&&b.approvalStatus!==l.approvalStatus)
       guards.push({kind:'helpStatus',path,childId:seg[1],helpId:seg[3],
         from:b.approvalStatus,to:l.approvalStatus});
     if(seg[0]==='children'&&seg[2]==='rewardOrders'&&b.status!==l.status)
       guards.push({kind:'orderStatus',path,childId:seg[1],orderId:seg[3],
         from:b.status,to:l.status});
     if(seg[0]==='children'&&seg[2]==='quizClaims'&&b.status!==l.status)
       guards.push({kind:'quizStatus',path,childId:seg[1],claimId:seg[3],
         from:b.status,to:l.status});
   }
   return{writes,guards,localDocs};
 }

 function collectQuestGuards(guards,childId,date,baseLog,localLog,localDb){
   const bIds=new Set((baseLog&&baseLog.completedQuestIds)||[]);
   const lIds=new Set(localLog.completedQuestIds||[]);
   const child=((localDb.family||{}).children||{})[childId]||{};
   for(const qid of lIds)if(!bIds.has(qid)){
     const q=(child.quests||[]).find(x=>x.id===qid);
     guards.push({kind:'questDone',childId,date,questId:qid,
       points:(localLog.awardedPointsMap||{})[qid]||0,
       exp:(localLog.awardedExpMap||{})[qid]||0,
       commonId:q&&q.commonMode==='first'?q.commonId:null});
   }
   for(const qid of bIds)if(!lIds.has(qid)){
     const q=(child.quests||[]).find(x=>x.id===qid);
     guards.push({kind:'questUndone',childId,date,questId:qid,
       points:((baseLog||{}).awardedPointsMap||{})[qid]||0,
       exp:((baseLog||{}).awardedExpMap||{})[qid]||0,
       commonId:q&&q.commonMode==='first'?q.commonId:null});
   }
 }

 /* リモート受信とローカル未送信分のマージ（ドキュメント単位）。
    ローカルで base から変えたドキュメントはローカルを優先し、
    それ以外はリモートを採用する。全体の後勝ちにはならない。 */
 function mergeDocs(baseDocs,localDocs,remoteDocs){
   const merged={...remoteDocs};
   const paths=new Set([...Object.keys(baseDocs),...Object.keys(localDocs)]);
   for(const path of paths){
     if(path.startsWith(FAM+'/commonClaims/'))continue;
     const seg=path.slice(FAM.length+1).split('/');
     if(seg[0]==='children'&&seg.length>2&&
        ![...CHILD_SUBS,'dailyLogs','monsterProgress'].includes(seg[2]))continue;
     const b=baseDocs[path],l=localDocs[path];
     if(same(b,l))continue; // ローカル未変更 → リモート採用
     if(l)merged[path]=l;else delete merged[path];
   }
   return merged;
 }

 const api={FAM,dbToDocs,docsToDb,planUpload,mergeDocs,same,clone,clean};
 if(typeof module!=='undefined'&&module.exports)module.exports=api;
 root.QB_DATA=api;
})(typeof window!=='undefined'?window:globalThis);
