const u=QB.guard(false);if(u){const db=QB.load(),me=db.users[u.uid];
 document.getElementById('name').value=(window.QB_name?QB_name(me,db):me.displayName)||'';const col=document.getElementById('color');if(col)col.value=me.avatarColor||'#3B82F6';
 const cur=document.getElementById('cur');if(cur)cur.appendChild(QB_avatar(me,72));
 let photoData=me.photoURL||'';
 const photo=document.getElementById('photo');
 photo.onchange=()=>{const f=photo.files[0];if(!f)return;const img=new Image();img.onload=()=>{const c=document.createElement('canvas');c.width=c.height=128;const x=c.getContext('2d');const s=Math.min(img.width,img.height);x.drawImage(img,(img.width-s)/2,(img.height-s)/2,s,s,0,0,128,128);photoData=c.toDataURL('image/jpeg',.82);QB_toast('画像を読み込みました')};img.src=URL.createObjectURL(f)};
 const del=document.getElementById('delphoto');if(del)del.onclick=()=>{photoData='';QB_toast('保存すると画像が削除されます')};
 document.getElementById('save').onclick=()=>{const name=document.getElementById('name').value.trim();if(!name||name.length>20){alert('ERR-002: ニックネームは1〜20文字です');return}
  const d=QB.load(),usr=d.users[u.uid];usr.displayName=name;usr.avatarColor=col.value;usr.photoURL=photoData;usr.updatedAt=Date.now();
  const ch=d.family.children[QB.childIdFor(u)];if(ch&&u.role==='member'){ch.displayName=name;ch.avatarColor=col.value;ch.photoURL=photoData;ch.updatedAt=Date.now()}
  QB.save(d);QB_toast('プロフィールを保存しました')};
 const jobbox=document.getElementById('jobbox');
 if(jobbox){
   const renderJobs=()=>{
     const d=QB.load();const cid=QB.childIdFor(u);const ch=d.family.children[cid];
     jobbox.replaceChildren();
     if(!ch){jobbox.innerHTML='<p class="muted">子どものプロフィールがありません</p>';return}
     const cur=ch.currentJob||'adventurer';
     const proxy=u.role==='admin'; // 代行時はジョブ（称号）を変更できない
     if(proxy){const n=document.createElement('p');n.className='muted';n.textContent='※代行中はジョブを変更できません';jobbox.appendChild(n)}
     for(const[key,job]of Object.entries(QB_U.JOBS)){
       const exp=(key===cur)?ch.totalExp:((ch.jobExp||{})[key]||0);
       const lv=QB_U.levelOf(exp,key,db.family.jobTitles);
       const b=document.createElement('button');
       b.className='btn '+(key===cur?'':'sub');
       b.style.cssText='width:100%;margin:4px 0;text-align:left';
       b.textContent=job.icon+' '+job.label+'　Lv.'+lv.level+' '+lv.title+'（EXP '+exp+'）'+(key===cur?'　← いまのジョブ':'');
       b.disabled=proxy;if(proxy)b.style.opacity='.55';
       b.onclick=()=>{if(proxy)return;QB.switchJob(cid,key);QB_toast(job.label+'に切り替えました');renderJobs()};
       jobbox.appendChild(b);
     }
   };
   renderJobs();
 }
 const lo=document.getElementById('logout');if(lo)lo.onclick=async()=>{QB.logout();if(window.QB_firebaseLogout)await QB_firebaseLogout();location.href='index.html'};
 const nt=document.getElementById('notify');if(nt)nt.onclick=async()=>{const ns=document.getElementById('nstat');if(!('Notification' in window)){ns.textContent='ERR-005: このブラウザは通知非対応です。ホーム画面に追加すると受け取れる場合があります';return}const r=await Notification.requestPermission();ns.textContent='通知: '+r};
}
