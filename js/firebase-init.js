// 本番接続用初期化（モジュラーSDK + 永続ローカルキャッシュ）。DEMO_MODE時は読み込まない。
window.QB_initFirebase=async function(){
 if(window.QB_DEMO_MODE)return{mode:'demo'};
 const{initializeApp}=await import('https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js');
 const{initializeFirestore,persistentLocalCache,persistentMultipleTabManager}=await import('https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js');
 const{getAuth}=await import('https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js');
 const app=initializeApp(window.QB_FIREBASE_CONFIG);
 const db=initializeFirestore(app,{localCache:persistentLocalCache({tabManager:persistentMultipleTabManager()})});
 return{mode:'firebase',app,db,auth:getAuth(app)};
};
