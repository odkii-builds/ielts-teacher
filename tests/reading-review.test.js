const test=require('node:test'),a=require('node:assert/strict');
const R=require('../app/js/reading-review');
test('Цитата раскрывается до предложения, NG помечается как контекст',()=>{
 const t={paras:[{k:'A',t:'One. Here it is. Last.'}]};
 a.equal(R.evidence(t,{why:'A: “it is”',a:'NG'}).text,'Here it is.');
 a.ok(R.evidence(t,{why:'A: “it is”',a:'NG'}).ng);
 for(const b of require('../app/data/reading.json').tests)for(const g of b.groups)for(const i of g.items)a.ok(R.evidence(b,i)?.text,b.id+i.n);
});
test('Точность взвешена по вопросам, повторные попытки учитываются',()=>{
 const s=R.totals([{types:{tfng:[1,2],mcq:[0,1]}},{types:{tfng:[3,3]}}]);
 a.deepEqual(s.tfng,[4,5]);
 a.equal(R.weak(s),'mcq');
});
test('Тренировка выбирает максимум среди открытых непройденных',()=>{
 const items=['a','b','c','d'].map((id,n)=>({id,access:n===3?'locked':'free',meta:{types:{mcq:n+1}}}));
 a.equal(R.choose(items,new Set(['c']),'mcq').id,'b');
 a.equal(R.choose(items,new Set(['a','b','c']),'mcq'),undefined);
});
test('Пропуски не исчезают из знаменателя, типы сопоставлений разделены',()=>{
 const t=require('../app/data/reading.json').tests[4];
 const counts=R.breakdown(t,{1:'C'},(i,v)=>i.a===v);
 a.deepEqual(counts.mi,[1,4]);
 a.deepEqual(counts.sc,[0,4]);
 a.deepEqual(counts.tfng,[0,5]);
});
test('Перефразирование берётся из верного варианта, NG не выдаёт совпадения за ответ',()=>{
 const t={paras:[{k:'A',t:'They shared an office.'}]};
 const i={q:'Where?',why:'A: “shared”',opts:['A The same room','B Outside'],a:'A'};
 a.deepEqual(R.evidence(t,i).blue,[[5,11]]);
 a.deepEqual(R.evidence(t,{...i,a:'NG',q:'The same room?'}).blue,[]);
});
