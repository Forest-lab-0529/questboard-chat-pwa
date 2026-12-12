const u=QB.guard(false);if(u){const U=QB_U;document.getElementById('date').value=U.today();
 function render(){const db=QB.load(),cid=QB.childIdFor(u),child=db.family.children[cid];
  const sorted=[...child.helpRequests].sort((a,b)=>b.createdAt-a.createdAt);
  const mk=(h)=>{const c=document.createElement('div');c.className='card';c.textContent=`${h.targetDate} ${h.title} / 希望${h.requestedPoints}pt / ${{pending:'承認待ち',approved:'✅承認',rejected:'❌却下'}[h.approvalStatus]}${h.reviewedByName?'（'+(h.approvalStatus==='approved'?'承認':'却下')+': '+h.reviewedByName+'）':''}`;return c};
  const list=document.getElementById('list');list.replaceChildren();
  const pending=sorted.filter(h=>h.approvalStatus==='pending');
  if(!pending.length)list.innerHTML='<p class="muted">申請中のお手伝いはありません</p>';pending.forEach(h=>list.appendChild(mk(h)));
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
  QB_toast('✅ 申請できました');render();window.scrollTo({top:0,behavior:'smooth'})};
 render()}
