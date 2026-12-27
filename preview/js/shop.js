const u=QB.guard(false);if(u){const costPt=(db,r)=>r.costYen!=null?Math.round(r.costYen*(db.family.pointPerYen||10)):r.costPoints;
function render(){const db=QB.load(),cid=QB.childIdFor(u),child=db.family.children[cid];
 document.getElementById('bal').textContent=`🪙 ${child.displayName}: ${child.currentPoints} pt`;
 const rw=document.getElementById('rewards');rw.replaceChildren();
 child.rewards.filter(r=>r.isActive).forEach(r=>{const pt=costPt(db,r);const c=document.createElement('div');c.className='card';c.style.cssText='display:flex;align-items:center;gap:8px';c.innerHTML=`<span style="flex:1"><b>${r.icon} ${QB_U.esc(r.title)}</b> — ${pt.toLocaleString()}pt</span>`;const b=document.createElement('button');b.className='btn';b.textContent='購入する';b.disabled=child.currentPoints<pt;b.onclick=()=>buy(r.id);c.appendChild(b);rw.appendChild(c)});
 const od=document.getElementById('orders');od.replaceChildren();if(!child.rewardOrders.some(o=>o.status==='pending'))od.innerHTML='<p class="muted">申請中の交換はありません</p>';
 child.rewardOrders.filter(o=>o.status==='pending').forEach(o=>{const c=document.createElement('div');c.className='card';c.textContent=`${o.rewardIcon} ${o.rewardTitle}（${o.costPoints}pt）: ${{pending:'未交換',redeemed:'交換済み',returned:'差し戻し'}[o.status]}${o.handledByName?' / 対応: '+o.handledByName:''}`;od.appendChild(c)});
 const hs=document.getElementById('history');hs.replaceChildren();
 const hist=[...child.rewardOrders].sort((a,b)=>(b.createdAt||0)-(a.createdAt||0)).slice(0,30);
 if(!hist.length)hs.innerHTML='<p class="muted">交換履歴はまだありません</p>';
 hist.forEach(o=>{const c=document.createElement('div');c.className='card';
  const dt=o.createdAt?new Date(o.createdAt).toLocaleString('ja-JP',{month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit'}):'';
  c.textContent=`${dt} ${o.rewardIcon||''} ${o.rewardTitle}（${o.costPoints}pt）: ${{pending:'未交換',redeemed:'交換済み',returned:'差し戻し'}[o.status]||o.status}${o.handledByName?' / 対応: '+o.handledByName:''}`;
  hs.appendChild(c)});
 const lg=document.getElementById('ledgers');lg.replaceChildren();
 child.pointLedgers.slice(0,20).forEach(l=>{const c=document.createElement('div');c.className='card';c.textContent=`${new Date(l.createdAt).toLocaleString('ja-JP')} ${l.description} ${l.deltaPoints>=0?'+':''}${l.deltaPoints}pt ${l.deltaExp?('/ EXP '+(l.deltaExp>=0?'+':'')+l.deltaExp):''}`;lg.appendChild(c)})}
 function buy(id){const db=QB.load(),cid=QB.childIdFor(u),child=db.family.children[cid],r=child.rewards.find(x=>x.id===id);const pt=costPt(db,r);if(!confirm(`${r.icon} ${r.title} を ${pt.toLocaleString()}pt で購入してよいですか？`))return;
  if(child.currentPoints<pt){alert('ERR-002: ポイントが足りません');return}
  child.currentPoints-=pt;child.rewardOrders.unshift({id:QB.uid(),rewardId:r.id,rewardTitle:r.title,rewardIcon:r.icon,costPoints:pt,costYen:r.costYen,status:'pending',handledByUid:null,handledByName:null,returnReason:'',createdAt:Date.now(),updatedAt:Date.now()});
  QB.ledger(child,'reward','ご褒美購入: '+r.title,-pt,0);QB.save(db);render();
  const ov=document.createElement('div');ov.className='fx-overlay';ov.style.background='radial-gradient(circle,rgba(254,249,195,.94),rgba(245,158,11,.85))';
  ov.innerHTML=`<div><div class="big">${r.icon}</div><h2>ご褒美ゲット！</h2><p>${QB_U.esc(r.title)} を購入したよ！<br>親に知らせたから、交換してもらってね。</p><button class="btn">やったー！</button></div>`;
  ov.querySelector('button').onclick=()=>ov.remove();document.body.appendChild(ov);setTimeout(()=>ov.remove(),6000)}
 render()}
