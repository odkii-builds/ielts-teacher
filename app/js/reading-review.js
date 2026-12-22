'use strict';
const ReadingReview=(()=>{
 const local={
  r1:'A4 B1 C2 D2 E3 F3 B2 B3 C3 D2 D4 E3 F2 F3',
  r2:'A2 B4 C4 D2 A1 B3 C3 E1 D4 E4 B2 C2 E3',
  r3:'B2 A2 E3 F2 C2 B2 C3 E2 B2 D2 D2 E3 F2',
  r4:'A1 B3 D3 E3 A2 B3 C3 C2 F2 A1 E2 E2 F3',
  r5:'C2 D3 A2 E2 A1 B3 C2 C3 C2 A2 B2 D2 D2',
  roof:'A4',maps:'A2',sound:'A2'
 };
 const pairs=[
  ['expenses|cost|cheaper','bills|reduce their costs'],['businesses|failed','closed|higher than their sales'],
  ['heat|energy','waste heat'],['soil','instead of soil'],['earlier|later','rises later'],
  ['time|quickly','shortens the time'],['water','recycle'],['benefit','disappears'],
  ['only|alone','cannot reveal'],['change|different','varies'],['little|less','a fraction'],
  ['all|every','a few|several|some countries'],['enough|sufficient','adequate'],
  ['near|close','beside|nearby'],['delay|wait','hold'],['same|identical','alike'],
  ['always','can reverse'],['unlikely|impossible','cannot'],['without','lack of']
 ];
 const synonyms=[
  'same shared identical common','change alter shift vary variation','vary differ different','drop fall decrease decline reduce lower',
  'show reveal indicate demonstrate suggest','identify recognise distinguish detect','prevent stop avoid','require need necessary',
  'large big substantial considerable','small little slight minor','earlier before previously prior',
  'later after afterwards subsequently','start begin initial first','end finish final last','near close beside nearby adjacent',
  'additional extra further another','place location position site','reason cause explanation','result effect outcome consequence',
  'impact affect influence','compare comparison contrast','difference distinction contrast','accurate correct accuracy right',
  'mistake error wrong incorrect','cost price expense charge','pay payment paid','evidence proof demonstrate establish',
  'information detail data','decision decide choice choose','record document register note entry','number figure numerical count',
  'estimate guess approximate','test check examine assess assessment','allow enable permit let','use employ usage',
  'likely probable','lack absence missing absent','only alone solely','time timing period interval',
  'method way approach technique','advantage benefit gain','speed rate pace','direction route path',
  'interpretation interpret meaning','alternative different other','disagreement disagree','view perspective angle',
  'observe observation observer','remember recall memory','explain explanation','source origin','fast rapid quickly faster',
  'quantity amount volume','old older previous earlier','separate independent distinct','distance far distant','local nearby',
  'draw sketch drawing diagram plan','weather climate','heat warmth warm','cool cooler cold','light sunlight sunshine',
  'air airflow draught','road path route track','move movement motion','delay wait waiting','arrive arrival reach',
  'buy purchase bought','customer shopper buyer','food feed feeding','journey trip travel','find discover locate',
  'make produce create','keep retain maintain','protect protection preserve','important significant major','avoid prevent',
  'easy easier simple','difficult difficulty hard','enough adequate sufficient','include contain','visible see visibility','supply provide offer'
 ];
 function blueTerms(t,i,text){
  if(i.a==='NG')return [];
  const g=t.groups?.find(x=>x.items.some(y=>y.n===i.n));
  const target=i.opts?.find(o=>o[0]===i.a)||g?.options?.find(o=>o[0]===i.a)?.[1]||'';
  const prompt=(i.q||'')+' '+target;
  const words=s=>s.toLowerCase().match(/[a-z]+/g)||[];
  const tokens=new Set(words(prompt));
  const forms=w=>[w,w.replace(/ies$/,'y'),w.replace(/(s|ed|ing)$/,''),w.replace(/(ed|ing)$/,'e')];
  const roots=new Set([...tokens].flatMap(forms));
  const matches=new Set();
  for(const set of synonyms){
   const list=set.split(' ');
   if(list.some(x=>roots.has(x)))for(const x of list)matches.add(x);
  }
  const spans=[];
  const match=(term)=>{
   const re=new RegExp('\\b('+term+')\\b','gi');
   for(const m of text.matchAll(re))spans.push([m.index,m.index+m[0].length]);
  };
  for(const [q,a] of pairs)if(new RegExp('\\b('+q+')\\b','i').test(prompt))match(a);
  for(const m of text.matchAll(/[a-z]+/gi)){
   const w=m[0].toLowerCase();
   if(tokens.has(w)||w.length<4)continue;
   if(forms(w).some(x=>matches.has(x)||x.length>=4&&roots.has(x)))spans.push([m.index,m.index+w.length]);
  }
  return spans;
 }
 function evidence(t,i){
  const hint=local[t.id]?.split(' ')[i.n-1];
  const quote=i.why?.match(/“([^”]+)”/)?.[1]||(typeof i.evidence==='string'&&i.evidence?i.evidence:null);
  const k=quote?i.why?.[0]:hint?.[0];
  const p=t.paras.find(x=>x.k===k&&(!quote||x.t.includes(quote)))||(quote?t.paras.find(x=>x.t.includes(quote)):null);
  if(!p)return null;
  const lines=p.t.split(/(?<=[.!?])\s+/);
  const fragment=quote||lines[Number(hint?.slice(1))-1];
  if(!fragment)return null;
  const at=p.t.indexOf(fragment);
  if(at<0)return null;
  const end=at+fragment.length;
  const start=p.t.slice(0,at).search(/[^.!?]*$/);
  const tail=/[.!?]$/.test(fragment)?0:p.t.slice(end).search(/[.!?]/)+1;
  const text=p.t.slice(start,end+tail).trim();
  return {k:p.k,text,blue:blueTerms(t,i,text),ng:i.a==='NG'};
 }
 function show(t,i,button){
  const ev=evidence(t,i);
  const host=document.querySelector('.rtext');
  const p=Array.from(host.querySelectorAll('p'))[t.paras.findIndex(x=>x.k===ev.k)];
  const start=p.textContent.indexOf(ev.text);
  if(start<0)return;
  host.querySelectorAll('.proof-line,.proof-word').forEach(el=>el.replaceWith(...el.childNodes));
  const walker=document.createTreeWalker(p,NodeFilter.SHOW_TEXT);
  let offset=0;
  const nodes=[];
  while(walker.nextNode()){
   const node=walker.currentNode;
   nodes.push({node,offset});
   offset+=node.length;
  }
  const blue=ev.blue;
  for(const {node,offset:o} of nodes){
   const a=Math.max(0,start-o),b=Math.min(node.length,start+ev.text.length-o);
   if(a>=b)continue;
   const cuts=new Set([a,b]);
   for(const pos of blue.flat()){const j=pos+start-o;if(j>a&&j<b)cuts.add(j)}
   let last=b;
   for(const j of [...cuts].sort((x,y)=>y-x).slice(1)){
    const span=document.createElement('span');
    span.className=blue.some(([x,y])=>j+o-start>=x&&j+o-start<y)?'proof-word':'proof-line';
    const part=node.splitText(j);
    part.splitText(last-j);
    part.replaceWith(span);
    span.append(part);
    last=j;
   }
  }
  let back=document.querySelector('#proof-back');
  if(!back){
   back=document.createElement('button');
   back.className='btn proof-back';
   back.id='proof-back';
   document.body.append(back);
  }
  back.textContent='№ '+i.n+' · '+(ev.ng?'В тексте об этом не сказано':'К ответу')+' ↩';
  back.onclick=()=>{button.scrollIntoView({block:'center'});back.remove()};
  (host.querySelector('.proof-line,.proof-word')||p).scrollIntoView({block:'center',behavior:'smooth'});
 }
 function bind(t,items){
  document.querySelectorAll('[data-proof]').forEach(row=>{
   const i=items.find(v=>v.n===Number(row.dataset.proof));
   if(!evidence(t,i))return;
   const b=document.createElement('button');
   b.className='proof-link';
   b.textContent=i.a==='NG'?'Показать контекст ↑':'Показать в тексте ↑';
   row.append(b);
   row.onclick=()=>show(t,i,b);
  });
 }
 function feedback(el,id,profile,send,save){
  const done=profile.readingFeedback||={};
  if(done[id])return;
  const levels={easy:'Легко',normal:'Нормально',hard:'Сложно'};
  const reasons={words:'Слова',syntax:'Конструкции',questions:'Вопросы',time:'Не хватило времени'};
  const buttons=values=>Object.entries(values).map(([v,t])=>'<button type="button" class="btn" data-rate="'+v+'">'+t+'</button>').join('');
  el.className='card stack reading-vote';
  el.innerHTML='<b>Как тебе сложность текста?</b><div>'+buttons(levels)+'</div><button class="proof-link" data-rate="skip">Пропустить</button>';
  el.onclick=async e=>{
   const v=e.target.dataset.rate;
   if(!v||el.ariaBusy==='true')return;
   if(v==='hard'){
    el.querySelector('div').innerHTML=buttons(reasons);
    el.querySelector('b').textContent='Что было сложным?';
    el.querySelector('.proof-link').dataset.rate='none';
    el.querySelector('.proof-link').textContent='Без причины';
    return;
   }
   el.ariaBusy='true';
   try{
    if(v!=='skip')await send(id,levels[v]?v:'hard',reasons[v]?v:'');
    done[id]=v;
    save();
    el.textContent=v==='skip'?'':'Спасибо за оценку!';
    el.hidden=v==='skip';
   }catch{
    let msg=el.querySelector('small');
    if(!msg)msg=el.appendChild(document.createElement('small'));
    msg.textContent='Не удалось сохранить. Попробуй ещё раз.';
   }finally{el.ariaBusy='false'}
  };
 }
 const names={tfng:'T/F/NG',ynng:'Yes/No/Not Given',mf:'Matching Features',mh:'Matching Headings',mi:'Matching Information',mcq:'Multiple Choice',sc:'Completion'};
 const catalogTypes={"R-006":{"mh":5,"mcq":4,"tfng":4},
 "R-007":{"mi":5,"tfng":4,"sc":4},
 "R-008":{"mh":5,"tfng":4,"sc":4},
 "R-009":{"tfng":4,"mi":5,"mcq":4},
 "R-010":{"mh":5,"sc":4,"tfng":4},
 "R-011":{"mi":5,"tfng":4,"sc":4},
 "R-012":{"mh":5,"tfng":4,"mcq":4},
 "R-013":{"tfng":4,"mi":5,"sc":4},
 "R-014":{"mh":5,"sc":4,"tfng":4},
 "R-015":{"mi":5,"tfng":4,"mcq":4},
 "R-016":{"mh":5,"tfng":4,"sc":4},
 "R-017":{"tfng":4,"mi":5,"sc":4},
 "R-018":{"mh":5,"mcq":4,"tfng":4},
 "R-019":{"mi":5,"tfng":4,"sc":4},
 "R-020":{"mh":5,"tfng":4,"sc":4},
 "R-021":{"tfng":4,"mi":5,"mcq":4},
 "R-022":{"mh":5,"sc":4,"tfng":4},
 "R-023":{"mi":5,"tfng":4,"sc":4},
 "R-024":{"mh":5,"tfng":4,"mcq":4},
 "R-025":{"tfng":4,"mi":5,"sc":4},
 "R-026":{"mh":5,"sc":4,"tfng":4},
 "R-027":{"mi":5,"tfng":4,"mcq":4},
 "R-028":{"mh":5,"tfng":4,"sc":4},
 "R-029":{"tfng":4,"mi":5,"sc":4},
 "R-030":{"mh":5,"mcq":4,"tfng":4},
 "R-031":{"mh":5,"mcq":4,"tfng":4},
 "R-032":{"mi":5,"tfng":4,"sc":4},
 "R-033":{"mh":5,"sc":4,"tfng":4},
 "R-034":{"mi":5,"tfng":4,"mcq":4},
 "R-035":{"mh":5,"mcq":4,"tfng":4},
 "R-036":{"mi":5,"tfng":4,"sc":4},
 "R-037":{"mh":5,"sc":4,"tfng":4},
 "R-038":{"mi":5,"tfng":4,"mcq":4},
 "R-039":{"mh":5,"mcq":4,"tfng":4},
 "R-040":{"mi":5,"tfng":4,"sc":4},
 "R-041":{"mh":5,"sc":4,"tfng":4},
 "R-042":{"mi":5,"tfng":4,"mcq":4},
 "R-043":{"mh":5,"mcq":4,"tfng":4},
 "R-044":{"mi":5,"tfng":4,"sc":4},
 "R-045":{"mh":5,"sc":4,"tfng":4},
 "R-046":{"mi":5,"tfng":4,"mcq":4},
 "R-047":{"mh":5,"mcq":4,"tfng":4},
 "R-048":{"mi":5,"tfng":4,"sc":4},
 "R-049":{"mh":5,"sc":4,"tfng":4},
 "R-050":{"mi":5,"tfng":4,"mcq":4},
 "R-051":{"mh":5,"mcq":4,"tfng":4},
 "R-052":{"mi":5,"tfng":4,"sc":4},
 "R-053":{"mh":5,"sc":4,"tfng":4},
 "R-054":{"mi":5,"tfng":4,"mcq":4},
 "R-055":{"mh":5,"mcq":4,"tfng":4}};
 const EN=()=>typeof Engine!=='undefined'?Engine:require('./engine');
 const kindOf=type=>type==='mcm'?'mcq':type;
 const replaced=id=>{const m=/^R-(\d{3})$/.exec(id||'');return !!m&&m[1]>='009'&&m[1]<='032'};
 const newShape=t=>!!(t.kind||t.meta?.kind)||(t.paras||[]).map(p=>p.k).join('')==='ABCDEFGH';
 function revision(t){
  if(!replaced(t.id)||!newShape(t))return '';
  let h=5381;
  for(const c of String(t.paras?.[0]?.t||''))h=(h*33+c.charCodeAt(0))>>>0;
  return h.toString(36);
 }
 function fits(t,attempt){
  const rev=revision(t);
  return !rev||attempt.rev===rev;
 }
 function breakdown(test,answers,check){
  const types={};
  for(const g of test.groups){
   const kind=kindOf(g.type);
   if(!Object.hasOwn(names,kind))continue;
   const pair=types[kind]||=[0,0];
   for(const i of EN().groupItems(g)){
    pair[1]++;
    if(check(i,answers[i.n]))pair[0]++;
   }
  }
  return types;
 }
 function totals(reads){
  const scores={};
  for(const r of reads)for(const k of Object.keys(names)){
   const v=r.types?.[k];
   if(!Array.isArray(v)||!v.every(Number.isInteger)||v.length!==2||v[0]<0||v[1]<=0||v[0]>v[1])continue;
   const pair=scores[k]||=[0,0];
   pair[0]+=v[0];pair[1]+=v[1];
  }
  return scores;
 }
 function weak(scores){
  const ratio=k=>scores[k][0]/scores[k][1];
  return Object.keys(scores).sort((a,b)=>ratio(a)-ratio(b)||scores[b][1]-scores[a][1])[0];
 }
 function choose(items,done,type){
  const count=x=>x.groups?x.groups.filter(g=>kindOf(g.type)===type).reduce((s,g)=>s+g.items.length,0):
   (x.meta?.types||catalogTypes[x.id])?.[type]||0;
  return items.filter(x=>['free','week','prem','owned'].includes(x.access)&&!done.has(x.id)&&count(x)>0).sort((a,b)=>count(b)-count(a))[0];
 }
 async function progress(el,p,reading,check,save){
  if(!el||!p.reads?.length)return;
  const local=[...reading.tests,...(reading.weekly||[])];
  const pending=new Set();
  let changed=false;
  function recover(t){
   for(const r of p.reads){
    if(r.types||!r.ans||r.id!==t.id||!fits(t,r))continue;
    const scores=breakdown(t,r.ans,check);
    const sum=j=>Object.values(scores).reduce((a,v)=>a+v[j],0);
    if(sum(0)===r.raw&&sum(1)===r.total){r.types=scores;changed=true}
   }
  }
  for(const t of local)recover(t);
  for(const r of p.reads)if(!r.types&&r.ans&&/^R-/.test(r.id)&&!local.some(t=>t.id===r.id))pending.add(r.id);
  function paint(){
   const scores=totals(p.reads);
   const worst=weak(scores);
   const missing=p.reads.filter(r=>!r.types).length;
   el.innerHTML='<div class="card stack"><b>Точность по типам заданий</b>'+
    Object.keys(names).filter(k=>scores[k]).map(k=>{
     const [a,b]=scores[k];
     return '<div class="type-score"><span>'+names[k]+'</span><span>'+a+'/'+b+' · <b>'+Math.round(100*a/b)+'%</b></span></div>';
    }).join('')+(missing?'<small class="mut">Без разбивки по типам: '+missing+'</small>':'')+
    (worst?'<button class="btn" type="button">Потренировать слабое место</button>':'')+'</div>';
   const btn=el.querySelector('button');
   if(btn)btn.onclick=async()=>{
    btn.disabled=true;
    try{
     const items=await Library.readingItems();
     const done=new Set(p.reads.map(r=>r.id));
     const x=choose(items,done,worst);
     if(!x){btn.textContent='Нет новых доступных тестов · '+names[worst];return}
     Library.practice(x);
    }catch{btn.textContent='Повторить попытку'}
    finally{btn.disabled=false}
   };
  }
  paint();
  if(changed)save();
  if(!pending.size)return;
  changed=false;
  try{
   for(const x of await Library.readingItems()){
    if(!el.isConnected)break;
    if(!pending.has(x.id)||!['free','week','prem','owned'].includes(x.access))continue;
    const {body}=await Cloud.item(x.id);
    recover({...body,id:x.id});
   }
  }catch{}
  if(changed){save();if(el.isConnected)paint()}
 }
 return {evidence,bind,feedback,progress,breakdown,totals,weak,choose,revision,fits};
})();
if(typeof module!=='undefined')module.exports=ReadingReview;
