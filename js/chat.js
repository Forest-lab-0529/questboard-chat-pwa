const u=QB.guard(false);if(u){const roomId=new URLSearchParams(location.search).get('roomId');
 let readTimer=null;
 const readKey='qb_read_'+roomId+'_'+u.uid;
 function markRead(){clearTimeout(readTimer);readTimer=setTimeout(()=>localStorage.setItem(readKey,Date.now()),3000)} // 既読は端末内のみ（全体保存しない）
 function flushRead(){localStorage.setItem(readKey,Date.now())}
 document.addEventListener('visibilitychange',()=>{if(document.hidden)flushRead()});window.addEventListener('beforeunload',flushRead);
 let firstRender=true,lastSig='';
 function render(){const db=QB.load(),r=db.rooms.find(x=>x.id===roomId);if(!r){alert('ERR-003');location.href='rooms.html';return}
  const nearBottom=firstRender||(window.innerHeight+window.scrollY>=document.body.scrollHeight-120);
  const sig=r.messages.length+':'+(r.messages[r.messages.length-1]?.id||'')+':'+JSON.stringify(Object.values(db.users).map(x=>[x.uid,x.photoURL,x.avatarColor]))+JSON.stringify(Object.values(db.family.children).map(x=>[x.uid,x.photoURL,x.avatarColor]));
  if(!firstRender&&sig===lastSig)return;lastSig=sig;
  const box=document.getElementById('msgs');box.replaceChildren();
  const hm=ts=>{const d=new Date(ts);return d.getHours()+':'+String(d.getMinutes()).padStart(2,'0')};
  r.messages.slice(-20).forEach(m=>{const mine=m.senderId===u.uid||m.senderEmail===u.email||(db.users[m.senderId]&&db.users[m.senderId].email===u.email);const d=document.createElement('div');d.className='msg'+(mine?' me':'');
   if(!mine)d.appendChild(QB_avatar(window.QB_profile(db.users[m.senderId]||db.family.children[m.senderId],db)||{displayName:m.senderName,avatarColor:m.senderColor,photoURL:m.senderPhotoURL},32));
   const wrap=document.createElement('div');const b=document.createElement('div');b.className='bubble';b.textContent=(m.content||'').trim();
   const n=document.createElement('div');n.className='meta';n.textContent=mine?hm(m.createdAt):(window.QB_name(db.users[m.senderId],db)||m.senderName)+' '+hm(m.createdAt);
   wrap.append(b,n);d.appendChild(wrap);box.appendChild(d)});
  // ページ全体がスクロールする作りなので、ウィンドウを一番下へ
  if(nearBottom)requestAnimationFrame(()=>window.scrollTo(0,document.body.scrollHeight));
  firstRender=false;markRead()}
 const textEl=document.getElementById('text');
 /* Enterは改行のみ。送信は送信ボタンのみ */
 document.getElementById('send').onclick=()=>{const t=textEl.value.trim();if(!t||t.length>100){alert('ERR-002: 1〜100文字');return}
  const db=QB.load(),r=db.rooms.find(x=>x.id===roomId);r.messages.push({id:QB.uid(),senderId:u.uid,senderEmail:u.email,senderName:u.displayName,senderColor:u.avatarColor,senderPhotoURL:u.photoURL||'',content:t,createdAt:Date.now()});
  r.lastMessageText=t.slice(0,50);r.lastMessageAt=Date.now();localStorage.setItem(readKey,Date.now());QB.save(db);document.getElementById('text').value='';render()};
 setInterval(render,3000);render()}
