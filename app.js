const SB='https://imbodvcjursddpljmpsx.supabase.co',KEY='sb_publishable_uUC5dwKQTpMf1lpM1eSsXw_9mC0YSIr',LINK='https://t.me/odkii_ielts_teacher_bot?start=direct';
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
function wrap(c,t,max){const out=[];for(const p of t.split('\n')){let l='';for(const w of p.split(' ')){const n=l?l+' '+w:w;if(c.measureText(n).width>max&&l){out.push(l);l=w}else l=n}out.push(l)}return out}
// белая подложка, строки абзаца слиты в одну фигуру, как в Instagram
function plate(c,t,cy){c.font='400 48px Inter,system-ui';c.textAlign='center';c.textBaseline='middle';const ls=wrap(c,t,860),lh=68,y0=cy-ls.length*lh/2;
 c.fillStyle='#fff';ls.forEach((l,n)=>{const w=c.measureText(l).width+48;c.beginPath();c.roundRect(540-w/2,y0+n*lh-2,w,lh+4,16);c.fill()});
 c.fillStyle='#000';ls.forEach((l,n)=>c.fillText(l,540,y0+n*lh+lh/2+2));return y0+ls.length*lh}
function arrow(c,x,y,h){const s=h/290;c.save();c.translate(x-70*s,y);c.scale(s,s);c.strokeStyle='#fff';c.lineWidth=20;c.lineCap=c.lineJoin='round';c.shadowColor='#0005';c.shadowBlur=8;c.beginPath();
 for(const [a,b,d] of [[[62,16],[54,140],[70,264]],[[18,156],[38,212],[70,264]],[[70,264],[108,226],[142,146]]]){c.moveTo(...a);c.quadraticCurveTo(...b,...d)}c.stroke();c.restore()}
async function render(f){const cv=document.createElement('canvas');cv.width=1080;cv.height=1920;const c=cv.getContext('2d');
 c.fillStyle='#10131c';c.fillRect(0,0,1080,1920);let need=null;
 if(f.screen){const i=await img('screens/'+f.screen+'.jpg');const g=c.createLinearGradient(0,0,1080,1920);g.addColorStop(0,'#0048ff');g.addColorStop(1,'#7b3fe4');c.fillStyle=g;c.fillRect(0,0,1080,1920);
  const h=1420,w=Math.min(860,i.width*h/i.height);c.save();c.beginPath();c.roundRect(540-w/2,400,w,h,48);c.clip();cover(c,i,540-w/2,400,w,h);c.restore()}
 else if(photos[f.photo]){const u=URL.createObjectURL(photos[f.photo]);c.filter='saturate(1.35)';cover(c,await img(u),0,0,1080,1920);c.filter='none';URL.revokeObjectURL(u)}
 else need=f.photo;
 let y=plate(c,f.text,f.screen?220:1390);
 if(f.emoji){c.font='150px system-ui';c.fillText(f.emoji,900,y+20)}
 if(f.small){c.font='600 38px Inter,system-ui';c.fillStyle='#fff';c.shadowColor='#000a';c.shadowBlur=10;wrap(c,f.small,900).forEach((l,n)=>c.fillText(l,540,y+60+n*50));c.shadowBlur=0}
 if(f.arrow)arrow(c,540,y+130,260);
 if(need){c.font='600 40px Inter,system-ui';c.fillStyle='#888';c.fillText('нет фото: '+POSES[need][0].split(/[,:]/)[0],540,500)}
 return {blob:await new Promise(r=>cv.toBlob(r,'image/jpeg',.92)),need}}
let seq=0;
async function draw(){const my=++seq,p=plan[slot];document.querySelectorAll('#tabs button').forEach(b=>b.classList.toggle('on',b.dataset.s===slot));
 $('#idea').textContent=p.idea;await document.fonts.load('48px Inter').catch(()=>{});await document.fonts.load('600 38px Inter').catch(()=>{});
 const box=document.createDocumentFragment(),out=[];
 for(const [n,f] of p.frames.entries()){const {blob,need}=await render(f);const file=new File([blob],`${slot}-${n+1}.jpg`,{type:'image/jpeg'});if(!need)out.push(file);
  const d=document.createElement('div'),i=new Image();i.src=URL.createObjectURL(blob);i.onclick=()=>share([file]);d.append(i);
  const s=document.createElement('small');s.textContent=(n+1)+(f.link?' · добавь стикер-ссылку':'');d.append(s);box.append(d)}
 if(my!==seq)return;files=out;$('#frames').replaceChildren(box);$('#share').textContent=`Поделиться всеми (${out.length}/${p.frames.length})`}
async function share(fs){if(!fs.length)return alert('Сначала сделай фото');if(navigator.canShare?.({files:fs}))try{await navigator.share({files:fs})}catch{}
 else fs.forEach(f=>{const a=document.createElement('a');a.href=URL.createObjectURL(f);a.download=f.name;a.click()})}
function pose(){const id=plan[slot].shots[shot],[hint,mouth,hand]=POSES[id];$('#hint').textContent=`${shot+1}/${plan[slot].shots.length} · ${hint}`;
 const m={smile:'M38 66 Q45 74 52 66',flat:'M39 69 L51 67',sad:'M39 70 Q45 65 51 70'}[mouth];
 $('#sil').innerHTML=`<g fill="none" stroke="#fff" stroke-width=".8" stroke-dasharray="3 2" opacity=".85"><ellipse cx="45" cy="53" rx="19" ry="25"/><path d="M37 77v8C24 89 9 95 5 120v40M53 77v8c13 4 28 10 32 35v40"/><circle cx="37" cy="49" r="2.5"/><circle cx="53" cy="49" r="2.5"/><path d="${m}"/>${hand?`<circle cx="${hand[1]}" cy="${hand[2]}" r="11"/>`:''}</g>${hand?`<text x="${hand[1]}" y="${hand[2]+5}" font-size="14" text-anchor="middle">${hand[0]}</text>`:''}`}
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
