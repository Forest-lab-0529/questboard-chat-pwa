/* 通知: 同期で受け取った新しいデータを差分判定し、設定ONの種類だけ通知する。
   アプリ（PWA/ブラウザ）が開いている間・バックグラウンドで生きている間に届く方式。
   完全に閉じた状態への配信はFCM＋サーバー送信が必要（将来対応）。 */
(function(){
 function prefs(){
   const me=window.QB&&QB.me();if(!me)return{chat:true,quest:true,help:true};
   const db=QB.load();const u=db.users[me.uid]||{};
   return Object.assign({chat:true,quest:true,help:true},u.notify||{});
 }
 window.QB_notifyPrefs=prefs;
 window.QB_setNotifyPref=function(key,on){
   const me=QB.me();if(!me)return;const db=QB.load();
   db.users[me.uid].notify=Object.assign({chat:true,quest:true,help:true},db.users[me.uid].notify||{});
   db.users[me.uid].notify[key]=!!on;QB.save(db);
 };
 async function show(title,body,url){
   if(!('Notification'in window)||Notification.permission!=='granted')return;
   try{
     const reg=await navigator.serviceWorker.ready;
     await reg.showNotification(title,{body,icon:'icons/icon-192.png',badge:'icons/icon-192.png',data:{url:url||'quest.html'}});
   }catch(e){try{new Notification(title,{body})}catch(_){}}
 }
 window.QB_notifyCheck=async function(oldDb,newDb){
   const me=window.QB&&QB.me();if(!me||!oldDb||!newDb)return;
   const p=prefs();const jobs=[];
   // チャット通知: 自分以外の新しいメッセージ
   if(p.chat){
     for(const room of newDb.rooms||[]){
       const oldRoom=(oldDb.rooms||[]).find(r=>r.id===room.id);
       const oldIds=new Set((oldRoom?oldRoom.messages:[]).map(m=>m.id));
       for(const m of room.messages||[]){
         if(!oldIds.has(m.id)&&m.senderId!==me.uid&&m.senderEmail!==me.email)
           jobs.push(show('💬 '+room.name,(m.senderName||'')+': '+(m.content||'').slice(0,60),'chat.html?roomId='+room.id));
       }
     }
   }
   // クエスト通知: 対象の子どもに突発クエストが追加されたら
   if(p.quest){
     for(const[childId,ch]of Object.entries(newDb.family.children||{})){
       if(me.uid!==childId)continue; // 対象の子ども本人だけに通知（adminには出さない）
       const oldCh=(oldDb.family.children||{})[childId];
       const oldIds=new Set((oldCh?oldCh.quests:[]).map(q=>q.id));
       for(const q of ch.quests||[]){
         if(!oldIds.has(q.id)&&q.questType==='adhoc')
           jobs.push(show('⚔️ 新しいクエスト！',ch.displayName+'「'+q.title+'」が追加されたよ','quest.html'));
       }
     }
   }
   // 申請通知: 子どもからの申請（お手伝い・ご褒美交換）をadminへ
   if(p.help&&me.role==='admin'){
     for(const[childId,ch]of Object.entries(newDb.family.children||{})){
       const oldCh=(oldDb.family.children||{})[childId];
       const oldHelp=new Set((oldCh?oldCh.helpRequests:[]).map(h=>h.id));
       for(const h of ch.helpRequests||[])
         if(!oldHelp.has(h.id)&&h.approvalStatus==='pending')
           jobs.push(show('🤝 お手伝い申請',ch.displayName+'「'+h.title+'」希望'+h.requestedPoints+'pt','parent.html'));
       const oldQuiz=new Set((oldCh?oldCh.quizClaims||[]:[]).map(c=>c.id));
      for(const c of ch.quizClaims||[])
        if(!oldQuiz.has(c.id)&&c.status==='approved')
          jobs.push(show('🎓 クイズ全問正解（自動承認）',ch.displayName+'「'+(c.subjectLabel||c.subject)+'」'+(c.points||30)+'pt入りました','parent.html'));
      const oldOrd=new Set((oldCh?oldCh.rewardOrders:[]).map(o=>o.id));
       for(const o of ch.rewardOrders||[])
         if(!oldOrd.has(o.id)&&o.status==='pending')
           jobs.push(show('🎁 ご褒美交換申請',ch.displayName+'「'+o.rewardTitle+'」','parent.html'));
     }
   }
   await Promise.all(jobs); // 表示完了を待ってから呼び出し側が再読み込みする
 };
 // マイページの通知設定UI
 if(document.body&&document.body.dataset.page==='mypage.html'){
   const box=document.getElementById('notifytoggles');
   if(box){
     const labels={chat:'💬 チャット通知（投稿されたら）',quest:'⚔️ クエスト通知（突発クエストが追加されたら）',help:'🤝 申請通知（子どもから申請があったら・admin向け）'};
     const render=()=>{
       const p=prefs();box.replaceChildren();
       for(const key of['chat','quest','help']){
         const row=document.createElement('label');row.className='row';
         row.innerHTML='<span>'+labels[key]+'</span>';
         const sw=document.createElement('input');sw.type='checkbox';sw.checked=!!p[key];
         sw.style.width='26px';sw.style.height='26px';
         sw.onchange=async()=>{
           QB_setNotifyPref(key,sw.checked);
           if(sw.checked&&'Notification'in window&&Notification.permission==='default')
             await Notification.requestPermission();
           stat();
         };
         row.appendChild(sw);box.appendChild(row);
       }
     };
     const stat=()=>{
       const el=document.getElementById('nstat');if(!el)return;
       el.textContent=('Notification'in window)
         ?'通知の許可状態: '+({granted:'許可済み ✅',denied:'拒否されています（ブラウザ設定から許可してください）',default:'未許可（オンにすると許可を求めます）'}[Notification.permission])
         :'このブラウザは通知に対応していません';
     };
     render();stat();
     const btn=document.getElementById('notify');
     if(btn)btn.onclick=async()=>{if('Notification'in window)await Notification.requestPermission();stat()};
   }
 }
})();
