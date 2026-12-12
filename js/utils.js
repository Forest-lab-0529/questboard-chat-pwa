(function(g){
 const pad=n=>String(n).padStart(2,'0');
 function fmtDate(d){return d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate())}
 function today(){return fmtDate(new Date())}
 function addDays(s,n){const d=new Date(s+'T00:00:00');d.setDate(d.getDate()+n);return fmtDate(d)}
 function periodKey(dateStr){const d=new Date(dateStr+'T00:00:00');const p=d.getDate()<=14?'P1':'P2';return d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+p}
 function periodRange(dateStr){const d=new Date(dateStr+'T00:00:00');const y=d.getFullYear(),m=d.getMonth();if(d.getDate()<=14)return{start:fmtDate(new Date(y,m,1)),end:fmtDate(new Date(y,m,14)),next:fmtDate(new Date(y,m,15))};const last=new Date(y,m+1,0);return{start:fmtDate(new Date(y,m,15)),end:fmtDate(last),next:fmtDate(new Date(y,m+1,1))}}
 function monsterIndexForPeriod(pk,count){let h=0;for(const c of pk)h=(h*31+c.charCodeAt(0))>>>0;return count?h%count:0}
 function levelOf(totalExp){const lv=Math.floor(totalExp/100)+1;const cur=totalExp%100;const titles=['見習い冒険者','駆け出し冒険者','一人前の冒険者','熟練冒険者','ギルドの星','勇者','伝説の勇者'];return{level:lv,cur,need:100,title:titles[Math.min(titles.length-1,Math.floor((lv-1)/3))]}}
 // FUNC-002: 全体20%で抽選。内訳 +10:50% +20:25% +30:12.5% +40:7.5% +50:5%（20%枠内）
 function rollBonusRate(rng){const r=(rng||Math.random)();if(r>=0.20)return 0;const x=r/0.20;if(x<0.50)return 10;if(x<0.75)return 20;if(x<0.875)return 30;if(x<0.95)return 40;return 50}
 function bonusPoints(base,rate){return base+Math.ceil(base*rate/100)}
 function boostedExp(base,percent){return Math.ceil(base*(1+percent/100))}
 function canChildEdit(dateStr){const t=today();return dateStr===t||dateStr===addDays(t,-1)}
 function overlaps(a,b){return a.start<b.end&&b.start<a.end}
 // SCR-003: 重なる予定をグループ化し最大3件まで横等分、4件目以降は未定エリアへ
 function layoutSchedule(items){const timed=items.filter(i=>i.scheduledTime),untimed=items.filter(i=>!i.scheduledTime);const placed=[];const groups=[];
   const sorted=[...timed].sort((a,b)=>a.scheduledTime.localeCompare(b.scheduledTime));
   for(const it of sorted){const s=it.scheduledTime,e=(it.scheduledEndTime&&it.scheduledEndTime>s)?it.scheduledEndTime:addMinutes(s,30);let grp=groups.find(gr=>overlaps({start:gr.start,end:gr.end},{start:s,end:e}));if(!grp){grp={start:s,end:e,items:[]};groups.push(grp)}grp.start=grp.start<s?grp.start:s;grp.end=grp.end>e?grp.end:e;grp.items.push(it)}
   for(const gr of groups){gr.items.forEach((it,i)=>{if(i<3)placed.push({...it,col:i,cols:Math.min(3,gr.items.length)});else untimed.push(it)})}
   return{placed,untimed}}
 function addMinutes(hm,m){const[a,b]=hm.split(':').map(Number);const d=new Date(2000,0,1,a,b+m);return pad(d.getHours())+':'+pad(d.getMinutes())}
 function esc(s){const d=document.createElement('div');d.textContent=s??'';return d.innerHTML}
 function toMinutes(hm){const[a,b]=hm.split(':').map(Number);return a*60+b}
 const api={fmtDate,today,addDays,periodKey,periodRange,monsterIndexForPeriod,levelOf,rollBonusRate,bonusPoints,boostedExp,canChildEdit,layoutSchedule,esc,pad,toMinutes,addMinutes};
 g.QB_U=api; if(typeof module!=='undefined')module.exports=api;
})(typeof window!=='undefined'?window:globalThis);
