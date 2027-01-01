const SB='https://imbodvcjursddpljmpsx.supabase.co',KEY='sb_publishable_uUC5dwKQTpMf1lpM1eSsXw_9mC0YSIr',LINK='https://ielts.odkii-builds.ru/?utm_source=instagram&utm_medium=story&utm_campaign=ny2027';
// поза: подсказка, рот, [рука,x,y], сдвиг силуэта вниз; rear — снимаем жизнь вокруг задней камерой
const POSES={smile:['Улыбнись','smile'],think:['Задумайся','flat',['🤔',56,84]],wow:['Удивись','wow'],
thumbs_up:['Палец вверх','smile',['👍',72,92]],thumbs_down:['Палец вниз','sad',['👎',72,92]],point_up:['Покажи пальцем вверх','smile',['☝️',74,80]],point_down:['Покажи пальцем вниз','smile',['👇',68,94]],
peek:['Лицо внизу, сверху пусто','flat',null,68],place:['Сними, что вокруг: окно, стол, улицу',null,null,0,1]};
const $=s=>document.querySelector(s),H={apikey:KEY,Authorization:'Bearer '+KEY,'Content-Type':'application/json'};
const day=new Date().toLocaleDateString('sv-SE');
const k=new URLSearchParams(location.hash.slice(1)).get('k')||localStorage.k||'';try{localStorage.k=k}catch{}
let single=false,plan,slot=new Date().getHours()<15?'morning':'evening',files=[],shot=0,front=true,stream,photos={},frames=[];
// фото живут только на телефоне (IndexedDB)
const db=new Promise(r=>{const q=indexedDB.open('stories',1);q.onupgradeneeded=()=>q.result.createObjectStore('p');q.onsuccess=()=>r(q.result);q.onerror=()=>r(null)});
const put=async(p,b)=>{photos[p]=b;const d=await db;d&&d.transaction('p','readwrite').objectStore('p').put(b,day+':'+p)};
const get=async p=>{const d=await db;return d&&new Promise(r=>{const q=d.transaction('p').objectStore('p').get(day+':'+p);q.onsuccess=()=>r(q.result)})};
async function load(){
 const base=await fetch('plan.json').then(r=>r.json());plan=base;let from=base.day;
 try{const rows=await fetch(SB+'/rest/v1/stories_plan?select=day,plan&day=lte.'+day+'&order=day.desc&limit=1',{headers:H}).then(r=>r.json());
  if(rows[0]&&rows[0].day>=base.day){plan=rows[0].plan;from=rows[0].day}}catch{}
 for(const p in POSES){const b=await get(p);if(b)photos[p]=b}
 if(from!==day)toast('Свежего плана нет, показываю от '+from.slice(8)+'.'+from.slice(5,7));
 start()}
const img=src=>new Promise((r,j)=>{const i=new Image();i.onload=()=>r(i);i.onerror=j;i.src=src});
function cover(c,i,x,y,w,h){const s=Math.max(w/i.width,h/i.height),sw=w/s,sh=h/s;c.drawImage(i,(i.width-sw)/2,(i.height-sh)/2,sw,sh,x,y,w,h)}
const F=(px)=>`400 ${px}px Inter,system-ui`;
// слова рисуем по одному: пробел уже обычного, как в Instagram. *слово* = синяя плашка-акцент, _слово_ = красная
const chip=w=>/^[*_].+[*_]$/.test(w),ww=(c,w,px)=>chip(w)?c.measureText(w.slice(1,-1)).width+px*.5:c.measureText(w).width;
const width=(c,l,px)=>l.split(' ').reduce((s,w)=>s+ww(c,w,px),0)+(l.split(' ').length-1)*px*.21;
function words(c,l,cx,y,px){let x=cx-width(c,l,px)/2;c.textAlign='left';const fg=c.fillStyle;for(const w of l.split(' ')){const q=ww(c,w,px);
 if(chip(w)){c.fillStyle=w[0]==='*'?'#0095f6':'#ff3250';c.beginPath();c.roundRect(x,y-px*.66,q,px*1.27,12);c.fill();c.fillStyle='#fff';c.fillText(w.slice(1,-1),x+px*.25,y);c.fillStyle=fg}else c.fillText(w,x,y);x+=q+px*.21}}
function wrap(c,t,max,px){t=t.replace(/([*_])([^*_\n]+)\1([,.!?:]?)/g,(m,q,w,e)=>q+w.replace(/ /g,'\u00a0')+e+q);const out=[];for(const p of t.split('\n')){let l='';for(const w of p.split(' ')){const n=l?l+' '+w:w;if(width(c,n,px)>max&&l){out.push(l);l=w}else l=n}out.push(l)}return out}
// одна фигура на весь абзац: скругления наружу и внутрь, близкие по ширине строки выравниваются
function plate(c,t,cy,o={}){const px=o.px||48,lh=px*1.27,pad=px*.45,r=15;c.font=F(px);c.textBaseline='middle';
 const ls=wrap(c,t,o.max||860,px),w=ls.map(l=>width(c,l,px)+pad*2);
 for(let n=0;n<ls.length*2;n++)for(let i=1;i<w.length;i++)if(Math.abs(w[i]-w[i-1])<r*4)w[i]=w[i-1]=Math.max(w[i],w[i-1]);
 const y0=cy-ls.length*lh/2,X=o.x||540,pts=[];
 w.forEach((v,i)=>pts.push([X+v/2,y0+i*lh],[X+v/2,y0+(i+1)*lh]));for(let i=w.length-1;i>=0;i--)pts.push([X-w[i]/2,y0+(i+1)*lh],[X-w[i]/2,y0+i*lh]);
 const p=pts.filter((q,i)=>{const a=pts[(i+pts.length-1)%pts.length],b=pts[(i+1)%pts.length];return !(a[0]===q[0]&&b[0]===q[0])&&!(a[0]===q[0]&&a[1]===q[1])});
 c.fillStyle=o.bg||'#fff';c.beginPath();c.moveTo(X,y0);p.forEach((q,i)=>{const n=p[(i+1)%p.length];c.arcTo(q[0],q[1],n[0],n[1],r)});c.closePath();c.fill();
 c.fillStyle=o.fg||'#000';ls.forEach((l,n)=>words(c,l,X,y0+n*lh+lh/2+2,px));return y0+ls.length*lh}
function small(c,t,y){c.font=F(40);c.textBaseline='middle';c.fillStyle='#fff';c.shadowColor='#000b';c.shadowBlur=12;wrap(c,t,900,40).forEach((l,n)=>words(c,l,540,y+n*52,40));c.shadowBlur=0}
function arrow(c,x,y,h){const s=h/290;c.save();c.translate(x-70*s,y);c.scale(s,s);c.strokeStyle='#fff';c.lineWidth=20;c.lineCap=c.lineJoin='round';c.shadowColor='#0005';c.shadowBlur=8;c.beginPath();
 for(const [a,b,d] of [[[62,16],[54,140],[70,264]],[[18,156],[38,212],[70,264]],[[70,264],[108,226],[142,146]]]){c.moveTo(...a);c.quadraticCurveTo(...b,...d)}c.stroke();c.restore()}
// насыщенность по пикселям: ctx.filter на iPhone не работает
function saturate(c,k){const d=c.getImageData(0,0,1080,1920),a=d.data;for(let i=0;i<a.length;i+=4){const g=.299*a[i]+.587*a[i+1]+.114*a[i+2];a[i]=g+(a[i]-g)*k;a[i+1]=g+(a[i+1]-g)*k;a[i+2]=g+(a[i+2]-g)*k}c.putImageData(d,0,0)}
// новогодний баннер скидки, как в приложении
function banner(c,y){const x=90,w=900,h=380,g=c.createLinearGradient(x,y,x+w,y+h);g.addColorStop(0,'#131a6b');g.addColorStop(1,'#5b3fd6');
 c.save();c.beginPath();c.roundRect(x,y,w,h,44);c.clip();c.fillStyle=g;c.fillRect(x,y,w,h);
 c.fillStyle='#fff';c.beginPath();c.moveTo(x,y);c.lineTo(x+w,y);c.lineTo(x+w,y+50);for(let i=w;i>0;i-=150)c.quadraticCurveTo(x+i-75,y+(i%300?95:55),x+i-150,y+50);c.fill();
 ['#ef4444','#fbbf24','#22c55e','#7dd3fc'].forEach((col,k)=>{for(let i=k;i<20;i+=4){c.fillStyle=col;c.beginPath();c.arc(x+30+i*44,y+105+Math.sin(i)*9,8,0,7);c.fill()}});
 for(let i=0;i<40;i++){c.fillStyle='#fff9';c.beginPath();c.arc(x+(i*137)%w,y+130+(i*89)%230,2+i%3,0,7);c.fill()}
 c.textAlign='left';c.textBaseline='middle';c.font='600 84px Inter,system-ui';c.fillStyle='#f9a8d4';c.fillText('−30%',x+50,y+210);const q=c.measureText('−30% ').width;
 c.fillStyle='#fff';c.font='600 62px Inter,system-ui';c.fillText('на Premium',x+50+q,y+214);c.font=F(38);c.fillStyle='#cbd5f5';c.fillText('Новогодняя скидка до 7 января',x+50,y+305);c.restore()}
// стрелка дугой к скриншоту и круг от руки — как в его сторис
function swoop(c,y){c.save();c.translate(0,y);c.strokeStyle='#fff';c.lineWidth=24;c.lineCap=c.lineJoin='round';c.shadowColor='#0005';c.shadowBlur=8;c.beginPath();c.moveTo(150,215);c.bezierCurveTo(230,10,470,-20,640,135);c.moveTo(560,0);c.lineTo(645,138);c.lineTo(525,105);c.stroke();c.restore()}
function circled(c,t,cy){const px=60;c.font=F(px);c.textBaseline='middle';const ls=wrap(c,t,720,px),rx=Math.max(...ls.map(l=>width(c,l,px)))/2+85,ry=ls.length*38+75;
 c.save();c.strokeStyle='#fff';c.lineWidth=18;c.lineCap=c.lineJoin='round';c.shadowColor='#0005';c.shadowBlur=8;c.beginPath();for(let i=0;i<=60;i++){const a=-1.9+i/60*6.75,k=1.06-i/60*.12;c.lineTo(540+Math.cos(a)*rx*k,cy+Math.sin(a)*ry*k)}c.stroke();
 c.fillStyle='#fff';ls.forEach((l,n)=>words(c,l,540,cy+(n-(ls.length-1)/2)*74,px));c.restore();return cy+ry*1.06}
function shot2(c,i,x,y,w,h,deg){c.save();c.translate(x,y);c.rotate(deg*Math.PI/180);c.shadowColor='#0006';c.shadowBlur=40;c.fillStyle='#fff';c.beginPath();c.roundRect(0,0,w,h,36);c.fill();c.shadowBlur=0;c.clip();c.drawImage(i,0,0,i.width,i.width*h/w,0,0,w,h);c.restore()}
// фон всегда живое фото: нужное → похожее → любое за сегодня
const ALT={place:['peek','smile'],peek:['point_down','thumbs_up','smile'],point_down:['point_up','peek'],point_up:['point_down','thumbs_up'],thumbs_up:['smile','point_up'],wow:['think','smile'],think:['smile'],thumbs_down:['think'],smile:['thumbs_up']};
const bg=f=>{const p=f.photo||(f.paywall?'peek':'place');return [p,...(ALT[p]||[]),...Object.keys(photos)].find(x=>photos[x])};
const wants=f=>f.photo||(f.paywall?'peek':'place');
async function render(f){const cv=document.createElement('canvas');cv.width=1080;cv.height=1920;const c=cv.getContext('2d',{willReadFrequently:true});
 const p=bg(f),need=!p;c.fillStyle='#2a2a2d';c.fillRect(0,0,1080,1920);
 if(p){const u=URL.createObjectURL(photos[p]);cover(c,await img(u),0,0,1080,1920);URL.revokeObjectURL(u);saturate(c,1.25)}
 const o=f.dark?{bg:'#000',fg:'#fff'}:{};let y;
 if(f.paywall){ // цена, баннер, стрелка и пустое место под стикер-ссылку; лицо внизу
  y=plate(c,f.text,270);y=plate(c,'Premium сейчас *349₽/мес*',y+70);plate(c,'вместо 499₽',y+32,{bg:'#ff3250',fg:'#fff',px:38,x:760});banner(c,y+75);arrow(c,540,y+475,150);return {blob:await jpg(cv),need}}
 if(f.screen){const i=await img('screens/'+f.screen+'.jpg');y=plate(c,f.text,300,o);if(f.small){small(c,f.small,y+48);y+=70}
  if(p==='place'||need){ // скриншот наклонён и уходит за край кадра
   if(f.screen2)shot2(c,await img('screens/'+f.screen2+'.jpg'),-330,y+390,720,1480,7);swoop(c,y+45);shot2(c,i,f.screen2?345:200,y+(f.screen2?330:300),760,1560,-5)}
  else shot2(c,i,190,y+45,700,560,0); // на фото с лицом: карточка между текстом и головой
  return {blob:await jpg(cv),need}}
 y=f.circle?circled(c,f.text,400):plate(c,f.text,360,o);
 if(f.emoji){c.font='130px system-ui';c.textAlign='center';c.textBaseline='middle';c.fillStyle='#000';c.fillText(f.emoji,900,y+30)}
 if(f.small)small(c,f.small,y+60);
 if(f.arrow)arrow(c,540,y+(f.small?120:50),240);
 return {blob:await jpg(cv),need}}
const jpg=cv=>new Promise(r=>cv.toBlob(r,'image/jpeg',.93));
// ---- интерфейс: камера → просмотр как в сторис
let tt;const toast=t=>{const e=$('#toast');e.textContent=t;e.classList.add('on');clearTimeout(tt);tt=setTimeout(()=>e.classList.remove('on'),2200)};
const shots=()=>plan[slot].shots,segs=(el,n,on)=>el.innerHTML=Array.from({length:n},(_,i)=>`<i class="${i<=on?'on':''}"></i>`).join('');
const show=v=>{$('#cam').hidden=v!=='cam';$('#rev').hidden=v!=='rev'};
function start(){document.querySelectorAll('#tabs button').forEach(b=>b.classList.toggle('on',b.dataset.s===slot));
 shot=shots().findIndex(p=>!photos[p]);single=false;if(shot<0){shot=0;review()}else camera()}
let seq=0,at=0;
async function review(go=0){stop();show('rev');const my=++seq,p=plan[slot];at=go;segs($('#rseg'),p.frames.length,go);$('#share').textContent='Готовлю…';$('#rail').replaceChildren();
 await Promise.all([document.fonts.load('48px Inter'),document.fonts.load('600 62px Inter')]).catch(()=>{});
 const out=[];for(const [n,f] of p.frames.entries()){const {blob,need}=await render(f);if(my!==seq)return;
  if(!need)out.push(new File([blob],`${slot}-${n+1}.jpg`,{type:'image/jpeg'}));
  const d=document.createElement('div'),i=new Image();i.src=URL.createObjectURL(blob);i.alt='Кадр '+(n+1)+': '+f.text;d.append(i);$('#rail').append(d);if(n===go)$('#rail').scrollLeft=go*$('#rail').clientWidth}
 files=out;$('#share').textContent=out.length?'Поделиться':'Снять фото'}
$('#rail').onscroll=()=>{const n=Math.round($('#rail').scrollLeft/($('#rail').clientWidth||1));if(n!==at){at=n;segs($('#rseg'),plan[slot].frames.length,n)}};
async function share(fs){if(navigator.canShare?.({files:fs}))try{await navigator.share({files:fs})}catch{}
 else fs.forEach(f=>{const a=document.createElement('a');a.href=URL.createObjectURL(f);a.download=f.name;a.click()})}
function pose(){const id=shots()[shot],[hint,mouth,hand,dy=24,rear]=POSES[id]||POSES.smile;$('#hint').textContent=hint;segs($('#seg'),single?1:shots().length,single?0:shot);
 const m={smile:'M38 66 Q45 74 52 66',flat:'M39 69 L51 67',sad:'M39 70 Q45 65 51 70',wow:'M41 68a4 5 0 1 0 8 0a4 5 0 1 0-8 0'}[mouth];
 $('#sil').innerHTML=rear?'':`<g transform="translate(0 ${dy})" fill="none" stroke="#fff" stroke-width=".7" stroke-linecap="round" stroke-dasharray="2.5 2.5" opacity=".7"><ellipse cx="45" cy="53" rx="19" ry="25"/><path d="M37 77v8C24 89 9 95 5 120v40M53 77v8c13 4 28 10 32 35v40"/><path d="${m}"/></g>${hand?`<text x="${hand[1]}" y="${hand[2]+29}" font-size="15" text-anchor="middle" opacity=".9">${hand[0]}</text>`:''}`;
 const last=Object.keys(photos).pop(),l=$('#last');l.classList.toggle('has',!!last);if(last){URL.revokeObjectURL(l.u);l.u=URL.createObjectURL(photos[last]);l.style.backgroundImage=`url(${l.u})`}}
const stop=()=>{stream?.getTracks().forEach(t=>t.stop());stream=null};
let camSeq=0;
async function open(){const my=++camSeq;stop();const v=$('video');let s;
 try{s=await navigator.mediaDevices.getUserMedia({video:{facingMode:front?'user':'environment',width:{ideal:1920},height:{ideal:1080}}})}catch{$('#deny').hidden=false;$('#snap').hidden=true;return}
 if(my!==camSeq||$('#cam').hidden)return s.getTracks().forEach(t=>t.stop());
 $('#deny').hidden=true;$('#snap').hidden=false;stream=s;v.srcObject=s;v.className=front?'m':''}
function camera(){show('cam');front=!POSES[shots()[shot]]?.[4];pose();return open()}
async function next(){if(single)return review(at);shot=shots().findIndex((p,i)=>i>shot&&!photos[p]);
 if(shot<0){shot=shots().findIndex(p=>!photos[p]);if(shot<0){shot=0;return review()}}
 const f=!POSES[shots()[shot]]?.[4];pose();if(f!==front){front=f;open()}}
$('#retry').onclick=open;$('#flip').onclick=()=>{front=!front;open()};
let busy=false;
$('#snap').onclick=async()=>{const v=$('video');if(!v.videoWidth||busy)return;busy=true;try{const fl=$('#flash');fl.className='';void fl.offsetWidth;fl.className='go';
 const cv=document.createElement('canvas');cv.width=1080;cv.height=1920;const c=cv.getContext('2d');if(front){c.translate(1080,0);c.scale(-1,1)}const s=Math.max(1080/v.videoWidth,1920/v.videoHeight),w=v.videoWidth*s,h=v.videoHeight*s;c.drawImage(v,(1080-w)/2,(1920-h)/2,w,h);
 await put(shots()[shot],await jpg(cv));await next()}finally{busy=false}};
$('#file').onchange=async e=>{const fs=[...e.target.files];e.target.value='';if(!fs.length)return;
 if(fs.length===1||single){await put(shots()[shot],fs[0]);return next()}
 const miss=shots().filter(p=>!photos[p]),to=miss.length>=fs.length?miss:shots();for(const [n,f] of fs.slice(0,to.length).entries())await put(to[n],f);start()};
$('#tabs').onclick=e=>{if(e.target.dataset.s){slot=e.target.dataset.s;start()}};
$('#last').onclick=()=>review();
$('#back').onclick=()=>{single=false;shot=Math.max(0,shots().findIndex(p=>!photos[p]));camera()};
$('#redo').onclick=()=>{const w=wants(plan[slot].frames[at]),i=shots().indexOf(w);single=true;shot=Math.max(0,i);camera()};
$('#share').onclick=()=>files.length?share(files):$('#share').textContent==='Снять фото'&&$('#back').click();
$('#link').onclick=()=>navigator.clipboard.writeText(LINK).then(()=>toast('Ссылка скопирована'),()=>toast('Не скопировалось'));
$('#idea').onclick=()=>$('#sheet').showModal();$('#sheet').onclick=e=>{if(e.target.id==='sheet')e.target.close()};
$('#sheet form').onsubmit=async()=>{const t=$('#note').value.trim();if(!t)return;const r=await fetch(SB+'/rest/v1/rpc/stories_note',{method:'POST',headers:H,body:JSON.stringify({k,t})}).catch(()=>null);
 if(r?.ok&&await r.json()){$('#note').value='';toast('Записал')}else toast('Не сохранилось: открой сайт по личной ссылке')};
document.addEventListener('visibilitychange',()=>{if(!plan||$('#cam').hidden)return;document.hidden?stop():open()});
load();
