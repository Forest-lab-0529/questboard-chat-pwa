/* クイズ申請ページの単体テスト（Nodeで実行: node tests/quiz-claim.test.js） */
const fs=require('fs'),assert=require('assert');
const src=fs.readFileSync(require('path').join(__dirname,'..','js','quiz-claim.js'),'utf8');
function run(search,claims){
  const db={family:{children:{c1:{uid:'c1',displayName:'あに',quizClaims:claims}}}};
  const buttons=[];
  const body={innerHTML:'',children:[],appendChild(b){this.children.push(b);buttons.push(b)}};
  global.document={getElementById:()=>body,createElement:()=>({style:{},textContent:'',className:'',onclick:null,disabled:false})};
  global.location={search,href:''};
  global.window={};
  global.QB_U={today:()=>'2026-12-29',addDays:(s,n)=>'2026-12-28',esc:s=>String(s)};
  global.QB={guard:()=>({uid:'c1',email:'kid@example.com',role:'member'}),
    load:()=>JSON.parse(JSON.stringify(db)),save:d=>{db.family=d.family},
    childIdFor:()=>'c1',
    grantQuiz:(db2,ch,c,byUid,byName)=>{c.status='approved';c.reviewedByName=byName;ch.currentPoints=(ch.currentPoints||0)+c.points}};
  eval(src);
  return {db,body,buttons};
}
const base='?quiz=1&subject=kokugo&score=15&total=15&date=2026-12-29&nonce=nonce-12345678';
// 1. 全問正解で申請できる
(async()=>{
  let r=run(base,[]);
  assert.ok(r.body.innerHTML.includes('全問正解'));
  const send=r.buttons.find(b=>b.textContent.includes('申請する'));
  assert.ok(send,'send button');
  await send.onclick();
  assert.strictEqual(r.db.family.children.c1.quizClaims.length,1);
  assert.strictEqual(r.db.family.children.c1.quizClaims[0].status,'approved'); // 自動承認
  assert.strictEqual(r.db.family.children.c1.currentPoints,30);
  assert.strictEqual(r.db.family.children.c1.quizClaims[0].points,30);
  console.log('ok - perfect score can claim');
  // 2. 同じnonceは二重申請できない
  r=run(base,[{id:'nonce-12345678',subject:'kokugo',date:'2026-12-29',status:'pending'}]);
  assert.ok(r.body.innerHTML.includes('申請済み'));
  assert.ok(!r.buttons.find(b=>b.textContent.includes('申請する（')));
  console.log('ok - duplicate nonce blocked');
  // 3. 1日2回上限（却下は数えない）
  const two=[{id:'a1',subject:'kokugo',date:'2026-12-29',status:'pending'},
             {id:'a2',subject:'kokugo',date:'2026-12-29',status:'approved'}];
  r=run(base,two);
  assert.ok(r.body.innerHTML.includes('2回申請済み'));
  console.log('ok - daily limit 2');
  r=run(base,[two[0],{id:'a2',subject:'kokugo',date:'2026-12-29',status:'rejected'}]);
  assert.ok(r.buttons.find(b=>b.textContent.includes('申請する（')),'rejected does not count');
  console.log('ok - rejected does not count toward limit');
  // 4. 全問正解でないと申請できない
  r=run('?quiz=1&subject=kokugo&score=14&total=15&date=2026-12-29&nonce=nonce-87654321',[]);
  assert.ok(r.body.innerHTML.includes('全問正解'));
  assert.ok(!r.buttons.find(b=>b.textContent.includes('申請する（')));
  console.log('ok - non-perfect blocked');
  // 5. 別教科は上限に数えない
  r=run(base,[{id:'a1',subject:'sansu',date:'2026-12-29',status:'approved'},
              {id:'a2',subject:'sansu',date:'2026-12-29',status:'approved'}]);
  assert.ok(r.buttons.find(b=>b.textContent.includes('申請する（')));
  console.log('ok - limit is per subject');
  console.log('quiz-claim tests passed');
})().catch(e=>{console.error(e);process.exit(1)});
