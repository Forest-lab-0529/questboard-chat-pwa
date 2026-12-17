const u=QB.guard(false);if(u){const U=QB_U;// 実施日時は10分前を自動セット（深夜0時台でも日付と時刻がずれない）
 {const d=new Date(Date.now()-10*60000);
  document.getElementById('date').value=d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
  document.getElementById('time').value=String(d.getHours()).padStart(2,'0')+':'+String(d.getMinutes()).padStart(2,'0')}
 function render(){const db=QB.load(),cid=QB.childIdFor(u),child=db.family.children[cid];
  const sorted=[...child.helpRequests].sort((a,b)=>b.createdAt-a.createdAt);
  const mk=(h)=>{const c=document.createElement('div');c.className='card';c.textContent=`${h.targetDate} ${h.title} / 希望${h.requestedPoints}pt${h.memo?' / 💬 '+h.memo:''} / ${{pending:'承認待ち',approved:'✅承認',rejected:'❌却下'}[h.approvalStatus]}${h.reviewedByName?'（'+(h.approvalStatus==='approved'?'承認':'却下')+': '+h.reviewedByName+'）':''}`;return c};
  const list=document.getElementById('list');list.replaceChildren();
  const pending=sorted.filter(h=>h.approvalStatus==='pending');
  if(!pending.length)list.innerHTML='<p class="muted">申請中のお手伝いはありません</p>';pending.forEach(h=>{const c=mk(h);
   const b=document.createElement('button');b.className='btn sub';b.textContent='取り下げる';b.style.cssText='margin-left:8px;font-size:11px;padding:2px 8px';
   b.onclick=()=>{if(!confirm('「'+h.title+'」の申請を取り下げますか？'))return;
     const d2=QB.load(),ch=d2.family.children[cid];
     const cur=ch.helpRequests.find(x=>x.id===h.id);
     if(!cur||cur.approvalStatus!=='pending'){QB_toast('すでに承認・却下済みのため取り下げできません');render();return}
     ch.helpRequests=ch.helpRequests.filter(x=>x.id!==h.id);
     QB.save(d2);QB_toast('申請を取り下げました');render()};
   c.appendChild(b);list.appendChild(c)});
  const hist=document.getElementById('history');hist.replaceChildren();
  sorted.filter(h=>h.approvalStatus!=='pending').slice(0,10).forEach(h=>hist.appendChild(mk(h)))}
 document.getElementById('send').onclick=()=>{const t=document.getElementById('title').value.trim(),p=parseInt(document.getElementById('points').value);
  const errs={'err-title':!t?'内容を入力してください':t.length>40?'40文字以内にしてください':'',
    'err-date':!document.getElementById('date').value?'実施日を選んでください':'',
    'err-points':!(p>=1&&p<=500)?'1〜500の整数で入力してください':'',
    'err-memo':document.getElementById('memo').value.length>100?'100文字以内にしてください':''};
  let bad=false;for(const[id,msg]of Object.entries(errs)){document.getElementById(id).textContent=msg;if(msg)bad=true}
  if(bad)return;
  const db=QB.load(),cid=QB.childIdFor(u);db.family.children[cid].helpRequests.unshift({id:QB.uid(),title:t,targetDate:document.getElementById('date').value,scheduledTime:document.getElementById('time').value,requestedPoints:p,approvedPoints:null,approvalStatus:'pending',reviewedByUid:null,reviewedByName:null,memo:document.getElementById('memo').value.slice(0,100),createdAt:Date.now(),reviewedAt:null});QB.save(db);document.getElementById('title').value='';document.getElementById('memo').value='';document.getElementById('points').value=30;
  const sb=document.getElementById('success');sb.textContent='✅ 申請できました！親の承認を待ってね。申請中の欄に入っています。';sb.style.display='block';
  QB_toast('✅ 申請できました');render();window.scrollTo({top:0,behavior:'smooth'});showHelpFx()};
 function showHelpFx(){const kinds=[
   {icon:'🌟',title:'すごい！よくがんばったね！',bg:'radial-gradient(circle,rgba(254,249,195,.95),rgba(245,158,11,.88))'},
   {icon:'🎉',title:'お手伝いありがとう！',bg:'radial-gradient(circle,rgba(252,231,243,.95),rgba(236,72,153,.85))'},
   {icon:'💪',title:'頼もしい冒険者だ！',bg:'radial-gradient(circle,rgba(219,234,254,.95),rgba(59,130,246,.85))'},
   {icon:'🌈',title:'家族が助かってるよ！',bg:'radial-gradient(circle,rgba(220,252,231,.95),rgba(34,197,94,.85))'},
   {icon:'🏅',title:'今日のヒーローは君だ！',bg:'radial-gradient(circle,rgba(237,233,254,.95),rgba(139,92,246,.85))'}];
  const k=kinds[Math.floor(Math.random()*kinds.length)];
  const ov=document.createElement('div');ov.className='fx-overlay';ov.style.background=k.bg;
  let conf='';const colors=['#EF4444','#F59E0B','#22C55E','#3B82F6','#EC4899'];
  for(let i=0;i<50;i++)conf+=`<span class="confetti" style="left:${Math.random()*100}%;background:${colors[i%5]};animation-delay:${Math.random()*0.7}s"></span>`;
  ov.innerHTML=conf+`<div style="position:relative"><div class="big">${k.icon}</div><h2>${k.title}</h2><p>申請を受け付けたよ。親の承認を待ってね！</p><button class="btn">やったー！</button></div>`;
  ov.querySelector('button').onclick=()=>ov.remove();document.body.appendChild(ov);setTimeout(()=>ov.remove(),6000)}
 render()}
