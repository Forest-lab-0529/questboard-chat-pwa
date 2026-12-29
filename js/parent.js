const u=QB.guard(true);
if(u){let editingMonster=null,editingReward=null,editingQuest=null;
 const rate=()=>QB.load().family.pointPerYen||10;
 const yen=pt=>(pt/rate()).toLocaleString('ja-JP',{maximumFractionDigits:2})+'円';
 const toPt=y=>Math.round(y*rate());const sel={get value(){return QB.childIdFor(u)}};
 function child(db){return db.family.children[sel.value]}
 // モンスター討伐管理以下のカードは折りたたみにする
 {const cards=[...document.querySelectorAll('.card')];
  const start=cards.findIndex(c=>c.querySelector('h2')&&c.querySelector('h2').textContent.includes('モンスター討伐管理'));
  if(start>=0)cards.slice(start).forEach(card=>{
    const det=document.createElement('details');det.className='card';
    const sum=document.createElement('summary');sum.style.cursor='pointer';
    const h=card.querySelector('h2');h.style.display='inline';sum.appendChild(h);
    det.appendChild(sum);
    while(card.firstChild)det.appendChild(card.firstChild);
    card.replaceWith(det)})}
 function render(){const db=QB.load();
  const ch=child(db);
  {const ab=document.getElementById('alertbar');ab.replaceChildren();
   let po=0,ph=0,pq=0;for(const c2 of Object.values(db.family.children)){po+=c2.rewardOrders.filter(o=>o.status==='pending').length;ph+=c2.helpRequests.filter(x=>x.approvalStatus==='pending').length;pq+=(c2.quizClaims||[]).filter(x=>x.status==='pending').length}
   if(po||ph||pq){const b=document.createElement('button');b.className='alertbar';b.textContent=`⚠️ 確認が必要です: ${[po?`ご褒美の交換申請 ${po}件`:'',ph?`お手伝い承認待ち ${ph}件`:'',pq?`クイズ承認待ち ${pq}件`:''].filter(Boolean).join(' / ')}（タップで移動）`;
     b.onclick=()=>document.getElementById(po?'orders-card':ph?'help-card':'quiz-card').scrollIntoView({behavior:'smooth'});ab.appendChild(b)}}
  document.getElementById('childpoints').textContent=`${ch.displayName} の現在残高: ${yen(ch.currentPoints)}（${ch.currentPoints}pt・累計EXP ${ch.totalExp}）`;
  document.getElementById('bonus').value=db.family.battleSettings.defeatBonusPoints/rate();document.getElementById('rate').value=rate();
  {const jt=document.getElementById('jobtitles');jt.replaceChildren();
   for(const[key,job]of Object.entries(QB_U.JOBS)){
     const row=document.createElement('div');row.style.margin='8px 0';
     const lab=document.createElement('div');lab.textContent=job.icon+' '+job.label;lab.style.fontWeight='bold';row.appendChild(lab);
     const cur=(db.family.jobTitles&&db.family.jobTitles[key])||job.titles;
     for(let i=0;i<5;i++){const inp=document.createElement('input');
       inp.id='title-'+key+'-'+i;inp.value=cur[i]||'';inp.placeholder=job.titles[i];
       inp.style.cssText='width:19%;margin-right:1%';row.appendChild(inp)}
     jt.appendChild(row)}}document.getElementById('boost').value=db.family.battleSettings.postDefeatExpBoostPercent;
  const ql=document.getElementById('qlist');ql.replaceChildren();
  const typeLabel={daily:'毎日',weekly:'曜日指定',adhoc:'突発'};
  const questItem=q=>{const d=document.createElement('div');d.className='qlist-item';if(!q.isActive)d.style.cssText='opacity:.55;filter:grayscale(1)';
   const head=document.createElement('div');head.className='qhead';
   head.innerHTML=`<span class="qname">${QB_U.esc(q.title)}</span><span><b>${yen(q.points)}</b></span>`;
   const meta=document.createElement('div');meta.className='qmeta';
   meta.textContent=`${typeLabel[q.questType]||q.questType}${q.scheduledTime?' ・ '+q.scheduledTime+'〜'+(q.scheduledEndTime||''):''}${q.questType==='weekly'?' ・ '+['日','月','火','水','木','金','土'].filter((_,i)=>(q.weekdays||[]).includes(i)).join('')+'曜':''}${q.commonId?(q.commonMode==='first'?' ・ 共通（先着）':' ・ 共通（全員）'):''}${(q.checklist&&q.checklist.length)?' ・ チェック'+q.checklist.length+'項目':''}${q.isActive?'':' ・ 無効中'}`;
   const btns=document.createElement('div');btns.className='qbtns';d.append(head,meta,btns);d._btns=btns;
   const b1=document.createElement('button');b1.className='btn sub';b1.textContent=q.isActive?'無効化':'有効化';b1.onclick=()=>{const d2=QB.load();d2.family.children[sel.value].quests.find(x=>x.id===q.id).isActive=!q.isActive;QB.save(d2);render()};
   const b2=document.createElement('button');b2.className='btn danger';b2.textContent='削除';b2.onclick=()=>{if(confirm('削除しますか？クリア済みの記録はタイムラインに残ります')){const d2=QB.load();const c2=d2.family.children[sel.value];const tq=c2.quests.find(x=>x.id===q.id);if(tq){tq.isDeleted=true;tq.deletedAt=Date.now()}QB.save(d2);render()}};
   const be=document.createElement('button');be.className='btn sub';be.textContent='編集';
   be.onclick=()=>{editingQuest=q.id;
     document.getElementById('qtitle').value=q.title;
     document.getElementById('qtype').value=q.questType;
     document.getElementById('qtime').value=q.scheduledTime||'';
     document.getElementById('qendtime').value=q.scheduledEndTime||'';
     document.getElementById('qpoints').value=q.points/rate();
     document.getElementById('qdate').value=q.targetDate||'';
     document.getElementById('qchecklist').value=(q.checklist||[]).join('\n');
     document.querySelectorAll('#qweek input').forEach(c=>c.checked=(q.weekdays||[]).includes(parseInt(c.value)));
     document.getElementById('qadd').textContent='編集を保存';
     document.getElementById('qcancel').style.display='';
     document.getElementById('qtitle').scrollIntoView({behavior:'smooth'})};
   d._btns.append(be,b1,b2);return d};
  const todayStr=QB_U.today();
  const byTime=(a,b)=>((a.isActive?0:1)-(b.isActive?0:1))||(a.scheduledTime||'99:99').localeCompare(b.scheduledTime||'99:99');
  const current=ch.quests.filter(q=>!q.isDeleted&&!(q.questType==='adhoc'&&q.targetDate&&q.targetDate<todayStr)).sort(byTime);
  const past=ch.quests.filter(q=>!q.isDeleted&&q.questType==='adhoc'&&q.targetDate&&q.targetDate<todayStr)
    .sort((a,b)=>(b.targetDate+(b.scheduledTime||'')).localeCompare(a.targetDate+(a.scheduledTime||''))).slice(0,20);
  current.forEach(q=>ql.appendChild(questItem(q)));
  if(past.length){
    const det=document.createElement('details');
    const sum=document.createElement('summary');
    sum.textContent='📦 過去クエスト（突発・直近'+past.length+'件）';
    sum.style.cssText='cursor:pointer;font-weight:700;padding:10px 4px';
    det.appendChild(sum);
    past.forEach(q=>det.appendChild(questItem(q)));
    ql.appendChild(det);
  }

  const ml=document.getElementById('mlist');ml.replaceChildren();
  db.family.monsters.forEach(m=>{const d=document.createElement('div');d.className='row';d.innerHTML=`<span>${m.icon&&m.icon.startsWith('assets/')?'<img src="'+m.icon+'" style="width:36px;height:36px;border-radius:8px;vertical-align:middle;object-fit:cover">':m.icon} ${QB_U.esc(m.name)} HP${m.maxHp} ${m.isActive?'':'【無効】'}</span>`;
   const be=document.createElement('button');be.className='btn sub';be.textContent='編集';be.onclick=()=>{editingMonster=m.id;document.getElementById('mname').value=m.name;document.getElementById('micon').value=m.icon;document.getElementById('mhp').value=m.maxHp;document.getElementById('madd').textContent='編集を保存';document.getElementById('mcancel').style.display='';document.getElementById('mname').scrollIntoView({behavior:'smooth'})};
   const bt=document.createElement('button');bt.className='btn sub';bt.textContent=m.isActive?'無効化':'有効化';bt.onclick=()=>{const d2=QB.load();const mm=d2.family.monsters.find(x=>x.id===m.id);mm.isActive=!mm.isActive;QB.save(d2);render()};
   d.append(be,bt);ml.appendChild(d)});
  document.getElementById('rewardnote').textContent=`ここで追加・編集したご褒美は、タイトルバーで選択中の ${ch.displayName} のショップに表示されます。`;
  const rl=document.getElementById('rlist');rl.replaceChildren();
  ch.rewards.forEach((r,ri)=>{const d=document.createElement('div');d.className='row';d.innerHTML=`<span>${r.icon} ${QB_U.esc(r.title)} ${(r.costYen!=null?r.costYen.toLocaleString()+'円（'+Math.round(r.costYen*rate()).toLocaleString()+'pt）':yen(r.costPoints))} ${r.isActive?'':'【無効】'}</span>`;
   const be=document.createElement('button');be.className='btn sub';be.textContent='編集';be.onclick=()=>{editingReward=r.id;document.getElementById('rtitle').value=r.title;document.getElementById('ricon').value=r.icon;document.getElementById('rcost').value=(r.costYen!=null?r.costYen:r.costPoints/rate());document.getElementById('radd').textContent='編集を保存';document.getElementById('rcancel').style.display='';document.getElementById('rtitle').scrollIntoView({behavior:'smooth'})};
   const b=document.createElement('button');b.className='btn sub';b.textContent=r.isActive?'無効化':'有効化';b.onclick=()=>{const d2=QB.load();const rr=d2.family.children[sel.value].rewards.find(x=>x.id===r.id);rr.isActive=!rr.isActive;QB.save(d2);render()};
   const mv=dir=>{const d2=QB.load();const arr=d2.family.children[sel.value].rewards;const i=arr.findIndex(x=>x.id===r.id);const j=i+dir;
     if(i<0||j<0||j>=arr.length)return;[arr[i],arr[j]]=[arr[j],arr[i]];QB.save(d2);render()};
   const bu=document.createElement('button');bu.className='btn sub';bu.textContent='↑';bu.disabled=ri===0;bu.onclick=()=>mv(-1);
   const bd=document.createElement('button');bd.className='btn sub';bd.textContent='↓';bd.disabled=ri===ch.rewards.length-1;bd.onclick=()=>mv(1);
   d.append(bu,bd,be,b);rl.appendChild(d)});
  const ol=document.getElementById('olist');ol.replaceChildren();
  Object.values(db.family.children).forEach(c2=>c2.rewardOrders.forEach(o=>{if(o.status!=='pending')return;const d=document.createElement('div');d.className='row';const odt=o.createdAt?new Date(o.createdAt):null;
   d.innerHTML=`<span>${c2.displayName}: ${o.rewardIcon} ${QB_U.esc(o.rewardTitle)}（${yen(o.costPoints)}）<br><small class="muted">📝 申請日時: ${odt?odt.getFullYear()+'/'+(odt.getMonth()+1)+'/'+odt.getDate()+' '+odt.getHours()+':'+String(odt.getMinutes()).padStart(2,'0'):'記録なし'}</small></span>`;
   const b1=document.createElement('button');b1.className='btn';b1.textContent='交換済み';b1.onclick=()=>handleOrder(c2.uid,o.id,'redeemed');
   const b2=document.createElement('button');b2.className='btn danger';b2.textContent='差し戻し(返還)';b2.onclick=()=>{if(confirm('「'+o.rewardTitle+'」の交換申請を差し戻しますか？ポイントは返還されます'))handleOrder(c2.uid,o.id,'returned')};d.append(b1,b2);ol.appendChild(d)}));
  const hl=document.getElementById('hlist');hl.replaceChildren();
  Object.values(db.family.children).forEach(c2=>c2.helpRequests.filter(h=>h.approvalStatus==='pending').forEach(h=>{const d=document.createElement('div');d.className='row';const hdt=h.createdAt?new Date(h.createdAt):null;
   d.innerHTML=`<span>${c2.displayName}: ${QB_U.esc(h.title)} 希望${yen(h.requestedPoints)}${h.memo?' 💬 '+QB_U.esc(h.memo):''}<br><small class="muted">📝 申請日時: ${hdt?hdt.getFullYear()+'/'+(hdt.getMonth()+1)+'/'+hdt.getDate()+' '+hdt.getHours()+':'+String(hdt.getMinutes()).padStart(2,'0'):'記録なし'}</small></span>`;
   const b1=document.createElement('button');b1.className='btn';b1.textContent='承認';b1.onclick=()=>reviewHelp(c2.uid,h.id,true);const b2=document.createElement('button');b2.className='btn danger';b2.textContent='却下';b2.onclick=()=>{if(confirm('「'+h.title+'」の申請を却下しますか？'))reviewHelp(c2.uid,h.id,false)};d.append(b1,b2);hl.appendChild(d)}));
  const al=document.getElementById('approvedlist');al.replaceChildren();
  Object.values(db.family.children).forEach(c2=>[...c2.helpRequests].filter(h=>h.approvalStatus==='approved').sort((a,b)=>(b.reviewedAt||0)-(a.reviewedAt||0)).slice(0,10).forEach(h=>{
   const d=document.createElement('div');d.className='row';d.innerHTML=`<span>${c2.displayName}: ${QB_U.esc(h.title)} ${yen(h.approvedPoints)}${h.reviewedByName?'（承認: '+QB_U.esc(h.reviewedByName)+'）':''}</span>`;
   const b=document.createElement('button');b.className='btn danger';b.textContent='取消';b.onclick=()=>cancelHelp(c2.uid,h.id);d.appendChild(b);al.appendChild(d)}));
  const qzl=document.getElementById('quizlist');qzl.replaceChildren();
  Object.values(db.family.children).forEach(c2=>(c2.quizClaims||[]).filter(c=>c.status==='pending').forEach(c=>{const d=document.createElement('div');d.className='row';const cdt=c.createdAt?new Date(c.createdAt):null;
   const nth=(c2.quizClaims||[]).filter(x=>x.subject===c.subject&&x.date===c.date&&(x.status==='pending'||x.status==='approved')).length;
   d.innerHTML=`<span>${c2.displayName}: 🎓 ${QB_U.esc(c.subjectLabel||c.subject)} 全問正解（${c.score||15}/${c.total||15}）${yen(c.points||30)}<br><small class="muted">📝 申請日時: ${cdt?cdt.getFullYear()+'/'+(cdt.getMonth()+1)+'/'+cdt.getDate()+' '+cdt.getHours()+':'+String(cdt.getMinutes()).padStart(2,'0'):'記録なし'}（${QB_U.esc(c.date||'')}分・この教科は当日${nth}/2件）</small></span>`;
   const b1=document.createElement('button');b1.className='btn ok';b1.textContent='✓ 承認';b1.onclick=()=>reviewQuiz(c2.uid,c.id,true);const b2=document.createElement('button');b2.className='btn reject';b2.textContent='✕ 却下';b2.onclick=()=>{if(confirm('「'+(c.subjectLabel||c.subject)+' 全問正解」の申請を却下しますか？'))reviewQuiz(c2.uid,c.id,false)};d.append(b1,b2);qzl.appendChild(d)}));
  if(!qzl.children.length)qzl.innerHTML='<p class="muted">承認待ちのクイズ申請はありません</p>';
  const qal=document.getElementById('quizapprovedlist');qal.replaceChildren();
  Object.values(db.family.children).forEach(c2=>[...(c2.quizClaims||[])].filter(c=>c.status==='approved').sort((a,b)=>(b.reviewedAt||0)-(a.reviewedAt||0)).slice(0,10).forEach(c=>{
   const d=document.createElement('div');d.className='row';d.innerHTML=`<span>${c2.displayName}: 🎓 ${QB_U.esc(c.subjectLabel||c.subject)} 全問正解 ${yen(c.points||30)}${c.reviewedByName?'（承認: '+QB_U.esc(c.reviewedByName)+'）':''}</span>`;
   const b=document.createElement('button');b.className='btn reject';b.textContent='✕ 取消';b.onclick=()=>cancelQuiz(c2.uid,c.id);d.appendChild(b);qal.appendChild(d)}));
  const il=document.getElementById('ilist');il.replaceChildren();
  Object.entries(db.allowed).forEach(([em,v])=>{const d=document.createElement('div');d.className='row';
   d.innerHTML=`<span>${QB_U.esc(em)} (${v.role})</span>`;
   if(em!==u.email){
     const br=document.createElement('button');br.className='btn sub';br.textContent=v.role==='admin'?'子ども(member)に変更':'親(admin)に変更';
     br.onclick=()=>{const d2=QB.load();const entry=d2.allowed[em];if(!entry)return;
       if(entry.role==='admin'){
         // 既存の子どもプロフィールを消さずに紐付ける(未紐付けが1人なら自動、複数なら名前で選択、無ければ新規作成)
         const linked=new Set(Object.values(d2.allowed).map(x=>x.childUid).filter(Boolean));
         const unlinked=Object.values(d2.family.children).filter(c=>!linked.has(c.uid));
         let childUid=(entry.childUid&&d2.family.children[entry.childUid])?entry.childUid:null;
         if(!childUid&&unlinked.length===1)childUid=unlinked[0].uid;
         if(!childUid&&unlinked.length>1){const nm=prompt('紐付ける子どもの名前を入力してください: '+unlinked.map(c=>c.displayName).join(' / '));
           const hit=unlinked.find(c=>c.displayName===(nm||'').trim());if(!hit){alert('その名前の子どもが見つかりません');return}childUid=hit.uid}
         if(!childUid){const nm=prompt('子どもの名前を入力してください');if(!nm||!nm.trim())return;childUid=QB.createChild(d2,nm.trim())}
         if(!confirm(em+' を子ども(member)に変更しますか？親管理は開けなくなります'))return;
         entry.role='member';entry.childUid=childUid;
       }else{
         if(!confirm(em+' を親(admin)に変更しますか？'))return;
         entry.role='admin'; // childUidは保持し、memberに戻したとき同じ子に紐付く
       }
       const usr=Object.values(d2.users).find(x=>x.email===em);
       if(usr){usr.role=entry.role}
       QB.save(d2);QB_toast(em+' の権限を '+entry.role+' に変更しました');render()};
     d.appendChild(br);
     const bd=document.createElement('button');bd.className='btn danger';bd.textContent='削除';
     bd.onclick=()=>{if(!confirm(em+' の招待を取り消しますか？このメールではログインできなくなります'))return;
       const d2=QB.load();const delAllow=d2.allowed[em];delete d2.allowed[em];
       if(delAllow&&delAllow.role==='member'&&delAllow.childUid)delete d2.family.children[delAllow.childUid];d2.allowedDeleted=d2.allowedDeleted||{};d2.allowedDeleted[em]=Date.now();QB.save(d2);render()};
     d.appendChild(bd)}
   il.appendChild(d)});
 }
 function handleOrder(cid,oid,status){const db=QB.load(),ch=db.family.children[cid],o=ch.rewardOrders.find(x=>x.id===oid);if(!o||o.status!=='pending')return;
  o.status=status;o.handledByUid=u.uid;o.handledByName=u.displayName;o.updatedAt=Date.now();
  if(status==='returned'){ch.currentPoints+=o.costPoints;o.returnReason='';QB.ledger(ch,'return','ご褒美差し戻し返還: '+o.rewardTitle,o.costPoints,0)}QB.save(db);render()}
 function reviewHelp(cid,hid,ok){const db=QB.load(),ch=db.family.children[cid],h=ch.helpRequests.find(x=>x.id===hid);if(!h||h.approvalStatus!=='pending')return;
  h.approvalStatus=ok?'approved':'rejected';h.reviewedByUid=u.uid;h.reviewedByName=u.displayName;h.reviewedAt=Date.now();
  if(ok){h.approvedPoints=h.requestedPoints;ch.currentPoints+=h.approvedPoints;ch.totalExp+=h.approvedPoints;QB.ledger(ch,'help','お手伝い承認: '+h.title,h.approvedPoints,h.approvedPoints)}QB.save(db);render()}
 function reviewQuiz(cid,claimId,ok){const db=QB.load(),ch=db.family.children[cid],c=(ch.quizClaims||[]).find(x=>x.id===claimId);if(!c||c.status!=='pending')return;
  c.status=ok?'approved':'rejected';c.reviewedByUid=u.uid;c.reviewedByName=u.displayName;c.reviewedAt=Date.now();
  if(ok){const pts=c.points||30;const today=QB_U.today();const prog=QB.monsterProgress(db,ch,today);const set=db.family.battleSettings;
   const exp=prog.isDefeated?QB_U.boostedExp(pts,set.postDefeatExpBoostPercent):pts;
   c.awardedExp=exp;c.periodKey=prog.periodKey;
   ch.currentPoints+=pts;ch.totalExp+=exp;ch.jobExp=ch.jobExp||{};ch.jobExp[ch.currentJob||'adventurer']=ch.totalExp;
   prog.damageDealt+=exp;
   if(!prog.isDefeated&&prog.damageDealt>=prog.maxHp){prog.isDefeated=true;prog.defeatedAt=Date.now();prog.bonusAwarded=true;ch.currentPoints+=set.defeatBonusPoints;QB.ledger(ch,'monster_defeat','モンスター討伐特別報酬: '+prog.monsterName,set.defeatBonusPoints,0)}
   QB.ledger(ch,'quiz','クイズ全問正解: '+(c.subjectLabel||c.subject),pts,exp)}
  QB.save(db);render()}
 function cancelQuiz(cid,claimId){if(!confirm('承認を取り消して却下扱いにしますか？付与したポイントも取り下げます。'))return;
  const db=QB.load(),ch=db.family.children[cid],c=(ch.quizClaims||[]).find(x=>x.id===claimId);if(!c||c.status!=='approved')return;
  const pts=c.points||30,exp=c.awardedExp||pts;c.status='rejected';c.reviewedByUid=u.uid;c.reviewedByName=u.displayName;c.reviewedAt=Date.now();
  ch.currentPoints-=pts; /* 使用済みでもマイナス表示を許容 */ ch.totalExp=Math.max(0,ch.totalExp-exp);
  ch.jobExp=ch.jobExp||{};ch.jobExp[ch.currentJob||'adventurer']=ch.totalExp;
  const prog=c.periodKey?ch.monsterProgress[c.periodKey]:null;const set=db.family.battleSettings;
  if(prog){const wasDefeated=prog.isDefeated;prog.damageDealt=Math.max(0,prog.damageDealt-exp);
   if(wasDefeated&&prog.damageDealt<prog.maxHp){prog.isDefeated=false;prog.defeatedAt=null;if(prog.bonusAwarded){ch.currentPoints-=set.defeatBonusPoints;QB.ledger(ch,'monster_defeat','討伐取消による特別ポイント差し戻し',-set.defeatBonusPoints,0);prog.bonusAwarded=false}}}
  QB.ledger(ch,'quiz','クイズ承認取消: '+(c.subjectLabel||c.subject),-pts,-exp);QB.save(db);render()}
 document.getElementById('qtarget').onchange=e=>{document.getElementById('qmodewrap').style.display=e.target.value==='all'?'block':'none'};
 document.getElementById('qadd').onclick=()=>{const t=document.getElementById('qtitle').value.trim(),p=toPt(parseFloat(document.getElementById('qpoints').value)||0);if(!t||t.length>40||!(p>=1&&p<=500)){alert('ERR-002: クエスト名1〜40文字、報酬は円で入力してください');return}
  // 突発で日時を手入力していない場合は、追加ボタンを押した時点の現在時刻に合わせ直す
  // (親管理を開いたまま時間が経つと、開始時刻が古くなって発生中バナーが出なくなるため)
  if(document.getElementById('qtype').value==='adhoc'&&!adhocTimeEdited)setAdhocDefaults();
  const start=document.getElementById('qtime').value,end=document.getElementById('qendtime').value;
  if(start&&end&&end<=start){alert('ERR-002: 終了時刻は開始時刻より後にしてください');return}
  const weekdays=[...document.querySelectorAll('#qweek input:checked')].map(x=>parseInt(x.value));
  if(document.getElementById('qtype').value==='weekly'&&!weekdays.length){alert('ERR-002: 曜日を1つ以上チェックしてください');return}
  const base={title:t,questType:document.getElementById('qtype').value,scheduledTime:start,scheduledEndTime:end,weekdays,targetDate:document.getElementById('qdate').value,points:p,isActive:true,checklist:document.getElementById('qchecklist').value.split('\n').map(x=>x.trim()).filter(Boolean).slice(0,30)};
  const db=QB.load();
  if(editingQuest){
    const ch2=child(db);const q0=ch2.quests.find(x=>x.id===editingQuest);
    if(q0){const targets=q0.commonId?Object.values(db.family.children).flatMap(c=>c.quests.filter(x=>x.commonId===q0.commonId)):[q0];
      targets.forEach(x=>Object.assign(x,base));
      QB_toast('クエストを更新しました'+(targets.length>1?'（共通クエスト全員分）':''));}
    editingQuest=null;document.getElementById('qadd').textContent='クエスト追加';
    document.getElementById('qcancel').style.display='none';
    QB.save(db);document.getElementById('qchecklist').value='';render();return;
  }
  if(document.getElementById('qtarget').value==='all'){const commonId=QB.uid(),mode=document.getElementById('qmode').value;
    for(const ch of Object.values(db.family.children))ch.quests.push({id:QB.uid(),...base,commonId,commonMode:mode});
    QB_toast('子ども全員に共通クエストを追加しました（'+(mode==='first'?'先着':'全員')+'モード）');
  }else child(db).quests.push({id:QB.uid(),...base,commonId:null,commonMode:null});
  QB.save(db);document.getElementById('qchecklist').value='';render()};
 document.getElementById('qcancel').onclick=()=>{editingQuest=null;
   document.getElementById('qadd').textContent='クエスト追加';
   document.getElementById('qcancel').style.display='none'};
 document.getElementById('bset').onclick=()=>{const db=QB.load();db.family.battleSettings.defeatBonusPoints=Math.min(5000,Math.max(0,toPt(parseFloat(document.getElementById('bonus').value)||0)));db.family.battleSettings.postDefeatExpBoostPercent=Math.min(300,Math.max(0,parseInt(document.getElementById('boost').value)||0));QB.save(db);QB_toast('保存しました')};
 document.getElementById('mcancel').onclick=()=>{editingMonster=null;document.getElementById('madd').textContent='モンスター追加';document.getElementById('mcancel').style.display='none'};
 document.getElementById('madd').onclick=()=>{const db=QB.load();const vals={name:document.getElementById('mname').value.trim().slice(0,30)||'モンスター',icon:document.getElementById('micon').value||'👾',maxHp:Math.min(10000,Math.max(50,parseInt(document.getElementById('mhp').value)||200))};
  if(editingMonster){Object.assign(db.family.monsters.find(x=>x.id===editingMonster),vals);editingMonster=null;document.getElementById('madd').textContent='モンスター追加';document.getElementById('mcancel').style.display='none';QB_toast('モンスターを更新しました')}
  else{db.family.monsters.push({id:QB.uid(),description:'',isActive:true,...vals});QB_toast('モンスターを追加しました')}
  QB.save(db);render()};
 document.getElementById('rcancel').onclick=()=>{editingReward=null;document.getElementById('radd').textContent='ご褒美追加';document.getElementById('rcancel').style.display='none'};
 document.getElementById('radd').onclick=()=>{const title=document.getElementById('rtitle').value.trim(),costYen=parseFloat(document.getElementById('rcost').value)||0;
  if(!title||title.length>30||!(costYen>0&&costYen<=50000)){alert('ERR-002: 名前1〜30文字、必要金額は円で入力してください（上限50,000円）');return}
  const db=QB.load(),ch=child(db);const vals={title,costYen,costPoints:Math.round(costYen*rate()),icon:document.getElementById('ricon').value||'🎁'};
  if(editingReward){Object.assign(ch.rewards.find(x=>x.id===editingReward),vals);editingReward=null;document.getElementById('radd').textContent='ご褒美追加';document.getElementById('rcancel').style.display='none';QB_toast(`${ch.displayName} のご褒美を更新しました`)}
  else{ch.rewards.push({id:QB.uid(),isActive:true,createdAt:Date.now(),...vals});QB_toast(`${ch.displayName} のショップに「${title}」を追加しました`)}
  QB.save(db);document.getElementById('rtitle').value='';render()};
 document.getElementById('adjbtn').onclick=()=>{const v=Math.round(parseFloat(document.getElementById('adj').value)||0);if(!v||v<-100000||v>100000){alert('ERR-002: 増減ポイントをptで入力してください');return}const db=QB.load(),ch=child(db);ch.currentPoints=Math.max(0,ch.currentPoints+v);QB.ledger(ch,'manual','親による手動調整',v,0);QB.save(db);render()};
 document.getElementById('iadd').onclick=()=>{const em=document.getElementById('iemail').value.trim().toLowerCase();if(!em)return;const db=QB.load();if(db.allowed[em]){alert('ERR-002: 重複メールです');return}const role=document.getElementById('irole').value;
   let childUid=undefined;
   if(role==='member'){const nm=document.getElementById('ichildname').value.trim();
     if(!nm){alert('ERR-002: 子どもの名前を入力してください');return}
     childUid=QB.createChild(db,nm)}
   db.allowed[em]={role,familyId:u.familyId,invitedBy:u.uid,createdAt:Date.now(),childUid};if(db.allowedDeleted)delete db.allowedDeleted[em];QB.save(db);render()};
 function cancelHelp(cid,hid){if(!confirm('承認を取り消して却下扱いにしますか？付与したポイントも取り下げます。'))return;
  const db=QB.load(),ch=db.family.children[cid],h=ch.helpRequests.find(x=>x.id===hid);if(!h||h.approvalStatus!=='approved')return;
  const pts=h.approvedPoints||0;h.approvalStatus='rejected';h.reviewedByUid=u.uid;h.reviewedByName=u.displayName;h.reviewedAt=Date.now();
  ch.currentPoints-=pts; /* 使用済みでもマイナス表示を許容 */ ch.totalExp=Math.max(0,ch.totalExp-pts);
  QB.ledger(ch,'help','お手伝い承認取消: '+h.title,-pts,-pts);QB.save(db);render()}
 document.getElementById('roomadd').onclick=()=>{const n=document.getElementById('roomname').value.trim();if(!n||n.length>30){alert('ERR-002: ルーム名は1〜30文字');return}
  const db=QB.load();db.rooms.push({id:QB.uid(),name:n,memberIds:Object.keys(db.users),lastMessageText:'',lastMessageAt:0,readStatus:{},createdBy:u.uid,messages:[]});QB.save(db);QB_toast('ルームを作成しました');render()};
 document.getElementById('titlessave').onclick=()=>{const db=QB.load();const out={};
  for(const[key,job]of Object.entries(QB_U.JOBS)){
    out[key]=[0,1,2,3,4].map(i=>document.getElementById('title-'+key+'-'+i).value.trim()||job.titles[i])}
  db.family.jobTitles=out;QB.save(db);QB_toast('称号を保存しました');render()};
 document.getElementById('ratesave').onclick=()=>{const v=parseFloat(document.getElementById('rate').value);if(!(v>0)){alert('ERR-002: 単価は正の数で入力してください');return}const db=QB.load();db.family.pointPerYen=v;QB.save(db);QB_toast('ポイント単価を保存しました');render()};
 document.getElementById('resetbtn').onclick=()=>{
  const msgs=['ポイント・履歴・チャット等を初期化します。よろしいですか？（1/5）',
   '本当に初期化しますか？元に戻せません。（2/5）',
   '子どもたちのポイントと経験値が全部消えます。（3/5）',
   'クエストやご褒美は残りますが、履歴は消えます。（4/5）',
   '最後の確認です。データを初期化しますか？（5/5）'];
  for(const m of msgs)if(!confirm(m))return;
     const db=QB.load();QB.resetData(db);QB.save(db);QB_toast('データを初期化しました');render()};
 let adhocTimeEdited=false;
 const setAdhocDefaults=()=>{if(document.getElementById('qtype').value!=='adhoc')return;
   const now=new Date(),pad=n=>String(n).padStart(2,'0');
   document.getElementById('qdate').value=now.getFullYear()+'-'+pad(now.getMonth()+1)+'-'+pad(now.getDate());
   document.getElementById('qtime').value=pad(now.getHours())+':'+pad(now.getMinutes());
   const end=new Date(now.getTime()+30*60000);
   document.getElementById('qendtime').value=pad(end.getHours())+':'+pad(end.getMinutes());
   adhocTimeEdited=false};
 ['qdate','qtime','qendtime'].forEach(id=>document.getElementById(id).addEventListener('input',()=>{adhocTimeEdited=true}));
 document.getElementById('qtype').onchange=setAdhocDefaults;setAdhocDefaults();
 render()}
