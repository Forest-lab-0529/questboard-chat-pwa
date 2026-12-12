const u=QB.guard(false);
if(u){const U=QB_U;let dateStr=U.today();const dateEl=document.getElementById('date');dateEl.value=dateStr;
 document.getElementById('prev').onclick=()=>{dateStr=U.addDays(dateStr,-1);dateEl.value=dateStr;render()};
 document.getElementById('next').onclick=()=>{dateStr=U.addDays(dateStr,1);dateEl.value=dateStr;render()};
 dateEl.onchange=()=>{dateStr=dateEl.value;render()};
 function questsFor(db,child){const dow=new Date(dateStr+'T00:00:00').getDay();return child.quests.filter(q=>q.isActive&&(q.questType==='daily'||(q.questType==='weekly'&&(q.weekdays||[]).includes(dow))||(q.questType==='adhoc'&&q.targetDate===dateStr)))}
 function render(){const db=QB.load();const cid=QB.childIdFor(u);const child=db.family.children[cid];if(!child)return;
  // 親は子ども切替
  const bar=document.getElementById('childbar');bar.replaceChildren();
  if(u.role==='admin'){const sel=document.createElement('select');for(const c of Object.values(db.family.children)){const o=document.createElement('option');o.value=c.uid;o.textContent=c.displayName+' のボード';if(c.uid===cid)o.selected=true;sel.appendChild(o)}sel.onchange=()=>{QB.setTargetChild(sel.value);render()};bar.appendChild(sel)}
  const prog=QB.monsterProgress(db,child,dateStr);QB.save(db);
  const lv=U.levelOf(child.totalExp),range=U.periodRange(dateStr),set=db.family.battleSettings;
  const b=document.getElementById('battle');b.replaceChildren();
  const title=document.createElement('div');title.textContent=`⚔️ 冒険バトルフィールド（期間: ${range.start.slice(5)} 〜 ${range.end.slice(5)}）`;b.appendChild(title);
  const vs=document.createElement('div');vs.className='vs';vs.style.position='relative';
  const left=document.createElement('div');left.appendChild(QB_avatar(db.users[cid]||child,64));const ln=document.createElement('div');ln.textContent=`${child.displayName} Lv.${lv.level} ${lv.title}`;left.appendChild(ln);
  const eb=document.createElement('div');eb.className='bar exp';eb.innerHTML=`<i style="width:${lv.cur}%"></i>`;left.appendChild(eb);const pt=document.createElement('div');pt.textContent=`EXP ${lv.cur}/100 ・ 所持 ${child.currentPoints} pt`;left.appendChild(pt);
  const mid=document.createElement('div');mid.innerHTML='<b style="font-size:22px">VS</b>';
  const right=document.createElement('div');
  if(prog.isDefeated){right.innerHTML=`<div style="font-size:52px">🏆</div><div>討伐完了！平和な森</div><div class="muted" style="color:#E0E7FF">次回 ${range.next} まで獲得EXP +${set.postDefeatExpBoostPercent}%UP中！</div>`}
  else{const pct=Math.max(0,(prog.maxHp-prog.damageDealt)/prog.maxHp*100);right.innerHTML=`<div style="font-size:52px">${prog.monsterIcon}</div><div>${prog.monsterName}</div><div class="bar" style="width:150px"><i style="width:${pct}%"></i></div><div style="font-size:11px;opacity:.8">HP（数値はヒミツ）</div>`}
  vs.append(left,mid,right);b.appendChild(vs);
  const locked=u.role==='member'&&!U.canChildEdit(dateStr);
  document.getElementById('locknote').textContent=locked?'🔒 子どもは当日と前日だけチェックできます':(u.role==='admin'?'親はいつでも代理チェックできます':'');
  const log=child.dailyLogs[dateStr]||{completedQuestIds:[]};
  const items=questsFor(db,child).map(q=>({...q,done:log.completedQuestIds.includes(q.id),takenBy:log.completedQuestIds.includes(q.id)?null:QB.commonClearedBy(db,dateStr,q,cid)}));
  // 承認済みお手伝いも表示
  for(const h of child.helpRequests.filter(h=>h.approvalStatus==='approved'&&h.targetDate===dateStr))items.push({id:'help-'+h.id,title:'🤝 '+h.title,scheduledTime:h.scheduledTime||'',done:true,help:true,points:h.approvedPoints});
  const{placed,untimed}=U.layoutSchedule(items);
  const qcard=(it)=>{const d=document.createElement('div');d.className='qcard'+(it.done?' done':'');const t=document.createElement('div');
   const commonLabel=it.commonId?(it.commonMode==='first'?' 【共通・先着】':' 【共通・全員】'):'';
   t.className='qtitle';t.textContent=`${it.title}（${it.points}pt）${commonLabel}`;d.appendChild(t);
   if(it.takenBy){const n=document.createElement('div');n.className='muted';n.textContent=it.takenBy+' がクリア済み';d.appendChild(n)}
   if(!it.help){const row=document.createElement('div');row.className='clearrow';const btn=document.createElement('button');btn.className='btn '+(it.done?'sub':'');btn.textContent=it.done?'取消':'クリア！';btn.disabled=locked||!!it.takenBy;btn.onclick=()=>doToggle(it);row.appendChild(btn);d.appendChild(row)}return d};
  const un=document.getElementById('untimed');un.replaceChildren();untimed.forEach(it=>un.appendChild(qcard(it)));if(!untimed.length)un.innerHTML='<p class="muted">なし</p>';
  const tl=document.getElementById('timeline');tl.replaceChildren();
  const maxCols=Math.max(1,...placed.map(p=>p.cols));tl.style.width=Math.max(tl.parentElement.clientWidth-52,maxCols*132)+'px';
  const HOUR_PX=56,START_MIN=6*60;
  for(let h=6;h<23;h++){const lab=document.createElement('div');lab.className='hourlabel';lab.style.top=((h-6)*HOUR_PX+2)+'px';lab.textContent=String(h).padStart(2,'0')+':00';tl.appendChild(lab)}
  placed.forEach(p=>{const card=qcard(p);const s=U.toMinutes(p.scheduledTime);const e=(p.scheduledEndTime&&U.toMinutes(p.scheduledEndTime)>s)?U.toMinutes(p.scheduledEndTime):s+30;
   card.style.top=Math.max(0,(s-START_MIN)/60*HOUR_PX)+'px';
   card.style.height=Math.max(46,(e-s)/60*HOUR_PX-2)+'px';
   card.style.left=(p.col*132+2)+'px';card.style.width='128px';
   tl.appendChild(card)});
 }
 function doToggle(it){try{const r=QB.toggleQuest(QB.childIdFor(u),dateStr,it.id,u);
   if(r.done){QB_S.play(r.defeated?'defeat':'hit');const b=document.getElementById('battle');const d=document.createElement('div');d.className='dmg';d.style.right='30%';d.style.top='40px';d.textContent='-'+r.exp+' DAMAGE!';b.style.position='relative';b.appendChild(d);
    QB_toast(`+${r.points}pt / +${r.exp}EXP${r.bonusRate?' 🎲ボーナス+'+r.bonusRate+'%!':''}`);
    if(r.defeated)showModal('🎉 モンスター討伐！',`特別ポイント +${QB.load().family.battleSettings.defeatBonusPoints}pt獲得！次の出現日まで獲得EXPアップ中！`);
    else if(r.levelUp){QB_S.play('levelup');showModal('レベルアップ！',`Lv.${r.level} になったよ！`)}}
   render()}catch(e){alert(e.message)}}
 function showModal(t,b){document.getElementById('mtitle').textContent=t;document.getElementById('mbody').textContent=b;document.getElementById('modal').style.display='flex'}
 render();
}
