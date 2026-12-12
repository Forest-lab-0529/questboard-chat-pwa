const u=QB.guard(false);if(u){const U=QB_U;document.getElementById('date').value=U.today();
 function render(){const db=QB.load(),cid=QB.childIdFor(u),child=db.family.children[cid];const list=document.getElementById('list');list.replaceChildren();
  [...child.helpRequests].sort((a,b)=>b.createdAt-a.createdAt).forEach(h=>{const c=document.createElement('div');c.className='card';c.textContent=`${h.targetDate} ${h.title} / 希望${h.requestedPoints}pt / ${{pending:'承認待ち',approved:'✅承認',rejected:'❌却下'}[h.approvalStatus]}${h.reviewedByName?'（'+(h.approvalStatus==='approved'?'承認':'却下')+': '+h.reviewedByName+'）':''}`;list.appendChild(c)})}
 document.getElementById('send').onclick=()=>{const t=document.getElementById('title').value.trim(),p=parseInt(document.getElementById('points').value),err=document.getElementById('err');
  if(!t||t.length>40||!(p>=1&&p<=500)){err.textContent='ERR-002: 内容1〜40文字、ポイントは1〜500の整数です';return}
  const db=QB.load(),cid=QB.childIdFor(u);db.family.children[cid].helpRequests.unshift({id:QB.uid(),title:t,targetDate:document.getElementById('date').value,scheduledTime:document.getElementById('time').value,requestedPoints:p,approvedPoints:null,approvalStatus:'pending',reviewedByUid:null,reviewedByName:null,memo:document.getElementById('memo').value.slice(0,100),createdAt:Date.now(),reviewedAt:null});QB.save(db);QB_toast('申請しました');render()};
 render()}
