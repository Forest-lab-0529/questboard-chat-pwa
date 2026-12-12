const u=QB.guard(false);if(u){const roomId=new URLSearchParams(location.search).get('roomId');
 let readTimer=null;
 function markRead(){clearTimeout(readTimer);readTimer=setTimeout(()=>{const db=QB.load(),r=db.rooms.find(x=>x.id===roomId);if(!r)return;if((r.readStatus[u.uid]||0)>=r.lastMessageAt)return;r.readStatus[u.uid]=Date.now();QB.save(db)},3000)}
 function flushRead(){const db=QB.load(),r=db.rooms.find(x=>x.id===roomId);if(r&&(r.readStatus[u.uid]||0)<r.lastMessageAt){r.readStatus[u.uid]=Date.now();QB.save(db)}}
 document.addEventListener('visibilitychange',()=>{if(document.hidden)flushRead()});window.addEventListener('beforeunload',flushRead);
 function render(){const db=QB.load(),r=db.rooms.find(x=>x.id===roomId);if(!r||!r.memberIds.includes(u.uid)){alert('ERR-003');location.href='rooms.html';return}
  const box=document.getElementById('msgs');box.replaceChildren();
  r.messages.slice(-20).forEach(m=>{const d=document.createElement('div');d.className='msg'+(m.senderId===u.uid?' me':'');d.appendChild(QB_avatar(db.users[m.senderId]||{displayName:m.senderName,avatarColor:m.senderColor,photoURL:m.senderPhotoURL},32));const b=document.createElement('div');b.className='bubble';b.textContent=m.content;const n=document.createElement('div');n.className='muted';n.textContent=m.senderName+' '+new Date(m.createdAt).toLocaleTimeString('ja-JP');const wrap=document.createElement('div');wrap.append(n,b);d.appendChild(wrap);box.appendChild(d)});
  box.scrollTop=box.scrollHeight;markRead()}
 document.getElementById('send').onclick=()=>{const t=document.getElementById('text').value.trim();if(!t||t.length>1000){alert('ERR-002: 1〜1000文字');return}
  const db=QB.load(),r=db.rooms.find(x=>x.id===roomId);r.messages.push({id:QB.uid(),senderId:u.uid,senderName:u.displayName,senderColor:u.avatarColor,senderPhotoURL:u.photoURL||'',content:t,createdAt:Date.now()});
  r.lastMessageText=t.slice(0,50);r.lastMessageAt=Date.now();r.readStatus[u.uid]=Date.now();QB.save(db);document.getElementById('text').value='';render()};
 setInterval(render,3000);render()}
