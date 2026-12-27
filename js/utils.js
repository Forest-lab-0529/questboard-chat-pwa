(function(g){
 const pad=n=>String(n).padStart(2,'0');
 function fmtDate(d){return d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate())}
 function today(){return fmtDate(new Date())}
 function addDays(s,n){const d=new Date(s+'T00:00:00');d.setDate(d.getDate()+n);return fmtDate(d)}
 function periodKey(dateStr){const d=new Date(dateStr+'T00:00:00');const p=d.getDate()<=14?'P1':'P2';return d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+p}
 function periodRange(dateStr){const d=new Date(dateStr+'T00:00:00');const y=d.getFullYear(),m=d.getMonth();if(d.getDate()<=14)return{start:fmtDate(new Date(y,m,1)),end:fmtDate(new Date(y,m,14)),next:fmtDate(new Date(y,m,15))};const last=new Date(y,m+1,0);return{start:fmtDate(new Date(y,m,15)),end:fmtDate(last),next:fmtDate(new Date(y,m+1,1))}}
 function monsterIndexForPeriod(pk,count){let h=0;for(const c of pk)h=(h*31+c.charCodeAt(0))>>>0;return count?h%count:0}
 const JOBS={
  adventurer:{label:'冒険者',icon:'⚔️',titles:['見習い冒険者','半人前の冒険者','駆け出し冒険者','一人前の冒険者','期待の冒険者']},
  ninja:{label:'忍者',icon:'🥷',titles:['隠れんぼ上手','手裏剣上手','忍びの卵','忍法使い','忍者']},
  mage:{label:'魔法使い',icon:'🪄',titles:['見習い','呪文を暗記','火起こし名人','半人前','魔法使い']},
  doctor:{label:'ドクター',icon:'🩺',titles:['絆創膏使い','包帯巻き上手','ドクターの卵','研修医','ドクター']},
  foodie:{label:'食いしん坊',icon:'🍙',titles:['ちょい食べ','食いしん坊','大食らい','なんでも吸込む','カービィ']}
 };
 function levelOf(totalExp,job,custom){const lv=Math.floor(totalExp/200)+1;const cur=totalExp%200;
   const titles=(custom&&custom[job]&&custom[job].length)?custom[job]:(JOBS[job]||JOBS.adventurer).titles;
   return{level:lv,cur,need:200,title:titles[Math.min(titles.length-1,Math.floor((lv-1)/20))]}}
 function boostedExp(base,percent){return Math.ceil(base*(1+percent/100))}
 function canChildEdit(dateStr){const t=today();return dateStr>=addDays(t,-1)&&dateStr<=addDays(t,1)}
 function overlaps(a,b){return a.start<b.end&&b.start<a.end}
 // SCR-003: 重なる予定をグループ化し最大3件まで横等分、4件目以降は未定エリアへ
 function layoutSchedule(items){const timed=items.filter(i=>i.scheduledTime),untimed=items.filter(i=>!i.scheduledTime);const placed=[];
   const sorted=[...timed].sort((a,b)=>a.scheduledTime.localeCompare(b.scheduledTime)||((a.scheduledEndTime||'').localeCompare(b.scheduledEndTime||'')));
   // 列を再利用する: 終わった列には次の予定を入れる（長い予定が短い予定を押し出さない）
   const laneEnds=[];
   for(const it of sorted){
     const s=it.scheduledTime,e=(it.scheduledEndTime&&it.scheduledEndTime>s)?it.scheduledEndTime:addMinutes(s,30);
     let col=laneEnds.findIndex(end=>end<=s);
     if(col<0){col=laneEnds.length;laneEnds.push(e)}else laneEnds[col]=e;
     placed.push({...it,col,cols:0});
   }
   const cols=Math.max(1,laneEnds.length);
   placed.forEach(p=>p.cols=cols);
   return{placed,untimed}}
 function addMinutes(hm,m){const[a,b]=hm.split(':').map(Number);const d=new Date(2000,0,1,a,b+m);return pad(d.getHours())+':'+pad(d.getMinutes())}
 function esc(s){const d=document.createElement('div');d.textContent=s??'';return d.innerHTML}
 function toMinutes(hm){const[a,b]=hm.split(':').map(Number);return a*60+b}
 const api={fmtDate,today,addDays,periodKey,periodRange,monsterIndexForPeriod,levelOf,JOBS,boostedExp,canChildEdit,layoutSchedule,esc,pad,toMinutes,addMinutes};
 g.QB_U=api; if(typeof module!=='undefined')module.exports=api;
})(typeof window!=='undefined'?window:globalThis);
