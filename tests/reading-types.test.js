const test=require('node:test'),a=require('node:assert/strict');
const E=require('../app/js/engine'),R=require('../app/js/reading-review');
const NEW=require('./fixtures/reading-new-types.json');
const items=t=>t.groups.flatMap(g=>E.groupItems(g));

test('Новые типы: все ключи засчитываются, есть цитата и разбивка по типам',()=>{
 for(const t of NEW){
  const all=items(t),used=new Set(),ans={};
  for(const i of all){
   let v=[].concat(i.a)[0];
   if(i.type==='mcm'){v=i.a.find(x=>!used.has(x));used.add(v)}
   ans[i.n]=v;
   a.ok(E.checkAnswer(i,v),t.id+' '+i.n);
   a.ok(R.evidence(t,i)?.text,t.id+' '+i.n);
  }
  const types=R.breakdown(t,ans,E.checkAnswer);
  a.equal(Object.values(types).reduce((s,v)=>s+v[0],0),all.length,t.id);
 }
});
test('choose TWO: по баллу за каждую верную букву',()=>{
 const g=NEW[0].groups.find(x=>x.type==='mcm'),its=E.groupItems(g);
 a.equal(its.filter((i,k)=>E.checkAnswer(i,['A','B'][k])).length,1);
 a.equal(its.filter((i,k)=>E.checkAnswer(i,['C','A'][k])).length,2);
});
test('Completion: лимит слов и варианты написания',()=>{
 const [i]=E.groupItems({type:'sc',instr:'Write ONE WORD ONLY',items:[{n:1,a:['harbour']}]});
 a.ok(E.checkAnswer(i,'Harbor'));
 a.ok(!E.checkAnswer(i,'the big harbour'));
});
test('Встроенные тесты: ключи проходят новую проверку',()=>{
 for(const t of require('../app/data/reading.json').tests)for(const i of items(t))a.ok(E.checkAnswer(i,[].concat(i.a)[0]),t.id+' '+i.n);
});
test('Старая попытка по заменённому тексту не подходит новому',()=>{
 const fresh={...NEW[0],id:'R-009',kind:'A'};
 const rev=R.revision(fresh);
 a.ok(rev);
 a.ok(!R.fits(fresh,{id:'R-009',ans:{1:'T'}}));
 a.ok(!R.fits(fresh,{id:'R-009',rev:'другая'}));
 a.ok(R.fits(fresh,{id:'R-009',rev}));
 a.equal(R.revision({...fresh,kind:undefined,meta:undefined}),rev);
});
test('Незаменённые тесты и старый текст под заменяемым id принимают прежние попытки',()=>{
 for(const id of ['r1','R-006','R-008','R-033','SYN-1']){
  a.equal(R.revision({...NEW[0],id}),'',id);
  a.ok(R.fits({...NEW[0],id},{}),id);
 }
 a.ok(R.fits({id:'R-009',paras:[{k:'A',t:'Old.'},{k:'B',t:'Text.'}]},{}));
});
test('checkAnswer: телефон и длинный ключ не режутся лимитом слов', () => {
  const E = require('../app/js/engine.js');
  const c = { type: 'sc', a: ['07700 900 274'], limit: 2 };
  const assert = require('node:assert/strict');
  assert.ok(E.checkAnswer(c, '07700 900 274')); assert.ok(E.checkAnswer(c, '07700900274')); assert.ok(!E.checkAnswer(c, '07700900275'));
  assert.ok(E.checkAnswer({ a: ['half past five'], limit: 2 }, 'half past five')); assert.ok(!E.checkAnswer({ a: ['oil'], limit: 1 }, 'cheap oil'));
});
