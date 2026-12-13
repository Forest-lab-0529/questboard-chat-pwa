(function(){
 const KEY='qb_db_v1',SES='qb_session_v1',U=window.QB_U;
 const uid=()=> 'id-'+Math.random().toString(36).slice(2,10)+Date.now().toString(36);
 function seed(){
  const fam='family-demo';
  const mk=(childUid)=>({quests:[
    {id:uid(),title:'朝の歯みがき',questType:'daily',scheduledTime:'07:00',scheduledEndTime:'07:15',weekdays:[],targetDate:'',points:10,isActive:true},
    {id:uid(),title:'宿題・学習',questType:'daily',scheduledTime:'16:00',scheduledEndTime:'17:00',weekdays:[],targetDate:'',points:20,isActive:true},
    {id:uid(),title:'お片付け',questType:'daily',scheduledTime:'18:30',scheduledEndTime:'19:00',weekdays:[],targetDate:'',points:15,isActive:true},
    {id:uid(),title:'お風呂そうじ',questType:'weekly',scheduledTime:'',scheduledEndTime:'',weekdays:[6],targetDate:'',points:30,isActive:true}],
   dailyLogs:{},rewards:[
    {id:uid(),title:'ゲーム30分延長券',costPoints:100,icon:'🎮',isActive:true,createdAt:Date.now()},
    {id:uid(),title:'アイス券',costPoints:50,icon:'🍨',isActive:true,createdAt:Date.now()}],
   rewardOrders:[],helpRequests:[],pointLedgers:[],monsterProgress:{}});
  const db={allowed:{},users:{},
   family:{familyName:'マイファミリー',pointPerYen:10,pointRateV2:true,battleSettings:{defeatBonusPoints:100,postDefeatExpBoostPercent:20,updatedAt:Date.now()},
    monsters:[{id:'m1',name:'スラりん',icon:'🟢',description:'ぷるぷる震える森の小さなモンスター。毎日の歯みがきや片付けで倒せるぞ！',maxHp:150,sortOrder:1,isActive:true},
              {id:'m2',name:'ゴブリン隊長',icon:'👺',description:'ちょっと手ごわいイタズラ好きの隊長。お手伝いも合わせて集中攻撃しよう！',maxHp:250,sortOrder:2,isActive:true},
              {id:'m3',name:'フレアドラゴン',icon:'🐉',description:'炎をまとう強大なドラゴン！兄妹それぞれが自分の力で立ち向かう大ボスだ！',maxHp:400,sortOrder:3,isActive:true}],
    children:{}},rooms:[{id:'room-1',name:'家族連絡',memberIds:[],lastMessageText:'',lastMessageAt:0,readStatus:{},createdBy:'',messages:[]}]};
  /* 子どもは招待時にcreateChildで作る */
  return db;
 }
 function resetData(db){
  for(const[id,ch]of Object.entries(db.family.children)){
    ch.currentPoints=0;ch.totalExp=0;ch.jobExp={};ch.currentJob='adventurer';ch.dailyLogs={};ch.rewardOrders=[];ch.helpRequests=[];
    ch.pointLedgers=[];ch.monsterProgress={};
  }
  for(const room of db.rooms){room.messages=[];room.lastMessageText='';room.lastMessageAt=0;room.readStatus={}}
  db.family.dataResetAt=Date.now();
  return db;
 }
 function createChild(db,name){
  const id=uid();
  db.family.children[id]={uid:id,displayName:name||'子ども',avatarColor:'#3B82F6',photoURL:'',
    currentPoints:0,totalExp:0,jobExp:{},currentJob:'adventurer',
    quests:[
      {id:uid(),title:'朝の歯みがき',questType:'daily',scheduledTime:'07:00',scheduledEndTime:'07:15',weekdays:[],targetDate:'',points:10,isActive:true},
      {id:uid(),title:'宿題・学習',questType:'daily',scheduledTime:'16:00',scheduledEndTime:'17:00',weekdays:[],targetDate:'',points:20,isActive:true},
      {id:uid(),title:'お片付け',questType:'daily',scheduledTime:'18:30',scheduledEndTime:'19:00',weekdays:[],targetDate:'',points:15,isActive:true},
      {id:uid(),title:'お風呂そうじ',questType:'weekly',scheduledTime:'',scheduledEndTime:'',weekdays:[6],targetDate:'',points:30,isActive:true}],
    dailyLogs:{},
    rewards:[
      {id:uid(),title:'ゲーム30分延長券',costPoints:100,icon:'🎮',isActive:true,createdAt:Date.now()},
      {id:uid(),title:'アイス券',costPoints:50,icon:'🍨',isActive:true,createdAt:Date.now()}],
    rewardOrders:[],helpRequests:[],pointLedgers:[],monsterProgress:{}};
  return id;
 }
 function switchJob(childUid,job){
  const db=load(),ch=db.family.children[childUid];if(!ch)return;
  ch.jobExp=ch.jobExp||{};
  ch.jobExp[ch.currentJob||'adventurer']=ch.totalExp;
  ch.currentJob=job;
  ch.totalExp=ch.jobExp[job]||0;
  save(db);return db;
 }
 function load(){try{const d=JSON.parse(localStorage.getItem(KEY));if(d&&d.family)return d}catch(e){}const d=seed();save(d);return d}
 function save(db){localStorage.setItem(KEY,JSON.stringify(db))}
 function session(){try{return JSON.parse(localStorage.getItem(SES))}catch(e){return null}}
 function login(email,password,allowBootstrap){email=(email||'').trim().toLowerCase();const db=load();let allow=db.allowed[email];
   if(!allow){
     const hasAdmin=Object.values(db.allowed).some(v=>v.role==='admin');
     // 同期前に空の端末で勝手にadminを作らない。admin自動作成は同期後/デモ時のみ(allowBootstrap)
     if(hasAdmin||!allowBootstrap)throw new Error('ERR-001: 招待されていないメールアドレスです。家族の管理者にお問い合わせください');
     allow={role:'admin',familyId:'family-demo',createdAt:Date.now()};
     db.allowed[email]=allow;
     if(db.allowedDeleted)delete db.allowedDeleted[email];
     save(db);
   }
   let user=Object.values(db.users).find(u=>u.email===email);
   if(user&&user.role!==allow.role){user.role=allow.role;save(db)} // 権限は招待リストを正とする
   if(user&&allow.role==='member'&&allow.childUid&&db.family.children[allow.childUid]
      &&user.displayName!==db.family.children[allow.childUid].displayName){
     user.displayName=db.family.children[allow.childUid].displayName;save(db)}
   if(!user){ // 招待されたメールは初回ログイン時にユーザー登録する
     user={uid:allow.childUid||uid(),email,
       displayName:(allow.childUid&&db.family.children[allow.childUid])?db.family.children[allow.childUid].displayName:email.split('@')[0],avatarColor:'#3B82F6',photoURL:'',role:allow.role,familyId:allow.familyId};
     db.users[user.uid]=user;save(db);
   }
   localStorage.setItem(SES,JSON.stringify({uid:user.uid}));return user}
 function logout(){localStorage.removeItem(SES)}
 function me(){const s=session();if(!s)return null;const db=load();const u=db.users[s.uid]||null;
   if(u){const allow=db.allowed[u.email];if(allow)u.role=allow.role}
   return u}
 function guard(needAdmin){const u=me();if(!u){location.href='index.html';return null}
   const allow=load().allowed[u.email];if(allow)u.role=allow.role;
   if(needAdmin&&u.role!=='admin'){alert('ERR-003: アクセス権限がありません');location.href='quest.html';return null}return u}
 function childIdFor(user){const db=load();
   if(user.role==='member'){
     if(db.family.children[user.uid])return user.uid;
     const allow=db.allowed[user.email];
     if(allow&&allow.childUid&&db.family.children[allow.childUid])return allow.childUid;
     return Object.keys(db.family.children)[0];
   }
   const target=localStorage.getItem('qb_target_child');
   if(target&&db.family.children[target])return target;
   // 代行対象が削除済み等の古いIDなら、実在する最初の子どもに寄せて保存し直す
   const first=Object.keys(db.family.children)[0];
   if(first)localStorage.setItem('qb_target_child',first);
   return first}
 function setTargetChild(id){localStorage.setItem('qb_target_child',id)}
 function ledger(child,type,desc,dP,dE){child.pointLedgers.unshift({id:uid(),ledgerType:type,description:desc,deltaPoints:dP,deltaExp:dE,createdAt:Date.now()});child.pointLedgers=child.pointLedgers.slice(0,100)}
 // --- モンスター進捗（期間が変われば自動生成・全兄妹共通モンスター） ---
 function monsterProgress(db,child,dateStr){const pk=U.periodKey(dateStr);if(child.monsterProgress[pk])return child.monsterProgress[pk];
   const act=db.family.monsters.filter(m=>m.isActive).sort((a,b)=>a.sortOrder-b.sortOrder);const m=act[U.monsterIndexForPeriod(pk,act.length)]||act[0];
   const p={periodKey:pk,monsterId:m.id,monsterName:m.name,monsterIcon:m.icon,maxHp:m.maxHp,damageDealt:0,isDefeated:false,defeatedAt:null,bonusAwarded:false};
   child.monsterProgress[pk]=p;return p}
 // --- クエスト達成/取消（トランザクション相当を単一保存で原子的に） ---
 function toggleQuest(childUid,dateStr,questId,byUser){
  const db=load(),child=db.family.children[childUid];if(!child)throw new Error('子どもが見つかりません');
  if(byUser.role==='member'&&!U.canChildEdit(dateStr))throw new Error('ERR-002: 子どもは昨日・今日・明日だけ操作できます');
  const q=child.quests.find(x=>x.id===questId);if(!q)throw new Error('クエストが見つかりません');
  // 共通クエスト（先着モード）: 他の子が同日クリア済みならクリア不可
  const alreadyMine=(child.dailyLogs[dateStr]||{completedQuestIds:[]}).completedQuestIds.includes(questId);
  if(!alreadyMine&&q.commonId&&q.commonMode==='first'){
    for(const other of Object.values(db.family.children)){
      if(other.uid===childUid)continue;
      const oq=other.quests.find(x=>x.commonId===q.commonId);if(!oq)continue;
      if((other.dailyLogs[dateStr]||{completedQuestIds:[]}).completedQuestIds.includes(oq.id))
        throw new Error('この共通クエストは '+other.displayName+' が先にクリア済みです');
    }
  }
  const log=child.dailyLogs[dateStr]||(child.dailyLogs[dateStr]={targetDate:dateStr,completedQuestIds:[],awardedPointsMap:{},awardedExpMap:{},bonusRateMap:{},comboCount:0,updatedAt:Date.now()});
  const prog=monsterProgress(db,child,dateStr);const set=db.family.battleSettings;let result={};
  const idx=log.completedQuestIds.indexOf(questId);
  if(idx>=0){ // 取消: 初回値をそのまま差し戻し、モンスターHPも回復。討伐解除なら特別ptも差し戻し
   const p=log.awardedPointsMap[questId]||0,e=log.awardedExpMap[questId]||0;
   log.completedQuestIds.splice(idx,1);child.currentPoints=Math.max(0,child.currentPoints-p);child.totalExp=Math.max(0,child.totalExp-e);child.jobExp=child.jobExp||{};child.jobExp[child.currentJob||'adventurer']=child.totalExp;
   const wasDefeated=prog.isDefeated;prog.damageDealt=Math.max(0,prog.damageDealt-e);
   if(wasDefeated&&prog.damageDealt<prog.maxHp){prog.isDefeated=false;prog.defeatedAt=null;if(prog.bonusAwarded){child.currentPoints=Math.max(0,child.currentPoints-set.defeatBonusPoints);ledger(child,'monster_defeat','討伐取消による特別ポイント差し戻し',-set.defeatBonusPoints,0);prog.bonusAwarded=false}}
   ledger(child,'quest','取消: '+q.title,-p,-e);result={done:false,points:p,exp:e};
  }else{ // 達成: 初回は抽選+討伐後ブースト、再達成は初回同額
   let p,e,rate;
   if(log.awardedPointsMap[questId]!=null){p=log.awardedPointsMap[questId];e=log.awardedExpMap[questId];rate=log.bonusRateMap[questId]||0}
   else{rate=0;p=q.points;e=prog.isDefeated?U.boostedExp(q.points,set.postDefeatExpBoostPercent):q.points;log.awardedPointsMap[questId]=p;log.awardedExpMap[questId]=e;log.bonusRateMap[questId]=0}
   log.completedQuestIds.push(questId);log.comboCount=log.completedQuestIds.length;
   child.currentPoints+=p;const before=U.levelOf(child.totalExp,child.currentJob).level;child.totalExp+=e;child.jobExp=child.jobExp||{};child.jobExp[child.currentJob||'adventurer']=child.totalExp;const after=U.levelOf(child.totalExp,child.currentJob).level;
   prog.damageDealt+=e;let defeated=false;
   if(!prog.isDefeated&&prog.damageDealt>=prog.maxHp){prog.isDefeated=true;prog.defeatedAt=Date.now();prog.bonusAwarded=true;child.currentPoints+=set.defeatBonusPoints;ledger(child,'monster_defeat','モンスター討伐特別報酬: '+prog.monsterName,set.defeatBonusPoints,0);defeated=true}
   ledger(child,'quest',q.title,p,e);
   result={done:true,points:p,exp:e,bonusRate:rate,levelUp:after>before,level:after,defeated};
  }
  log.updatedAt=Date.now();save(db);return result;
 }
 function setChecklist(childUid,dateStr,questId,checked){
  const db=load(),child=db.family.children[childUid];if(!child)return;
  const log=child.dailyLogs[dateStr]||(child.dailyLogs[dateStr]={targetDate:dateStr,completedQuestIds:[],awardedPointsMap:{},awardedExpMap:{},bonusRateMap:{},comboCount:0,updatedAt:Date.now()});
  log.checklistState=log.checklistState||{};log.checklistState[questId]=checked;log.updatedAt=Date.now();save(db);
 }
 function commonClearedBy(db,dateStr,quest,selfUid){if(!quest.commonId||quest.commonMode!=='first')return null;
   for(const other of Object.values(db.family.children)){if(other.uid===selfUid)continue;const oq=other.quests.find(x=>x.commonId===quest.commonId);if(oq&&(other.dailyLogs[dateStr]||{completedQuestIds:[]}).completedQuestIds.includes(oq.id))return other.displayName}return null}
 window.QB={uid,load,save,login,logout,me,guard,childIdFor,setTargetChild,ledger,monsterProgress,toggleQuest,commonClearedBy,setChecklist,resetData,createChild,switchJob};
})();
