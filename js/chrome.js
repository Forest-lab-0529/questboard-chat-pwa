(function(){
 // ヘルパーは最初に定義する（他画面のスクリプトもこれに依存する）
 window.QB_toast=function(msg){let t=document.getElementById('toast');if(!t){t=document.createElement('div');t.id='toast';t.className='toast';document.body.appendChild(t)}t.textContent=msg;t.style.display='block';setTimeout(()=>t.style.display='none',3200)};
 window.QB_avatar=function(user,size){const d=document.createElement('div');d.className='avatar';d.style.background=user.avatarColor||'#888';d.style.width=d.style.height=(size||64)+'px';if(user.photoURL){const img=document.createElement('img');img.src=user.photoURL;d.appendChild(img)}else d.textContent=(user.displayName||'?').slice(0,1);return d};
 window.QB_profile=function(user,db){if(!user)return user;db=db||window.QB.load();
   const allow=db.allowed[user.email];
   const ch=(allow&&allow.childUid&&db.family.children[allow.childUid])||db.family.children[user.uid];
   // 子どもはプロフィール側を正とする（名前・色・画像を統一）
   return ch?{...user,displayName:ch.displayName,avatarColor:ch.avatarColor,photoURL:ch.photoURL}:user};
 window.QB_name=function(user,db){if(!user)return'';db=db||window.QB.load();
   const allow=db.allowed[user.email];
   if(allow&&allow.childUid&&db.family.children[allow.childUid])return db.family.children[allow.childUid].displayName;
   if(db.family.children[user.uid])return db.family.children[user.uid].displayName;
   return user.displayName||''};
 const page=document.body.dataset.page;
 if(page==='index.html')return; // ログイン前はナビ・代行・アイコンを出さない
 const u=window.QB.me();if(!u)return;
 // タイトルバー: ログイン者アイコン＋名前、親は代行対象プルダウン
 const lu=document.getElementById('loginuser');
 if(lu){const prof=window.QB_profile(u);lu.title=prof.displayName;lu.appendChild(window.QB_avatar(prof,30))}
 const ts=document.getElementById('targetsel');
 if(ts&&u.role==='admin'){const db=window.QB.load();const sel=document.createElement('select');sel.title='代行対象の子ども';
   for(const c of Object.values(db.family.children)){const o=document.createElement('option');o.value=c.uid;o.textContent='代行: '+c.displayName;if(c.uid===window.QB.childIdFor(u))o.selected=true;sel.appendChild(o)}
   sel.onchange=()=>{window.QB.setTargetChild(sel.value);location.reload()};ts.appendChild(sel)}
 // 下部ナビ（親管理・チャットの未読/申請バッジ付き）
 const items=[['help.html','🤝','お手伝い'],['shop.html','🎁','ショップ'],['quest.html','⚔️','クエスト','center'],['rooms.html','💬','チャット']];
 if(u.role==='admin')items.push(['parent.html','🛡️','親管理']);
 items.push(['mypage.html','👤','マイページ']);
 const nav=document.createElement('nav');nav.className='bottom';
 let pending=0,unread=0;{const db=window.QB.load();
  if(u.role==='admin')for(const ch of Object.values(db.family.children)){pending+=ch.rewardOrders.filter(o=>o.status==='pending').length;pending+=ch.helpRequests.filter(x=>x.approvalStatus==='pending').length;pending+=(ch.quizClaims||[]).filter(x=>x.status==='pending').length}
  for(const r of db.rooms){const last=r.messages[r.messages.length-1];if(last&&last.senderId!==u.uid&&(+localStorage.getItem('qb_read_'+r.id+'_'+u.uid)||0)<r.lastMessageAt)unread++}}
 nav.innerHTML=items.map(([h,i,t,c])=>`<a href="${h}" class="${c||''} ${page===h?'active':''}">${c?`<span class="orb">${i}</span>${t}`:`<span class="navicon">${i}</span>${t}`}${(h==='parent.html'&&pending)||(h==='rooms.html'&&unread)?'<span class="navbadge">!</span>':''}</a>`).join('');
 document.body.appendChild(nav);
 nav.querySelectorAll('a').forEach(a=>a.addEventListener('click',async e=>{
   if(!localStorage.getItem('qb_dirty')||!window.QB_flushUpload)return;
   e.preventDefault();
   try{await Promise.race([QB_flushUpload(),new Promise(r=>setTimeout(r,5000))])}catch(_){}
   location.href=a.getAttribute('href');
 }));
})();
