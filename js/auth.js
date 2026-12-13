document.getElementById('login').onclick=async()=>{
 const e=document.getElementById('email').value.trim(),p=document.getElementById('pw').value,err=document.getElementById('err');
 err.textContent='';
 if(!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e)){err.textContent='ERR-002: メール形式が正しくありません';return}
 if(!p||p.length<6){err.textContent='ERR-002: パスワードは6文字以上にしてください（初回ログイン時にそのパスワードで登録されます）';return}
 let u=null;
 try{u=QB.login(e,p)}catch(ex){u=null}
 try{
   const r=await QB_firebaseLogin(e.toLowerCase(),p);
   if(r.mode==='demo')err.textContent='※Firebase未接続のためデモ動作です';
   // 初めての端末では招待リストがまだ同期されていないため、同期後に再判定する
   if(!u)u=QB.login(e,p);
 }catch(ex){
   if(!u&&ex.message&&ex.message.startsWith('ERR-001')){err.textContent=ex.message;QB.logout();return}
   if(ex.code==='auth/operation-not-allowed'||ex.code==='auth/configuration-not-found'){
     err.textContent='※Firebaseのメール/パスワード認証が未有効化のため、デモ動作で入ります。管理者はコンソールで有効化してください';
     await new Promise(r=>setTimeout(r,1600));
   }else{err.textContent='Firebaseログイン失敗: '+(ex.message||ex.code);QB.logout();return}
 }
 location.href=u.displayName?'quest.html':'setup.html';
};
if('serviceWorker' in navigator)navigator.serviceWorker.register('sw.js').catch(()=>{});
