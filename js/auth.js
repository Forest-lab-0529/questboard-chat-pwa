QB.logout();if(window.QB_firebaseLogout)QB_firebaseLogout(); // ログイン画面では前回セッションを破棄
document.getElementById('login').onclick=async()=>{
 const e=document.getElementById('email').value.trim(),p=document.getElementById('pw').value,err=document.getElementById('err');
 err.textContent='';
 const btn=document.getElementById('login');
 const setLoading=on=>{btn.disabled=on;btn.innerHTML=on?'<span class="spinner"></span>ログイン中…':'ログイン'};
 if(!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e)){err.textContent='ERR-002: メール形式が正しくありません';return}
 if(!p||p.length<6){err.textContent='ERR-002: パスワードは6文字以上にしてください（初回ログイン時にそのパスワードで登録されます）';return}
 setLoading(true);
 let u=null;
 try{u=QB.login(e,p,false)}catch(ex){u=null} // 同期前はadmin自動作成しない(子どもの端末がadmin化する事故防止)
 try{
   const r=await QB_firebaseLogin(e.toLowerCase(),p);
   if(r.mode==='demo')err.textContent='※Firebase未接続のためデモ動作です';
   // 同期後の招待リストで必ず再判定する(権限・ニックネーム・セッションを正に揃える)。
   // admin自動作成はここだけ許可: 同期済みでadmin不在=初回セットアップ/ロックアウト復旧のときのみ発動する
   try{u=QB.login(e,p,true)}catch(ex){err.textContent=ex.message;QB.logout();setLoading(false);return}
 }catch(ex){
   if(!u&&ex.message&&ex.message.startsWith('ERR-001')){err.textContent=ex.message;QB.logout();setLoading(false);return}
   if(ex.code==='auth/operation-not-allowed'||ex.code==='auth/configuration-not-found'){
     err.textContent='※Firebaseのメール/パスワード認証が未有効化のため、デモ動作で入ります。管理者はコンソールで有効化してください';
     try{u=QB.login(e,p,true)}catch(ex2){err.textContent=ex2.message;QB.logout();setLoading(false);return}
     await new Promise(r=>setTimeout(r,1600));
   }else{err.textContent='Firebaseログイン失敗: '+(ex.message||ex.code);QB.logout();setLoading(false);return}
 }
 const qp=new URLSearchParams(location.search);
 location.href=(qp.get('quiz')==='1'&&u.displayName)?'quiz.html?'+qp.toString():(u.displayName?'quest.html':'setup.html');
};
if('serviceWorker' in navigator)navigator.serviceWorker.register('sw.js').catch(()=>{});
