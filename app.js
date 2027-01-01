const SB='https://imbodvcjursddpljmpsx.supabase.co',KEY='sb_publishable_uUC5dwKQTpMf1lpM1eSsXw_9mC0YSIr',LINK='https://ielts.odkii-builds.ru/?utm_source=instagram&utm_medium=story&utm_campaign=stories';
// поза: подсказка, рот, [рука,x,y], сдвиг силуэта вниз; rear — снимаем жизнь вокруг задней камерой
// поза: подсказка, рот, [рука,x,y], сдвиг силуэта вниз; rear = задняя камера
const POSES={smile:['Улыбнись','smile'],wave:['Помаши рукой','smile',['👋',73,86]],think:['Задумайся, взгляд вверх','flat',['🤔',56,84]],wow:['Удивись','wow'],straight:['Строгое лицо','flat'],
thumbs_up:['Палец вверх','smile',['👍',72,92]],point_up:['Покажи пальцем вверх','smile',['☝️',74,80]],
peek:['Лицо внизу, сверху пусто','flat',null,68],place:['Сними спокойную стену, небо или потолок',null,null,0,1],place2:['Ещё одно спокойное место, не то же самое',null,null,0,1],hand:['Покажи рукой на что-то вокруг',null,null,0,1]};
const $=s=>document.querySelector(s),H={apikey:KEY,Authorization:'Bearer '+KEY,'Content-Type':'application/json'};
const day=new Date().toLocaleDateString('sv-SE');
const k=new URLSearchParams(location.hash.slice(1)).get('k')||localStorage.k||'';try{localStorage.k=k}catch{}
let single=false,plan,slot=new Date().getHours()<15?'morning':'evening',files=[],shot=0,front=true,stream,photos={},frames=[];
// фото и мемы живут только на телефоне (IndexedDB)
const db=new Promise(r=>{const q=indexedDB.open('stories',3);q.onupgradeneeded=()=>{for(const n of ['p','m','s'])if(!q.result.objectStoreNames.contains(n))q.result.createObjectStore(n)};q.onsuccess=()=>r(q.result);q.onerror=()=>r(null)});
const store=async(n,fn,mode='readonly')=>{const d=await db;return d&&new Promise(r=>{const q=fn(d.transaction(n,mode).objectStore(n));q.onsuccess=()=>r(q.result);q.onerror=()=>r()})};
const put=async(p,b,cam)=>{photos[p]=b;ready.delete(p);setLost(l=>{l.delete(p);if(cam)l.add(p)});await store('p',o=>o.put(b,day+':'+p),'readwrite')};
// снятые камерой сервиса и ещё не отправленные в галерею
const lost=()=>{try{return new Set(JSON.parse(localStorage['lost:'+day]||'[]'))}catch{return new Set()}},setLost=fn=>{const l=lost();fn(l);try{localStorage['lost:'+day]=JSON.stringify([...l])}catch{}};
// у кадра может быть своё переснятое фото, оно не трогает другие кадры с той же позой
const own=(s,n)=>s+':'+plan.day+':'+n,key=(f,n,s=slot)=>photos[own(s,n)]?own(s,n):f.photo;
let facts,screens,prev=[],memes=[],bad=[],planErr=[],posts=[],notes=[];const ready=new Map();
const fresh=f=>fetch(f,{cache:'no-store'}).then(r=>r.json());
async function load(){[facts,screens,plan]=await Promise.all(['facts.json','screens.json','plan.json'].map(fresh));
 let rows=[];try{rows=await fetch(SB+'/rest/v1/stories_plan?select=day,plan&day=lte.'+day+'&order=day.desc&limit=4',{headers:H}).then(r=>r.json())}catch{}
 const v2=(Array.isArray(rows)?rows:[]).filter(r=>r.plan?.v===2);if(v2[0]&&v2[0].day>=plan.day)plan={...v2[0].plan,day:v2[0].day};
 prev=v2.filter(r=>r.day<plan.day).reverse().flatMap(r=>['morning','evening'].map(k=>r.plan[k]&&{...r.plan[k],day:r.day,k}).filter(Boolean));
 for(const p of new Set([...Object.keys(POSES),...['morning','evening'].flatMap(k=>(plan[k]?.shots||[]).map(pid))])){const b=await store('p',o=>o.get(day+':'+p));if(b)photos[p]=b}
 for(const s of ['morning','evening'])for(const n of (plan[s]?.frames||[]).keys()){const b=await store('p',o=>o.get(day+':'+own(s,n)));if(b)photos[own(s,n)]=b}
 memes=(await store('m',o=>o.getAll()))||[]
 try{localStorage['lost:'+day]??=JSON.stringify(Object.keys(photos))}catch{}
 posts=(await store('s',o=>o.getAll()))||[];
 Zones.load().catch(()=>{});home()}
// фото → холст 1080×1920 + зоны лица и рук, один раз на фото
async function prep(p,pose=p){if(!ready.has(p)){const u=URL.createObjectURL(photos[p]),i=await Look.loadImg(u),cv=document.createElement('canvas');cv.width=1080;cv.height=1920;const c=cv.getContext('2d',{willReadFrequently:true});Look.cover(c,i,0,0,1080,1920);URL.revokeObjectURL(u);
  const s=document.createElement('canvas');s.width=s.height=16;const x=s.getContext('2d');x.drawImage(cv,0,0,16,16);const d=x.getImageData(0,0,16,16).data,sig=[];for(let n=0;n<d.length;n+=4)sig.push((d[n]+d[n+1]+d[n+2])/3);ready.set(p,{cv,sig,...await Zones.zones(cv,pos(pose)?.[4]?null:(28+sil(pose))*12)})}return ready.get(p)}
const same=(a,b)=>a.reduce((n,v,i)=>n+Math.abs(v-b[i]),0)/a.length<5;
async function make(f,n,last){const pk=key(f,n);if(!photos[pk])return {problems:['нужно фото: '+(pos(f.photo)?.[0]||f.photo).toLowerCase()]};
 const p=await prep(pk,f.photo),memeImg=f.meme&&memes.find(m=>m.id===f.meme),u=memeImg&&URL.createObjectURL(memeImg.blob);
 const r=await Look.frame({...f,memeImg:u?await Look.loadImg(u):null},{img:p.cv,busy:p.zones,n,facts,screens});
 if(last&&same(p.sig,last.sig))r.problems.push('фото почти как на прошлом кадре, сними другое');
 if(f.meme&&!memeImg)r.problems.push('в папке нет мема «'+f.meme+'»');return {...r,sig:p.sig}}
const jpg=cv=>new Promise(r=>cv.toBlob(r,'image/jpeg',.93));
// ---- интерфейс: камера → просмотр как в сторис
let tt;const toast=t=>{const e=$('#toast');e.textContent=t;try{e.hidePopover();}catch{}try{e.showPopover()}catch{}e.classList.add('on');clearTimeout(tt);tt=setTimeout(()=>e.classList.remove('on'),2200)};
// съёмка: имя позы или {id,ask,rear} — «сними то-то», подпись верна, если снято именно это
const pid=x=>x.id||x,pos=p=>{for(const k of ['morning','evening'])for(const x of plan?.[k]?.shots||[])if(x.id===p)return [x.ask,null,null,0,x.rear?1:0];return POSES[p]};
// утром снимаем сразу и на вечер
const shots=()=>[...new Set([...plan[slot].shots,...(slot==='morning'&&plan.evening?.shots||[])].map(pid))],segs=(el,n,on)=>el.innerHTML=Array.from({length:n},(_,i)=>`<i class="${i<=on?'on':''}"></i>`).join('');
const show=v=>{for(const n of ['home','cam','rev'])$('#'+n).hidden=n!==v};
// ---- главная: серии на сегодня и то, что уже выложено
const sid=s=>plan.day+':'+s,KIND={personal:'личное',useful:'польза',sell:'продажа'},NAME={morning:'Утро',evening:'Вечер'},post=s=>posts.find(p=>p.id===sid(s));
const dm=d=>new Date(d+'T12:00').toLocaleDateString('ru',{day:'numeric',month:'long'});
const el=(t,c,x)=>{const e=document.createElement(t);if(c)e.className=c;if(x!=null)e.textContent=x;return e};
const tick=(on,fn,label)=>{const b=el('button','tick'+(on?' on':''));b.innerHTML='<svg viewBox="0 0 24 24"><path d="m6 12.5 4 4 8-9"/></svg>';b.setAttribute('aria-label',label);b.onclick=e=>{e.stopPropagation();fn()};return b};
async function mark(s,on){const p=post(s);if(!p)return toast('Сначала сделай эту серию');p.done=on;p.ts=Date.now();await store('s',o=>o.put(p,p.id),'readwrite');home()}
let urls=[];const pic=b=>{const i=new Image(),u=URL.createObjectURL(b);urls.push(u);i.src=u;i.alt='';return i};
function home(){stop();seq++;show('home');urls.forEach(u=>URL.revokeObjectURL(u));urls=[];$('#pday').textContent=(plan.day===day?'Сегодня, ':'План на ')+dm(plan.day);
 $('#today').replaceChildren(...['morning','evening'].filter(s=>plan[s]).map(s=>{const p=post(s),miss=new Set(plan[s].frames.map((f,n)=>key(f,n,s)).filter(x=>!photos[x])).size,c=el('div','card'),t=el('div','tx');c.setAttribute('role','button');c.tabIndex=0;
  t.append(el('b','',NAME[s]+' · '+(KIND[plan[s].kind]||'')),el('span','',plan[s].idea),el('small',p?.done?'green':'',p?.done?'Выложено':miss?'Снять фото: '+miss:p?'Готово, можно выкладывать':'Фото есть, открой и проверь'));
  const im=p?.imgs[0]?pic(p.imgs[0]):el('div','ph');c.append(im,t,tick(p?.done,()=>mark(s,!p?.done),p?.done?'Снять отметку':'Отметить, что выложил'));c.onclick=()=>{slot=s;start()};return c}));
 const un=[...lost()].filter(p=>photos[p]).length;$('#unsaved').hidden=!un;$('#unsaved').textContent='Сохранить фото в галерею: '+un;
 const L=posts.filter(p=>p.done).sort((a,b)=>b.id<a.id?-1:1);$('#empty').hidden=!!L.length;
 $('#posted').replaceChildren(...L.map(p=>{const d=el('section','post'),h=el('div','ph2'),r=el('div','strip');h.append(el('b','',dm(p.day)+', '+NAME[p.slot].toLowerCase()),el('i','okk'));h.lastChild.innerHTML='<svg viewBox="0 0 24 24"><path d="m6 12.5 4 4 8-9"/></svg>';
  p.imgs.forEach(b=>{const i=pic(b);i.onclick=()=>{$('#view img').src=i.src;$('#view').showModal()};r.append(i)});d.append(h,el('p','',p.idea),r);return d}))}
// готовая серия запоминается уменьшенной, чтобы показать её на главной
async function keep(imgs){const old=post(slot),p={id:sid(slot),day:plan.day,slot,idea:plan[slot].idea,done:!!old?.done,ts:Date.now(),imgs};posts=posts.filter(x=>x.id!==p.id);posts.push(p);await store('s',o=>o.put(p,p.id),'readwrite')}
const mini=cv=>{const m=document.createElement('canvas');m.width=540;m.height=960;m.getContext('2d').drawImage(cv,0,0,540,960);return new Promise(r=>m.toBlob(r,'image/jpeg',.82))};
function start(){shot=shots().findIndex(p=>!photos[p]);single=false;if(plan[slot].frames.every((f,n)=>photos[key(f,n)])){shot=0;review()}else{shot=Math.max(0,shot);camera()}}
// свой текст: правится в кадре и живёт до конца дня
const ek=()=>'t:'+plan.day+':'+slot;const mine=()=>{try{return JSON.parse(localStorage[ek()]||'{}')}catch{return {}}};
const cur=()=>{const m=mine();return {...plan[slot],frames:plan[slot].frames.map((f,i)=>m[i]&&!f.price?{...f,text:m[i]}:f)}};
let seq=0,at=0;
const tip=()=>{const f=plan[slot].frames[at],n=notes[at];let t=f?.sticker&&!bad[at]&&n?'Поставь стикер: '+f.sticker:'';if(t&&n.noArrow)t=t.replace(/ под стрелку.*$/,n.stickLow?' внизу, под лицом':' под текстом');$('#tip').textContent=t};
const jump=n=>{const r=$('#rail');at=n;r.scrollLeft=n*r.clientWidth;segs($('#rseg'),plan[slot].frames.length,n);tip()};
async function review(go=0,stay=false){stop();show('rev');const my=++seq,p=cur();at=go;bad=[];notes=[];const small=[];segs($('#rseg'),p.frames.length,go);$('#share').textContent='Готовлю…';$('#rail').replaceChildren();files=[];
 const i0=slot==='evening'&&plan.morning?[...prev,plan.morning]:prev;planErr=Check.series(plan[slot],facts,{prev:i0,screens}).errors;
 if(planErr.length){const d=document.createElement('div');d.className='need';d.textContent='План не прошёл проверку, кадры не делаю. '+planErr[0];$('#rail').append(d);$('#share').textContent='Нет плана';return}
 const out=[];let last=null;for(const [n,f] of p.frames.entries()){let r;try{r=await make(f,n,last)}catch(e){r={problems:['не вышло собрать: '+e.message]}}if(my!==seq)return;last=r.sig?r:null;
  const d=document.createElement('div');notes[n]=r;if(r.problems.length){bad[n]=r.problems[0];d.className='need';if(photos[key(f,n)]){const i=new Image();i.src=URL.createObjectURL(photos[key(f,n)]);i.alt='';d.append(i)}d.append(el('p','','Кадр '+(n+1)+': '+r.problems[0]))}
  else{const blob=await jpg(r.canvas);small.push(await mini(r.canvas));out.push(new File([blob],`${slot}-${n+1}.jpg`,{type:'image/jpeg'}));const i=new Image();i.src=URL.createObjectURL(blob);i.alt='Кадр '+(n+1)+': '+Check.plates(f,facts).map(Check.clean).join('. ');d.append(i)}
  $('#rail').append(d);if(n===go)$('#rail').scrollLeft=go*$('#rail').clientWidth;tip()}
 const q=bad.findIndex(Boolean);files=q>=0?[]:out;if(q>=0&&!bad[at]&&!stay)jump(q);else tip();
 if(q<0)await keep(small);if(my!==seq)return;$('#share').textContent=q<0?'Поделиться':(photos[key(p.frames[q],q)]?'Переснять кадр ':'Снять кадр ')+(q+1);offer(stay)}
// пока экран скрыт или кадр ещё не готов, прокрутка сбрасывается в ноль сама: её не слушаем
$('#rail').onscroll=()=>{const r=$('#rail');if(!r.clientWidth||r.children.length<=at)return;const n=Math.round(r.scrollLeft/r.clientWidth);if(n!==at){at=n;tip();segs($('#rseg'),plan[slot].frames.length,n)}};
// сайт не может писать в галерею сам: iOS сохраняет только из меню «Поделиться», поэтому всё одним нажатием
// окно один раз после съёмки серии, после пересъёмки только кнопка под кадром
const offer=stay=>{const n=[...lost()].filter(p=>photos[p]).length;$('#keep').hidden=!n;$('#keep').textContent='Сохранить фото в галерею: '+n;if(!n||stay||$('#rev').hidden)return;$('#savet').textContent='Сохранить фото в галерею: '+n;if(!$('#save').open)$('#save').showModal()};
async function toGallery(){const ids=[...lost()].filter(p=>photos[p]),fs=ids.map((p,i)=>new File([photos[p]],`foto-${day}-${i+1}.jpg`,{type:'image/jpeg'}));if(!fs.length)return setLost(l=>l.clear());
 if(navigator.canShare?.({files:fs}))try{await navigator.share({files:fs})}catch{return toast('Не сохранил, напомню на главной')}
 else fs.forEach(f=>{const a=document.createElement('a');a.href=URL.createObjectURL(f);a.download=f.name;a.click()});
 setLost(l=>ids.forEach(p=>l.delete(p)));$('#save').close();$('#keep').hidden=true;if(!$('#home').hidden)home()}
$('#saveyes').onclick=toGallery;$('#unsaved').onclick=$('#keep').onclick=toGallery;$('#saveno').onclick=()=>$('#save').close();
async function share(fs){if(navigator.canShare?.({files:fs}))try{await navigator.share({files:fs})}catch{return}
 else fs.forEach(f=>{const a=document.createElement('a');a.href=URL.createObjectURL(f);a.download=f.name;a.click()});
 $('#done').showModal()}
$('#yes').onclick=()=>{$('#done').close();mark(slot,true)};$('#no').onclick=()=>$('#done').close();$('#view').onclick=()=>$('#view').close();
const room=id=>['morning','evening'].flatMap(k=>plan[k]?.frames||[]).filter(f=>f.photo===id).reduce((m,f)=>Math.max(m,f.price?800:f.sticker?700:560),0);
const sil=id=>Math.max(pos(id)?.[3]??24,room(id)/12-27);
const aim=()=>single?plan[slot].frames[at].photo:shots()[shot],where=()=>single?own(slot,at):shots()[shot];
function pose(){const id=aim(),[hint,mouth,hand,,rear]=pos(id)||POSES.smile,need=room(id)/12,dy=sil(id);$('#hint').textContent=single?'Кадр '+(at+1)+' · '+hint:hint;segs($('#seg'),single?1:shots().length,single?0:shot);
 const m={smile:'M38 66 Q45 74 52 66',flat:'M39 69 L51 67',sad:'M39 70 Q45 65 51 70',wow:'M41 68a4 5 0 1 0 8 0a4 5 0 1 0-8 0'}[mouth];
 $('#sil').innerHTML=rear?'':`<g transform="translate(0 ${dy})" fill="none" stroke="#fff" stroke-width=".7" stroke-linecap="round" stroke-dasharray="2.5 2.5" opacity=".7"><path d="M45 28c11 0 19 11 19 25s-8 25-19 25-19-11-19-25 8-25 19-25z"/><path d="M37 77v8C24 89 9 95 5 120v40M53 77v8c13 4 28 10 32 35v40"/><path d="${m}"/></g>${need?`<path d="M8 ${need}H82" stroke="#fff" stroke-width=".5" opacity=".6"/><text x="45" y="${need-3}" font-size="3.6" fill="#fff" text-anchor="middle" opacity=".85">выше линии будет текст</text>`:''}${hand?`<text x="${hand[1]}" y="${hand[2]+5+dy}" font-size="15" text-anchor="middle" opacity=".9">${hand[0]}</text>`:''}`;
 const last=Object.keys(photos).pop(),l=$('#last');l.classList.toggle('has',!!last);if(last){URL.revokeObjectURL(l.u);l.u=URL.createObjectURL(photos[last]);l.style.backgroundImage=`url(${l.u})`}}
const stop=()=>{stream?.getTracks().forEach(t=>t.stop());stream=null};
let camSeq=0;
async function open(){const my=++camSeq;stop();const v=$('video');let s;
 try{s=await navigator.mediaDevices.getUserMedia({video:{facingMode:front?'user':'environment',width:{ideal:1920},height:{ideal:1080}}})}catch{$('#deny').hidden=false;$('#snap').hidden=true;return}
 if(my!==camSeq||$('#cam').hidden)return s.getTracks().forEach(t=>t.stop());
 $('#deny').hidden=true;$('#snap').hidden=false;stream=s;v.srcObject=s;v.className=front?'m':''}
function camera(){show('cam');front=!pos(aim())?.[4];pose();return open()}
async function next(){if(single)return review(at,true);shot=shots().findIndex((p,i)=>i>shot&&!photos[p]);
 if(shot<0){shot=shots().findIndex(p=>!photos[p]);if(shot<0){shot=0;return review()}}
 const f=!pos(shots()[shot])?.[4];pose();if(f!==front){front=f;open()}}
$('#retry').onclick=open;$('#flip').onclick=()=>{front=!front;open()};
let busy=false;
$('#snap').onclick=async()=>{const v=$('video');if(!v.videoWidth||busy)return;busy=true;try{const fl=$('#flash');fl.className='';void fl.offsetWidth;fl.className='go';
 const cv=document.createElement('canvas');cv.width=1080;cv.height=1920;const c=cv.getContext('2d');if(front){c.translate(1080,0);c.scale(-1,1)}Look.cover(c,v,0,0,1080,1920);
 await put(where(),await jpg(cv),true);await next()}finally{busy=false}};
$('#file').onchange=async e=>{const fs=[...e.target.files];e.target.value='';if(!fs.length)return;
 if(fs.length===1||single){await put(where(),fs[0]);return next()}
 const miss=shots().filter(p=>!photos[p]),to=miss.length>=fs.length?miss:shots();for(const [n,f] of fs.slice(0,to.length).entries())await put(to[n],f);start()};
$('#close').onclick=()=>single?review(at,true):home();
$('#last').onclick=()=>review();
const et=()=>$('#etext').value.trim().split(/\n\s*\n/).map(t=>t.trim()).filter(Boolean);
$('#edit').onclick=()=>{const f=cur().frames[at];if(!f)return;if(f.price)return toast('Цена берётся из настроек, её не правим');$('#etext').value=f.text.join('\n\n');$('#enote').textContent='';$('#esheet').showModal()};
$('#etext').oninput=()=>{$('#enote').textContent=[...new Set(et().flatMap(t=>Check.text(t,facts,Date.now()).errors))].slice(0,3).join('. ')};
$('#esheet form').onsubmit=()=>{const m=mine(),t=et();if(t.length)m[at]=t;else delete m[at];localStorage[ek()]=JSON.stringify(m);review(at)};$('#esheet').onclick=e=>{if(e.target.id==='esheet')e.target.close()};
$('#back').onclick=()=>home();
const redo=()=>{if($('#share').textContent==='Готовлю…')return;single=true;camera()};$('#redo').onclick=redo;
$('#share').onclick=()=>{if(files.length)return share(files);const n=bad.findIndex(Boolean);if(n>=0&&$('#share').textContent!=='Готовлю…'){at=n;redo()}};
$('#link').onclick=()=>navigator.clipboard.writeText(LINK).then(()=>toast('Ссылка скопирована'),()=>toast('Не скопировалось'));
// папка мемов: свои картинки, на сервер уходит только подпись, чтобы агент знал, что есть
const folder=()=>{$('#memes').replaceChildren(...memes.map(m=>{const b=document.createElement('button'),i=new Image();i.src=URL.createObjectURL(m.blob);i.alt='';const t=document.createElement('span');t.textContent=m.title;b.append(i,t);b.onclick=async()=>{if(!confirm('Убрать мем «'+m.title+'»?'))return;await store('m',o=>o.delete(m.id),'readwrite');memes=memes.filter(x=>x!==m);rpc('stories_meme',{k,i:m.id,t:''});folder()};return b}));
 const all=[...prev,plan.morning&&{...plan.morning,day:plan.day,k:'morning'},plan.evening&&{...plan.evening,day:plan.day,k:'evening'}].filter(x=>x?.joke),j=all[all.length-1];$('#joke').textContent=j?'Последняя шутка: '+j.day.slice(8)+'.'+j.day.slice(5,7)+(j.k==='morning'?', утро':', вечер'):'Шуток пока не было'};
const rpc=(f,b)=>fetch(SB+'/rest/v1/rpc/'+f,{method:'POST',headers:H,body:JSON.stringify(b)}).then(async r=>r.ok&&await r.json()).catch(()=>false);
$('#meme').onchange=async e=>{const f=e.target.files[0];e.target.value='';if(!f)return;const title=(prompt('О чём мем? Пара слов, по ним я подберу серию')||'').trim();if(!title)return toast('Без подписи не сохранил');
 const m={id:'m'+Date.now().toString(36),title,blob:f};await store('m',o=>o.put(m,m.id),'readwrite');memes.push(m);folder();if(!await rpc('stories_meme',{k,i:m.id,t:title}))toast('Мем в телефоне, но агент о нём ещё не знает')};
$('#idea').onclick=()=>{folder();$('#sheet').showModal()};$('#sheet').onclick=e=>{if(e.target.id==='sheet')e.target.close()};
$('#sheet form').onsubmit=async()=>{const t=$('#note').value.trim();if(!t)return;if(await rpc('stories_note',{k,t})){$('#note').value='';toast('Записал')}else toast('Не сохранилось: открой сайт по личной ссылке')};
document.addEventListener('visibilitychange',()=>{if(!plan||$('#cam').hidden)return;document.hidden?stop():open()});
load();
