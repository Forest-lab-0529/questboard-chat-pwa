/* 五教科クイズ連携: 全問正解の申請を受け付けるページ。
   クイズ側から index.html?quiz=1&subject=..&score=15&total=15&date=..&nonce=..
   で遷移してきて、ログイン後にここへ来る。申請を登録したらクイズへ戻る。
   申請した時点で自動承認され、その場でポイントが入る。
   親管理画面では履歴確認と却下（取消）ができる。
   上限: 1教科につき1日2回まで（承認済みで数える。却下は数えない）。 */
(function(){
 const u=QB.guard(false);if(!u)return;
 const SUBJECTS={kokugo:'国語',sansu:'算数',rika:'理科',shakai:'社会',eigo:'英語',pref:'都道府県',kanyoku:'慣用句・四字熟語',flash:'フラッシュ暗算'};
 const POINTS=30,DAILY_LIMIT=2;
 const QUIZ_URL='https://forest-lab-0529.github.io/todofuken-quiz/';
 const q=new URLSearchParams(location.search);
 const subject=q.get('subject'),score=parseInt(q.get('score')),total=parseInt(q.get('total'));
 const nonce=(q.get('nonce')||'').trim();
 let date=q.get('date')||'';
 const today=QB_U.today();
 // 日付は当日か前日だけ受け付ける（深夜またぎ対策）。それ以外は当日に寄せる
 if(!/^\d{4}-\d{2}-\d{2}$/.test(date)||(date!==today&&date!==QB_U.addDays(today,-1)))date=today;
 const body=document.getElementById('claimbody');
 const backUrl=claimed=>QUIZ_URL+(claimed&&nonce?'?claimed='+encodeURIComponent(nonce):'');
 function show(html){body.innerHTML=html}
 function backButton(label,claimed){
   const b=document.createElement('button');b.className='btn sub';b.style.width='100%';
   b.textContent=label;b.onclick=()=>{location.href=backUrl(claimed)};body.appendChild(b);return b;
 }
 const need=subject==='flash'?10:15;
 if(!SUBJECTS[subject]||score!==need||total!==need||!/^[A-Za-z0-9-]{8,64}$/.test(nonce)){
   show('<p>申請できるのは、クイズで<b>15問全問正解</b>したときか、フラッシュ暗算を<b>累計10回クリア</b>したときだけだよ。</p>');
   backButton('クイズに戻る',false);return;
 }
 const db=QB.load(),cid=QB.childIdFor(u),child=db.family.children[cid];
 if(!child){show('<p>子どもプロフィールが見つかりません。親に聞いてね。</p>');backButton('クイズに戻る',false);return}
 child.quizClaims=child.quizClaims||[];
 const label=SUBJECTS[subject];
 const achieve=subject==='flash'?'10回クリア':'全問正解';
 const existing=child.quizClaims.find(c=>c.id===nonce);
 if(existing){
   show('<p>✅ この'+achieve+'は、もう申請済みだよ（'+QB_U.esc(label)+'）。<br>'+(existing.status==='rejected'?'この申請は却下されているよ。':POINTS+'pt 入っているよ！')+'</p>');
   backButton('クイズに戻る',true);return;
 }
 const used=child.quizClaims.filter(c=>c.subject===subject&&c.date===date&&c.status!=='rejected').length;
 if(used>=DAILY_LIMIT){
   show('<p>🎓 <b>'+QB_U.esc(label)+'</b> は、今日もう'+DAILY_LIMIT+'回申請済みだよ。<br>上限は1教科につき1日'+DAILY_LIMIT+'回まで。明日また挑戦してね！</p>');
   backButton('クイズに戻る',false);return;
 }
 show('<p style="font-size:18px">🎉 <b>'+QB_U.esc(child.displayName)+'</b>、<b>'+QB_U.esc(label)+'</b> で全問正解！</p>'+
   '<p>申請すると、自動で <b>'+POINTS+'pt</b>（EXP・モンスターへのダメージも同数）が入るよ。<br>'+
   '今日の'+QB_U.esc(label)+'の申請は '+used+' / '+DAILY_LIMIT+' 回だよ。</p>');
 const send=document.createElement('button');send.className='btn';send.style.width='100%';
 send.textContent='申請する（'+POINTS+'pt）';
 send.onclick=async()=>{
   send.disabled=true;send.textContent='申請中…';
   // 押した時点の最新DBで再確認（二重申請・上限超過防止）
   const db2=QB.load(),ch2=db2.family.children[cid];
   ch2.quizClaims=ch2.quizClaims||[];
   if(ch2.quizClaims.some(c=>c.id===nonce)){location.href=backUrl(true);return}
   const used2=ch2.quizClaims.filter(c=>c.subject===subject&&c.date===date&&c.status!=='rejected').length;
   if(used2>=DAILY_LIMIT){
     show('<p>🎓 <b>'+QB_U.esc(label)+'</b> は、今日もう'+DAILY_LIMIT+'回申請済みだよ。明日また挑戦してね！</p>');
     backButton('クイズに戻る',false);return;
   }
   const claim={id:nonce,subject,subjectLabel:label,date,score,total,
     points:POINTS,status:'pending',createdAt:Date.now(),createdByUid:u.uid};
   ch2.quizClaims.unshift(claim);
   QB.grantQuiz(db2,ch2,claim,u.uid,'自動承認'); // 申請＝自動承認
   QB.save(db2);
   // 同期をできるだけ待ってから戻る（オフライン時は端末保存のまま戻り、復帰時に送られる）
   try{if(window.QB_flushUpload)await Promise.race([QB_flushUpload(),new Promise(r=>setTimeout(r,5000))])}catch(e){}
   show('<p style="font-size:20px">✅ 申請できたよ！</p><p>'+POINTS+'pt 入ったよ。クイズに戻るね…</p>');
   backButton('今すぐクイズに戻る',true);
   setTimeout(()=>{location.href=backUrl(true)},1600);
 };
 body.appendChild(send);
 backButton('申請せずにクイズに戻る',false);
})();
