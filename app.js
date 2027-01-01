const SB='https://imbodvcjursddpljmpsx.supabase.co',KEY='sb_publishable_uUC5dwKQTpMf1lpM1eSsXw_9mC0YSIr',LINK='https://ielts.odkii-builds.ru/?utm_source=instagram&utm_medium=story&utm_campaign=ny2027';
const POSES={smile:['Улыбнись, смотри в камеру','smile',null],think:['Задумайся: палец у подбородка, взгляд вверх','flat',['🤔',56,84]],
thumbs_up:['Палец вверх и улыбка','smile',['👍',72,88]],thumbs_down:['Палец вниз, сомневайся','sad',['👎',72,88]],point_down:['Покажи пальцем вниз, лёгкая улыбка','smile',['👇',68,94]]};
const $=s=>document.querySelector(s),H={apikey:KEY,Authorization:'Bearer '+KEY,'Content-Type':'application/json'};
const day=new Date().toLocaleDateString('sv-SE');
const k=new URLSearchParams(location.hash.slice(1)).get('k')||localStorage.k||'';try{localStorage.k=k}catch{}
let plan,slot=new Date().getHours()<15?'morning':'evening',files=[],shot=0,front=true,stream,photos={};
// фото живут только на телефоне (IndexedDB)
const db=new Promise(r=>{const q=indexedDB.open('stories',1);q.onupgradeneeded=()=>q.result.createObjectStore('p');q.onsuccess=()=>r(q.result);q.onerror=()=>r(null)});
const put=async(p,b)=>{photos[p]=b;const d=await db;d&&d.transaction('p','readwrite').objectStore('p').put(b,day+':'+p)};
const get=async p=>{const d=await db;return d&&new Promise(r=>{const q=d.transaction('p').objectStore('p').get(day+':'+p);q.onsuccess=()=>r(q.result)})};
async function load(){
 const base=await fetch('plan.json').then(r=>r.json());plan=base;let from=base.day;
 try{const rows=await fetch(SB+'/rest/v1/stories_plan?select=day,plan&day=lte.'+day+'&order=day.desc&limit=1',{headers:H}).then(r=>r.json());
  if(rows[0]&&rows[0].day>=base.day){plan=rows[0].plan;from=rows[0].day}}catch{}
 $('#status').textContent=from===day?'план на сегодня':'свежего плана нет, это от '+from;
 for(const p in POSES){const b=await get(p);if(b)photos[p]=b}
 draw()}
const img=src=>new Promise((r,j)=>{const i=new Image();i.onload=()=>r(i);i.onerror=j;i.src=src});
function cover(c,i,x,y,w,h){const s=Math.max(w/i.width,h/i.height),sw=w/s,sh=h/s;c.drawImage(i,(i.width-sw)/2,(i.height-sh)/2,sw,sh,x,y,w,h)}
const F=(px)=>`400 ${px}px Inter,system-ui`;
// слова рисуем по одному: пробел уже обычного, как в Instagram
const width=(c,l,px)=>l.split(' ').reduce((s,w)=>s+c.measureText(w).width,0)+(l.split(' ').length-1)*px*.21;
function words(c,l,cx,y,px){let x=cx-width(c,l,px)/2;c.textAlign='left';for(const w of l.split(' ')){c.fillText(w,x,y);x+=c.measureText(w).width+px*.21}}
function wrap(c,t,max,px){const out=[];for(const p of t.split('\n')){let l='';for(const w of p.split(' ')){const n=l?l+' '+w:w;if(width(c,n,px)>max&&l){out.push(l);l=w}else l=n}out.push(l)}return out}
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
async function render(f){const cv=document.createElement('canvas');cv.width=1080;cv.height=1920;const c=cv.getContext('2d',{willReadFrequently:true});
 const g=c.createLinearGradient(0,0,1080,1920);g.addColorStop(0,'#0048ff');g.addColorStop(1,'#7b3fe4');c.fillStyle=g;c.fillRect(0,0,1080,1920);let need=null;
 if(f.paywall){ // сверху мысль и скидка, нижняя треть пустая под стикер-ссылку
  plate(c,f.text,270);banner(c,440);plate(c,'349 ₽/мес',900,{bg:'#0095f6',fg:'#fff',px:60});plate(c,'вместо 499 ₽',988,{bg:'#ff3250',fg:'#fff',px:40});
  arrow(c,540,1060,240);return {blob:await jpg(cv),need}}
 if(f.screen){const i=await img('screens/'+f.screen+'.jpg');const y=plate(c,f.text,230)+(f.small?110:50);if(f.small)small(c,f.small,y-55);
  const h=1860-y,w=Math.min(900,i.width*h/i.height);c.save();c.beginPath();c.roundRect(540-w/2,y,w,h,44);c.clip();cover(c,i,540-w/2,y,w,h);c.restore();return {blob:await jpg(cv),need}}
 if(photos[f.photo]){const u=URL.createObjectURL(photos[f.photo]);cover(c,await img(u),0,0,1080,1920);URL.revokeObjectURL(u);saturate(c,1.25)}else need=f.photo;
 const y=plate(c,f.text,360);
 if(f.emoji){c.font='130px system-ui';c.textAlign='center';c.fillText(f.emoji,900,y+30)}
 if(f.small)small(c,f.small,y+60);
 if(need){c.font=F(40);c.fillStyle='#fff';words(c,'нет фото',540,1100,40)}
 return {blob:await jpg(cv),need}}
const jpg=cv=>new Promise(r=>cv.toBlob(r,'image/jpeg',.93));
let seq=0;
async function draw(){const my=++seq,p=plan[slot];document.querySelectorAll('#tabs button').forEach(b=>b.classList.toggle('on',b.dataset.s===slot));
 $('#idea').textContent=p.idea;await document.fonts.load('48px Inter').catch(()=>{});await document.fonts.load('600 38px Inter').catch(()=>{});
 const box=document.createDocumentFragment(),out=[];
 for(const [n,f] of p.frames.entries()){const {blob,need}=await render(f);const file=new File([blob],`${slot}-${n+1}.jpg`,{type:'image/jpeg'});if(!need)out.push(file);
  const d=document.createElement('div'),i=new Image();i.src=URL.createObjectURL(blob);i.onclick=()=>share([file]);d.append(i);
  const s=document.createElement('small');s.textContent=(n+1)+(f.paywall?' · стикер-ссылка «Забрать скидку» под стрелку':'');d.append(s);box.append(d)}
 if(my!==seq)return;files=out;$('#frames').replaceChildren(box);$('#share').textContent=`Поделиться всеми (${out.length}/${p.frames.length})`}
async function share(fs){if(!fs.length)return alert('Сначала сделай фото');if(navigator.canShare?.({files:fs}))try{await navigator.share({files:fs})}catch{}
 else fs.forEach(f=>{const a=document.createElement('a');a.href=URL.createObjectURL(f);a.download=f.name;a.click()})}
function pose(){const id=plan[slot].shots[shot],[hint,mouth,hand]=POSES[id];$('#hint').textContent=`${shot+1}/${plan[slot].shots.length} · ${hint}`;
 const m={smile:'M38 66 Q45 74 52 66',flat:'M39 69 L51 67',sad:'M39 70 Q45 65 51 70'}[mouth];
 $('#sil').innerHTML=`<g transform="translate(0 24)" fill="none" stroke="#fff" stroke-width=".8" stroke-dasharray="3 2" opacity=".85"><ellipse cx="45" cy="53" rx="19" ry="25"/><path d="M37 77v8C24 89 9 95 5 120v40M53 77v8c13 4 28 10 32 35v40"/><circle cx="37" cy="49" r="2.5"/><circle cx="53" cy="49" r="2.5"/><path d="${m}"/>${hand?`<circle cx="${hand[1]}" cy="${hand[2]}" r="11"/>`:''}</g>${hand?`<text x="${hand[1]}" y="${hand[2]+29}" font-size="14" text-anchor="middle">${hand[0]}</text>`:''}`}
async function camera(){stream?.getTracks().forEach(t=>t.stop());const v=$('video');
 try{stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:front?'user':'environment',width:{ideal:1920},height:{ideal:1080}}})}
 catch{return alert('Нет доступа к камере. Разреши в настройках или возьми фото из галереи.')}
 v.srcObject=stream;v.className=front?'m':'';$('#cam').style.display='flex';pose()}
function stop(){stream?.getTracks().forEach(t=>t.stop());$('#cam').style.display='none';draw()}
$('#open').onclick=()=>{shot=0;camera()};$('#close').onclick=stop;$('#flip').onclick=()=>{front=!front;camera()};
$('#snap').onclick=async()=>{const v=$('video');if(!v.videoWidth)return;const cv=document.createElement('canvas');cv.width=1080;cv.height=1920;const c=cv.getContext('2d');
 if(front){c.translate(1080,0);c.scale(-1,1)}const s=Math.max(1080/v.videoWidth,1920/v.videoHeight);c.drawImage(v,(1080-v.videoWidth*s)/2,(1920-v.videoHeight*s)/2,v.videoWidth*s,v.videoHeight*s);
 const id=plan[slot].shots[shot];await put(id,await new Promise(r=>cv.toBlob(r,'image/jpeg',.92)));if(++shot<plan[slot].shots.length)pose();else stop()};
$('#file').onchange=async e=>{const list=plan[slot].shots,miss=list.filter(p=>!photos[p]),to=miss.length?miss:list;
 for(const [n,f] of [...e.target.files].slice(0,to.length).entries())await put(to[n],f);e.target.value='';draw()};
$('#tabs').onclick=e=>{if(e.target.dataset.s){slot=e.target.dataset.s;draw()}};
$('#share').onclick=()=>share(files);
$('#link').onclick=e=>navigator.clipboard.writeText(LINK).then(()=>e.target.textContent='Скопировано ✓');
$('#send').onclick=async()=>{const t=$('#note').value.trim();if(!t)return;const r=await fetch(SB+'/rest/v1/rpc/stories_note',{method:'POST',headers:H,body:JSON.stringify({k,t})}).catch(()=>null);
 if(r?.ok&&await r.json()){$('#note').value='';$('#note').placeholder='Сохранил ✓'}else alert('Не сохранилось: открой сайт по своей личной ссылке')};
load();
