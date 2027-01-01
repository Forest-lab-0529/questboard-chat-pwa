const u=QB.guard(false);
if(u){const U=QB_U;let dateStr=U.today();
 let battleCompact=false;
 window.addEventListener('scroll',()=>{const b=document.getElementById('battle');if(!b)return;
   if(!battleCompact&&window.scrollY>300){battleCompact=true;b.classList.add('compact')}
   else if(battleCompact&&window.scrollY<120){battleCompact=false;b.classList.remove('compact')}},{passive:true});const dateEl=document.getElementById('date');
 // 参照範囲は今日の前後20日。プルダウンに日付と曜日を表示
 const RANGE=20,todayStr=U.today();
 const dowJa=['日','月','火','水','木','金','土'];
 for(let i=-RANGE;i<=RANGE;i++){
   const ds=U.addDays(todayStr,i),d=new Date(ds+'T00:00:00');
   const rel=i===0?'今日':i===-1?'昨日':i===1?'明日':'';
   const o=document.createElement('option');o.value=ds;
   o.textContent=(rel?rel+' ':'')+(d.getMonth()+1)+'/'+d.getDate()+'（'+dowJa[d.getDay()]+'）';
   dateEl.appendChild(o);
 }
 dateEl.value=dateStr;
 const moveDate=n=>{const ds=U.addDays(dateStr,n);
   if(ds<U.addDays(todayStr,-RANGE)||ds>U.addDays(todayStr,RANGE))return;
   dateStr=ds;dateEl.value=dateStr;render()};
 document.getElementById('prev').onclick=()=>moveDate(-1);
 document.getElementById('next').onclick=()=>moveDate(1);
 dateEl.onchange=()=>{dateStr=dateEl.value;render()};
 function questsFor(db,child){const dow=new Date(dateStr+'T00:00:00').getDay();
  const doneIds=(child.dailyLogs[dateStr]||{}).completedQuestIds||[];
  // 削除済みクエストは、クリア済みの日にだけ表示する
  return child.quests.filter(q=>(q.isDeleted?doneIds.includes(q.id):q.isActive)&&(q.questType==='daily'||(q.questType==='weekly'&&(q.weekdays||[]).includes(dow))||(q.questType==='adhoc'&&q.targetDate===dateStr)))}
 function render(){const db=QB.load();const cid=QB.childIdFor(u);const child=db.family.children[cid];
  if(!child){const bar=document.getElementById('childbar');
    bar.innerHTML='<p class="muted">まだ子どものアカウントがありません。'+(u.role==='admin'?'親管理の「招待メール管理」で、ロール「子ども(member)」＋子どもの名前を入れて招待してください。':'親に招待してもらってください。')+'</p>';
    document.getElementById('battle').innerHTML='';
    document.getElementById('untimed').innerHTML='';
    document.getElementById('timeline').innerHTML='';
    return}
  // 親は子ども切替
  const bar=document.getElementById('childbar');bar.replaceChildren();
  if(u.role==='admin'){const n=document.createElement('p');n.className='muted';n.textContent=child.displayName+' のボードを代行中（対象はタイトルバーで切替）';bar.appendChild(n)}
  const pk0=U.periodKey(dateStr),hadProg=!!(child.monsterProgress&&child.monsterProgress[pk0]);
  let prog=QB.monsterProgress(db,child,dateStr);if(!hadProg)QB.save(db); // 開くだけでは保存しない（巻き戻し防止）
  const curMon=db.family.monsters.find(m=>m.id===prog.monsterId);
  if(curMon)prog={...prog,monsterName:curMon.name,monsterIcon:curMon.icon}; // 表示は最新名・アイコン（データは書き換えない）
  const lv=U.levelOf(child.totalExp,child.currentJob,db.family.jobTitles),range=U.periodRange(dateStr),set=db.family.battleSettings;
  const b=document.getElementById('battle');b.replaceChildren();
  const title=document.createElement('div');title.textContent=`⚔️ 冒険バトルフィールド（期間: ${range.start.slice(5)} 〜 ${range.end.slice(5)}）`;b.appendChild(title);
  const vs=document.createElement('div');vs.className='vs';vs.style.position='relative';
  const left=document.createElement('div');left.appendChild(QB_avatar(window.QB_profile(db.users[cid]||child,db),64));const ln=document.createElement('div');ln.textContent=`Lv.${lv.level} ${lv.title}`;left.appendChild(ln);
  const eb=document.createElement('div');eb.className='bar exp';eb.innerHTML=`<i style="width:${Math.round(lv.cur/lv.need*100)}%"></i>`;left.appendChild(eb);const pt=document.createElement('div');pt.className='exppt';pt.textContent=`EXP ${lv.cur}/${lv.need} ・ 所持 ${child.currentPoints} pt`;left.appendChild(pt);
  const mid=document.createElement('div');mid.innerHTML='<b style="font-size:22px">VS</b>';
  const right=document.createElement('div');
  if(prog.isDefeated){right.innerHTML=`<div class="monster-emoji" style="font-size:52px">🏆</div><div>討伐完了！平和な森</div><div class="muted" style="color:#E0E7FF">次回 ${range.next} まで獲得EXP +${set.postDefeatExpBoostPercent}%UP中！</div>`}
  else{const pct=Math.max(0,(prog.maxHp-prog.damageDealt)/prog.maxHp*100);right.innerHTML=`<div class="monster-emoji">${prog.monsterIcon&&prog.monsterIcon.startsWith('assets/')?'<img src="'+prog.monsterIcon+'" alt="" style="width:72px;height:72px;border-radius:14px;object-fit:cover">':'<span style="font-size:52px">'+prog.monsterIcon+'</span>'}</div><div>${prog.monsterName}</div><div class="bar"><i style="width:${pct}%"></i></div><div style="font-size:11px;opacity:.8">HP（数値はヒミツ）</div>`}
  vs.append(left,mid,right);b.appendChild(vs);
  const locked=u.role==='member'&&!U.canChildEdit(dateStr);
  document.getElementById('locknote').textContent=locked?'🔒 子どもは昨日・今日・明日だけチェックできます':(u.role==='admin'?'親はいつでも代理チェックできます':'');
  const log=child.dailyLogs[dateStr]||{completedQuestIds:[]};
  const items=questsFor(db,child).map(q=>({...q,done:log.completedQuestIds.includes(q.id),takenBy:log.completedQuestIds.includes(q.id)?null:QB.commonClearedBy(db,dateStr,q,cid),
   checkState:(log.checklistState||{})[q.id]||null,completedAt:(log.completedAtMap||{})[q.id]||null,
   takenAt:(()=>{if(!q.commonId||q.commonMode!=='first')return null;
     for(const o of Object.values(db.family.children)){if(o.uid===cid)continue;
       const oq=o.quests.find(x=>x.commonId===q.commonId);if(!oq)continue;
       const ol=o.dailyLogs[dateStr];if(ol&&ol.completedQuestIds.includes(oq.id))return (ol.completedAtMap||{})[oq.id]||null}
     return null})()}));
  // 承認済みお手伝いも表示
  for(const h of child.helpRequests.filter(h=>h.approvalStatus==='approved'&&h.targetDate===dateStr)){const rt=h.createdAt?new Date(h.createdAt):null;const fb=rt?String(rt.getHours()).padStart(2,'0')+':'+String(rt.getMinutes()).padStart(2,'0'):'';items.push({id:'help-'+h.id,title:'🤝 '+h.title,scheduledTime:h.scheduledTime||fb,scheduledEndTime:'',done:true,help:true,points:h.approvedPoints,appliedAt:h.createdAt||null,approvedAt:h.reviewedAt||null,memo:h.memo||''})}
  // 承認済みクイズ全問正解も表示
  for(const c of (child.quizClaims||[]).filter(c=>c.status==='approved'&&c.date===dateStr)){const rt=c.createdAt?new Date(c.createdAt):null;const fb=rt?String(rt.getHours()).padStart(2,'0')+':'+String(rt.getMinutes()).padStart(2,'0'):'';items.push({id:'quiz-'+c.id,title:'🎓 '+(c.subjectLabel||c.subject)+' '+(c.subject==='flash'?'10回クリア':'全問正解'),scheduledTime:fb,scheduledEndTime:'',done:true,quiz:true,points:c.points||30,appliedAt:c.createdAt||null,approvedAt:c.reviewedAt||null,score:c.score||15,total:c.total||15,reviewedByName:c.reviewedByName||''})}
  const{placed,untimed}=U.layoutSchedule(items);
  const qcard=(it,inTimeline)=>{const d=document.createElement('div');d.id='qcard-'+it.id;d.className='qcard'+(it.quiz?' quiz-done':it.help?' help-done':it.done?' done':'');const t=document.createElement('div');
   const commonLabel=it.commonId?(it.commonMode==='first'?' 【共通・先着】':' 【共通・全員】'):'';
   t.className='qtitle'+((!it.help&&!it.quiz)?' has-clear':'');t.textContent=`${it.title}（${it.points}pt）${commonLabel}`;d.appendChild(t);
   if(it.takenBy){const n=document.createElement('div');n.className='muted';n.textContent=it.takenBy+' がクリア済み';d.appendChild(n)}
   if(!it.help&&!it.quiz){const row=document.createElement('div');row.className='clearrow';const btn=document.createElement('button');btn.className='btn '+(it.done?'sub':'');const hasList=it.checklist&&it.checklist.length;
   if(hasList){const doneN=(it.checkState||[]).filter(Boolean).length;
     btn.textContent=inTimeline?(it.done?'✅ '+doneN+'/'+it.checklist.length:'📋 '+doneN+'/'+it.checklist.length):(it.done?'✅ 全部できた！（見直す）':'📋 チェックリスト '+doneN+'/'+it.checklist.length);
     btn.onclick=()=>openChecklist(it);}
   else{btn.innerHTML='<img src="assets/checkbox-'+(it.done?'on':'off')+'.png?v=101" alt="'+(it.done?'クリア済み':'未クリア')+'" style="width:32px;height:32px;display:block;border-radius:10px">';
     btn.title=it.done?'クリア済み（タップで取消）':'タップでクリア';
     btn.style.cssText='padding:0;background:none;border:none;line-height:0';
     btn.onclick=()=>doToggle(it);}
   btn.disabled=locked||!!it.takenBy;row.appendChild(btn);d.appendChild(row)}
   d.style.cursor='pointer';
   d.onclick=e=>{if(e.target.closest('button'))return;openDetail(it)}; // カードタップで詳細
   return d};
  // 現在時刻に発生中のクエスト
  const nowBox=document.getElementById('nowquest');nowBox.replaceChildren();
  if(dateStr===U.today()){
    const now=new Date();const nowMin=now.getHours()*60+now.getMinutes();
    const active=items.filter(it=>!it.done&&it.scheduledTime&&U.toMinutes(it.scheduledTime)<=nowMin
      &&nowMin<(it.scheduledEndTime?U.toMinutes(it.scheduledEndTime):U.toMinutes(it.scheduledTime)+30));
    for(const it of active){
      const b=document.createElement('button');b.className='btn';b.style.cssText='width:100%;margin:8px 0;background:#DC2626;font-size:18px;padding:14px';
      b.textContent='🔥 クエスト発生中！「'+it.title+'」（'+it.scheduledTime+'〜'+(it.scheduledEndTime||'')+'）';
      b.onclick=()=>{const el=document.getElementById('qcard-'+it.id);
        if(el){el.scrollIntoView({behavior:'smooth',block:'center'});
          el.style.outline='4px solid #DC2626';setTimeout(()=>el.style.outline='',2000)}};
      nowBox.appendChild(b);
    }
    // 開いたまま開始/終了時刻を迎えたらバナーを出し直す(次の境目に1回だけ再描画)
    clearTimeout(window._qbNowTimer);
    const bounds=items.filter(it=>it.scheduledTime).flatMap(it=>{
      const s=U.toMinutes(it.scheduledTime);
      return [s,(it.scheduledEndTime&&U.toMinutes(it.scheduledEndTime)>s)?U.toMinutes(it.scheduledEndTime):s+30];
    }).filter(m=>m>nowMin).sort((a,b)=>a-b);
    if(bounds.length){
      const target=new Date(now.getFullYear(),now.getMonth(),now.getDate(),0,bounds[0],1);
      window._qbNowTimer=setTimeout(()=>{if(dateStr===U.today())render()},Math.max(1000,target-now));
    }
  }
  const un=document.getElementById('untimed');un.replaceChildren();untimed.forEach(it=>un.appendChild(qcard(it)));if(!untimed.length)un.innerHTML='<p class="muted">なし</p>';
  const tl=document.getElementById('timeline');tl.replaceChildren();
  const maxCols=Math.max(1,...placed.map(p=>p.cols));
  const avail=tl.parentElement.clientWidth-52;
  // 画面幅に収める（列が多いときはカードを縮める。最小110px）
  const cardW=Math.max(96,Math.min(Math.round(tl.parentElement.clientWidth*0.52),Math.floor(avail/maxCols)-4));
  tl.dataset.cardW=cardW;tl.style.width=Math.max(avail,maxCols*(cardW+4))+'px';
  const HOUR_PX=84,START_MIN=6*60;
  for(let h=6;h<23;h++){const lab=document.createElement('div');lab.className='hourlabel';lab.style.top=((h-6)*HOUR_PX+2)+'px';lab.textContent=String(h).padStart(2,'0')+':00';tl.appendChild(lab)}
  placed.forEach(p=>{const card=qcard(p,true);const s=U.toMinutes(p.scheduledTime);const e=(p.scheduledEndTime&&U.toMinutes(p.scheduledEndTime)>s)?U.toMinutes(p.scheduledEndTime):s+30;
   card.style.top=Math.max(0,(s-START_MIN)/60*HOUR_PX)+'px';
   card.style.height=Math.max(46,(e-s)/60*HOUR_PX-2)+'px';
   const cw=parseInt(tl.dataset.cardW);card.style.left=(p.col*(cw+4)+2)+'px';card.style.width=cw+'px';
   tl.appendChild(card)});
 }

 function openDetail(it){
  const ov=document.createElement('div');ov.className='cl-overlay';
  ov.style.cssText='display:flex;align-items:center;justify-content:center;background:rgba(0,0,0,.55);padding:20px';
  const box=document.createElement('div');
  box.style.cssText='background:#fff;color:#111;border-radius:16px;padding:20px;width:100%;max-width:420px;max-height:85vh;overflow:auto';
  const typeLabel={daily:'毎日',weekly:'曜日指定',adhoc:'突発'}[it.questType]||'';
  const rows=[
   ['⏰ 時間',it.scheduledTime?(it.scheduledTime+(it.scheduledEndTime?' 〜 '+it.scheduledEndTime:'')):'時間未定'],
   ['🪙 報酬',it.points+' pt'],
   ['📌 種別',(it.quiz?'クイズ全問正解':it.help?'お手伝い':typeLabel)+(it.commonId?(it.commonMode==='first'?'・共通（先着）':'・共通（全員）'):'')],
   ['✅ 状態',it.takenBy?it.takenBy+' がクリア済み':it.done?'クリア済み':'まだ'],
  ];
  const fmtTs=ts=>{if(!ts)return'記録なし';const d=new Date(ts);return (d.getMonth()+1)+'/'+d.getDate()+' '+String(d.getHours()).padStart(2,'0')+':'+String(d.getMinutes()).padStart(2,'0')};
  if(it.quiz){rows.push(['🎓 得点',it.score+'/'+it.total]);rows.push(['📝 申請日時',fmtTs(it.appliedAt)]);rows.push(['✅ 承認',fmtTs(it.approvedAt)+(it.reviewedByName?'（'+it.reviewedByName+'）':'')])}
  else if(it.help){rows.push(['📝 申請日時',fmtTs(it.appliedAt)]);rows.push(['✅ 承認日時',fmtTs(it.approvedAt)]);if(it.memo)rows.push(['💬 メモ',it.memo])}
  else if(it.done)rows.push(['🕐 実行済み日時',fmtTs(it.completedAt)]);
  else if(it.takenBy)rows.push(['🕐 実行済み日時',fmtTs(it.takenAt)]);
  if(it.checklist&&it.checklist.length)rows.push(['📋 チェック項目',it.checklist.map((c,i)=>((it.checkState&&it.checkState[i])?'✅ ':'⬜ ')+c).join('\n')]);
  const h=document.createElement('h2');h.textContent=it.title;h.style.marginTop='0';box.appendChild(h);
  for(const[k,v]of rows){const p=document.createElement('p');p.style.cssText='margin:10px 0;white-space:pre-line';
    const b=document.createElement('b');b.textContent=k+'：';p.appendChild(b);p.appendChild(document.createTextNode(v));box.appendChild(p)}
  if(!it.help&&!it.quiz&&!it.takenBy){
    const act=document.createElement('button');act.className='btn';
    act.textContent=(it.checklist&&it.checklist.length)?(it.done?'チェックリストを見直す':'チェックリストを開く'):(it.done?'実行済みを取り消す':'実行済みにする');
    act.style.cssText='width:100%;margin-top:12px';
    act.disabled=(u.role==='member'&&!U.canChildEdit(dateStr));
    act.onclick=()=>{ov.remove();if(it.checklist&&it.checklist.length)openChecklist(it);else doToggle(it)};
    box.appendChild(act);
  }
  const close=document.createElement('button');close.className='btn sub';close.textContent='とじる';
  close.style.cssText='width:100%;margin-top:12px';close.onclick=()=>ov.remove();box.appendChild(close);
  ov.appendChild(box);ov.onclick=e=>{if(e.target===ov)ov.remove()};
  document.body.appendChild(ov);
 }

 function openChecklist(it){
  const cid=QB.childIdFor(u);
  let state=(it.checkState&&it.checkState.length===it.checklist.length)?it.checkState.slice()
    :it.checklist.map(()=>!!it.done);
  const ov=document.createElement('div');ov.className='cl-overlay';
  const draw=()=>{
    const doneN=state.filter(Boolean).length,total=it.checklist.length;
    ov.replaceChildren();
    const head=document.createElement('div');head.className='cl-head';
    const h=document.createElement('h2');h.textContent='📋 '+it.title;head.appendChild(h);
    const x=document.createElement('button');x.className='cl-close';x.textContent='✕';
    x.onclick=()=>{ov.remove();render()};head.appendChild(x);ov.appendChild(head);
    const bar=document.createElement('div');bar.className='cl-progress';
    bar.innerHTML='<i style="width:'+Math.round(doneN/total*100)+'%"></i>';ov.appendChild(bar);
    const rem=document.createElement('div');rem.className='cl-remain';
    rem.textContent=doneN===total?'🎉 全部できた！':'あと '+(total-doneN)+' つ！（'+doneN+'/'+total+'）';
    ov.appendChild(rem);
    it.checklist.forEach((label,i)=>{
      const b=document.createElement('button');b.className='cl-item'+(state[i]?' done':'');
      const box=document.createElement('span');box.className='box';box.textContent=state[i]?'✓':'';
      const tx=document.createElement('span');tx.textContent=label;
      b.appendChild(box);b.appendChild(tx);
      b.onclick=()=>{
        state[i]=!state[i];
        QB.setChecklist(cid,dateStr,it.id,state.slice());
        const all=state.every(Boolean);
        if(all&&!it.done){ov.remove();doToggle(it);return}
        if(!all&&it.done){ov.remove();doToggle(it);return}
        draw();
      };
      ov.appendChild(b);
    });
  };
  draw();document.body.appendChild(ov);
 }
 function doToggle(it){try{const r=QB.toggleQuest(QB.childIdFor(u),dateStr,it.id,u);render();
   if(r.done){QB_S.play(r.defeated?'defeat':'hit');
    const b=document.getElementById('battle');b.classList.remove('compact');
    const d=document.createElement('div');d.className='dmg';d.style.right='14%';d.style.top='30px';d.textContent='-'+r.exp+'ダメージ！';b.appendChild(d);
    const weapons=['⚔️','🗡️','🪄','🔮','💫','🌀','🔨','🌪️','🪨','⚡','🔥','❄️'];
    const fx=document.createElement('div');fx.className='atk-fx';fx.textContent=weapons[Math.floor(Math.random()*weapons.length)];b.appendChild(fx);setTimeout(()=>fx.remove(),700);
    const me=b.querySelector('.monster-emoji');if(me){me.classList.remove('shake');void me.offsetWidth;me.classList.add('shake')}
    if(r.defeated){window.scrollTo({top:0,behavior:'smooth'});showDefeat()}
    else if(r.levelUp){QB_S.play('levelup');showModal('レベルアップ！',`Lv.${r.level} になったよ！`)}}}catch(e){alert(e.message)}}
 function showDefeat(){const set=QB.load().family.battleSettings;
  const ov=document.createElement('div');ov.className='fx-overlay';
  let conf='';const colors=['#EF4444','#F59E0B','#22C55E','#3B82F6','#EC4899'];
  for(let i=0;i<140;i++)conf+=`<span class="confetti" style="left:${Math.random()*100}%;background:${colors[i%5]};animation-delay:${Math.random()*0.8}s"></span>`;
  ov.innerHTML='<div class="fx-rays"></div>'+conf+`<div style="position:relative"><div class="big">🏆</div><h2>モンスター討伐！すごい！</h2>
   <p>毎日コツコツがんばった成果だね、本当におつかれさま！<br>特別ポイント +${set.defeatBonusPoints}pt をプレゼント！</p>
   <p>🎁 さらに、次のボスが来るまでは<br>クエストでもらえる経験値に<br><b>ボーナス</b>が付くよ！レベルアップのチャンス！</p>
   <button class="btn">やったー！</button></div>`;
  ov.querySelector('button').onclick=()=>ov.remove();document.body.appendChild(ov)}
 function showModal(t,b){document.getElementById('mtitle').textContent=t;document.getElementById('mbody').textContent=b;document.getElementById('modal').style.display='flex'}
 try{render()}catch(e){document.getElementById('childbar').innerHTML='<p class="err">表示エラー: '+e.message+'</p>';console.error(e)}
}
