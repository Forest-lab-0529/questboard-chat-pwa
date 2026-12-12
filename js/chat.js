const u=QB.guard(false);if(u){const roomId=new URLSearchParams(location.search).get('roomId');
 let readTimer=null;
 function markRead(){clearTimeout(readTimer);readTimer=setTimeout(()=>{const db=QB.load(),r=db.rooms.find(x=>x.id===roomId);if(!r)return;if((r.readStatus[u.uid]||0)>=r.lastMessageAt)return;r.readStatus[u.uid]=Date.now();QB.save(db)},3000)}
 function flushRead(){const db=QB.load(),r=db.rooms.find(x=>x.id===roomId);if(r&&(r.readStatus[u.uid]||0)<r.lastMessageAt){r.readStatus[u.uid]=Date.now();QB.save(db)}}
 document.addEventListener('visibilitychange',()=>{if(document.hidden)flushRead()});window.addEventListener('beforeunload',flushRead);
 function render(){const db=QB.load(),r=db.rooms.find(x=>x.id===roomId);if(!r||!r.memberIds.includes(u.uid)){alert('ERR-003');location.href='rooms.html';return}
  const box=document.getElementById('msgs');box.replaceChildren();
  const hm=ts=>{const d=new Date(ts);return d.getHours()+':'+String(d.getMinutes()).padStart(2,'0')};
  r.messages.slice(-20).forEach(m=>{const mine=m.senderId===u.uid;const d=document.createElement('div');d.className='msg'+(mine?' me':'');
   if(!mine)d.appendChild(QB_avatar(db.users[m.senderId]||{displayName:m.senderName,avatarColor:m.senderColor,photoURL:m.senderPhotoURL},32));
   const wrap=document.createElement('div');const b=document.createElement('div');b.className='bubble';b.textContent=(m.content||'').trim();
   const n=document.createElement('div');n.className='meta';n.textContent=mine?hm(m.createdAt):m.senderName+' '+hm(m.createdAt);
   wrap.append(b,n);d.appendChild(wrap);box.appendChild(d)});
  box.scrollTop=box.scrollHeight;markRead()}
 const textEl=document.getElementById('text');
 textEl.addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing){e.preventDefault();document.getElementById('send').click()}});
 document.getElementById('send').onclick=()=>{const t=textEl.value.trim();if(!t||t.length>100){alert('ERR-002: 1〜100文字');return}
  const db=QB.load(),r=db.rooms.find(x=>x.id===roomId);r.messages.push({id:QB.uid(),senderId:u.uid,senderName:u.displayName,senderColor:u.avatarColor,senderPhotoURL:u.photoURL||'',content:t,createdAt:Date.now()});
  r.lastMessageText=t.slice(0,50);r.lastMessageAt=Date.now();r.readStatus[u.uid]=Date.now();QB.save(db);document.getElementById('text').value='';render()};
 setInterval(render,3000);render()}
