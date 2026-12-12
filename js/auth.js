document.getElementById('login').onclick=()=>{const e=document.getElementById('email').value,p=document.getElementById('pw').value,err=document.getElementById('err');err.textContent='';
 if(!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e.trim())){err.textContent='ERR-002: メール形式が正しくありません';return}
 try{const u=QB.login(e,p);location.href=u.displayName?'quest.html':'setup.html'}catch(ex){err.textContent=ex.message}};
if('serviceWorker' in navigator)navigator.serviceWorker.register('sw.js').catch(()=>{});
