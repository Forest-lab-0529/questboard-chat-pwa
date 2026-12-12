(function(){const u=window.QB.me();if(!u)return;
 const page=document.body.dataset.page;
 const items=[['help.html','🤝','お手伝い'],['shop.html','🎁','ショップ'],['quest.html','⚔️','クエスト','center'],['rooms.html','💬','チャット']];
 if(u.role==='admin')items.push(['parent.html','🛡️','親管理']);
 items.push(['mypage.html','👤','マイページ']);
 const nav=document.createElement('nav');nav.className='bottom';
 let pending=0;if(u.role==='admin'){const db=window.QB.load();for(const ch of Object.values(db.family.children)){pending+=ch.rewardOrders.filter(o=>o.status==='pending').length;pending+=ch.helpRequests.filter(x=>x.approvalStatus==='pending').length}}
 nav.innerHTML=items.map(([h,i,t,c])=>`<a href="${h}" class="${c||''} ${page===h?'active':''}">${c?`<span class="orb">${i}</span>${t}`:`${i}<br>${t}`}${h==='parent.html'&&pending?'<span class="navbadge">!</span>':''}</a>`).join('');
 document.body.appendChild(nav);
 window.QB_toast=function(msg){let t=document.getElementById('toast');if(!t){t=document.createElement('div');t.id='toast';t.className='toast';document.body.appendChild(t)}t.textContent=msg;t.style.display='block';setTimeout(()=>t.style.display='none',3200)};
 window.QB_avatar=function(user,size){const d=document.createElement('div');d.className='avatar';d.style.background=user.avatarColor||'#888';d.style.width=d.style.height=(size||64)+'px';if(user.photoURL){const img=document.createElement('img');img.src=user.photoURL;d.appendChild(img)}else d.textContent=(user.displayName||'?').slice(0,1);return d};
})();
