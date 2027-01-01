// Вид кадра по эталону: код плашек и линий перенесён со страницы стиля (../stories-rules/look-etalon.js) на canvas. Теней нет.
(()=>{
const W=1080,H=1920,TOP=250,BOT=1580,SIDE=60,BLUE='#0a96f5',RED='#ff3355',SECTION={listening:'#8b4dff',writing:'#55b7ab'};
const NARROW=/([A-Za-z0-9][A-Za-z0-9 .:\/%+₽-]*[A-Za-z0-9%₽+]|[0-9])/, EMOJI=/(\p{Extended_Pictographic}(?:\uFE0F|\u200D\p{Extended_Pictographic}|[\u{1F3FB}-\u{1F3FF}])*)/u;
const isApple=/iPhone|iPad|Mac/.test(navigator.userAgent),emo={};
const loadImg=src=>new Promise((r,j)=>{const i=new Image();i.crossOrigin='anonymous';i.onload=()=>r(i);i.onerror=()=>j(new Error('не загрузилось: '+src));i.src=src});
async function emojis(t){for(const e of t.match(new RegExp(EMOJI.source,'gu'))||[])if(!isApple&&!emo[e]){const code=[...e].map(c=>c.codePointAt(0).toString(16)).join('-');emo[e]=await loadImg('https://cdn.jsdelivr.net/npm/emoji-datasource-apple@16.0.0/img/apple/64/'+code+'.png').catch(()=>null)}}
const fonts=()=>Promise.all([document.fonts.load('54px I','Ая'),document.fonts.load('54px N','IELTS 7'),document.fonts.load('54px N','₽')]);
// куски строки: кириллица обычным, латиница и цифры узким, эмодзи картинкой
function runs(c,t,px){const out=[];for(const p of t.split(EMOJI)){if(!p)continue;if(EMOJI.test(p)){out.push({e:p,w:px*1.18});continue}
 p.split(NARROW).forEach((s,i)=>{if(!s)return;c.font=i%2?`${px*1.06}px N,I`:`${px}px I`;const sp=i%2?0:-.11*px,ws=s.split(/( )/).filter(Boolean).map(x=>({s:x,w:c.measureText(x).width+(x===' '?sp:0)}));out.push({f:c.font,ws,w:ws.reduce((a,x)=>a+x.w,0)})})}return out}
function line(c,l,px,pad){const parts=l.split(/(\*[^*]+\*)/).filter(Boolean).map(s=>{const a=/^\*.+\*$/.test(s),r=runs(c,(a?s.slice(1,-1):s).trim(),px);return {a,r,w:r.reduce((n,x)=>n+x.w,0)+(a?.52*px:0)}});
 let x=pad;parts.forEach((p,i)=>{if(p.a)x+=i?.12*px:-.2*px;p.x=x;x+=p.w;if(p.a&&i<parts.length-1)x+=.12*px});const end=parts[parts.length-1]?.a?-.28*px:0;return {parts,w:x+end+pad}}
function measure(c,t,px){const pad=.4*px,ls=t.split('\n').map(l=>line(c,l,px,pad));return {ls,px,w:Math.max(...ls.map(l=>l.w)),h:(1.2*ls.length+.26)*px}}
function drawRuns(c,r,x,base,px){for(const q of r){if(q.e){const im=emo[q.e],s=1.12*px;if(im)c.drawImage(im,x+.06*px,base-.92*px,s,s);else{c.font=`${px}px "Apple Color Emoji",sans-serif`;c.fillText(q.e,x+.06*px,base)}}else{c.font=q.f;let y=x;for(const w of q.ws){c.fillText(w.s,y,base);y+=w.w}}x+=q.w}}
// слитая фигура: внешние углы .24em, внутренние мягкие
function plate(c,m,cx,y,{bg='#fff',fg='#000',accent=BLUE}={}){const {ls,px}=m,R=.24*px,w=ls.map(l=>l.w);
 for(let n=0;n<w.length;n++)for(let i=1;i<w.length;i++)if(Math.abs(w[i]-w[i-1])<R*1.6)w[i]=w[i-1]=Math.max(w[i],w[i-1]);
 if(bg){const cut=[y];for(let i=1;i<w.length;i++)cut.push(y+1.2*i*px+(w[i-1]>w[i]?.26*px:0));cut.push(y+m.h);const P=[];w.forEach((v,i)=>P.push([cx+v/2,cut[i]],[cx+v/2,cut[i+1]]));for(let i=w.length-1;i>=0;i--)P.push([cx-w[i]/2,cut[i+1]],[cx-w[i]/2,cut[i]]);
  const Q=P.filter((q,i)=>{const a=P[(i+P.length-1)%P.length],b=P[(i+1)%P.length];return !(a[0]===q[0]&&b[0]===q[0])});
  c.fillStyle=bg;c.beginPath();c.moveTo(cx,y);Q.forEach((q,i)=>{const a=Q[(i+Q.length-1)%Q.length],n=Q[(i+1)%Q.length],d=Math.min(Math.hypot(q[0]-a[0],q[1]-a[1]),Math.hypot(q[0]-n[0],q[1]-n[1]))/2;c.arcTo(q[0],q[1],n[0],n[1],Math.min(R,d))});c.closePath();c.fill()}
 c.textBaseline='alphabetic';c.textAlign='left';
 const each=fn=>ls.forEach((l,i)=>{const x0=cx-l.w/2,t=y+1.2*i*px;l.parts.forEach(p=>fn(p,x0+p.x,t))});
 each((p,x,t)=>{if(p.a){c.fillStyle=accent;c.beginPath();c.roundRect(x,t,p.w,1.46*px,.22*px);c.fill()}});
 each((p,x,t)=>{c.fillStyle=p.a?(accent===SECTION.writing?'#000':'#fff'):fg;drawRuns(c,p.r,x+(p.a?.26*px:0),t+1.094*px,px)})}
// линии Ивана, точки с эталона; у дуги хвост поднят, чтобы ближе всего к цели было остриё
const T={arc:[[[80,374],[91,352],[112,328],[150,302],[205,279],[270,265],[345,257],[420,268],[480,290],[528,324],[556,360]],[[470,230],[486,252],[512,296],[540,338],[558,362],[528,358],[490,346],[446,330]]],
 down:[[[30,0],[27,40],[29,85],[26,130],[30,178],[33,222]],[[-32,150],[-18,172],[6,200],[32,226],[48,196],[72,152],[92,118]]],
 oval:[[[160,1157],[230,1158],[300,1170],[360,1190],[405,1225],[424,1270],[420,1310],[385,1345],[330,1370],[250,1380],[170,1372],[100,1350],[58,1320],[45,1285],[55,1250],[90,1220],[140,1200],[190,1193],[240,1200]]]};
const smooth=p=>{const r=[];for(let i=0;i<p.length-1;i++){const a=p[i-1]||p[i],b=p[i],c=p[i+1],d=p[i+2]||c;for(let t=0;t<1;t+=.1)r.push([0,1].map(k=>.5*(2*b[k]+(c[k]-a[k])*t+(2*a[k]-5*b[k]+4*c[k]-d[k])*t*t+(3*b[k]-a[k]-3*c[k]+d[k])*t*t*t)))}r.push(p[p.length-1]);return r};
function hand(c,name,x,y,w,h,{flip=false,width=24,seed=1}={}){const all=T[name].flat(),xs=all.map(p=>p[0]),ys=all.map(p=>p[1]),x0=Math.min(...xs),x1=Math.max(...xs),y0=Math.min(...ys),y1=Math.max(...ys);let s=seed*9301;const rnd=()=>((s=(s*9301+49297)%233280)/233280-.5)*5;
 c.fillStyle='#fff';for(const st of T[name]){const q=smooth(st.map(p=>{let u=(p[0]-x0)/(x1-x0||1);if(flip)u=1-u;return[x+u*w+rnd(),y+(p[1]-y0)/(y1-y0||1)*h+rnd()]})),o=FH.getStroke(q,{size:width,thinning:.18,smoothing:.6,streamline:.35,simulatePressure:true,last:true});
  c.beginPath();o.forEach((p,i)=>i?c.lineTo(p[0],p[1]):c.moveTo(p[0],p[1]));c.closePath();c.fill()}}
function cover(c,i,x,y,w,h){const iw=i.videoWidth||i.width,ih=i.videoHeight||i.height,s=Math.max(w/iw,h/ih),sw=w/s,sh=h/s;c.drawImage(i,(iw-sw)/2,(ih-sh)/2,sw,sh,x,y,w,h)}
const hit=(a,b)=>a.x<b.x+b.w&&b.x<a.x+a.w&&a.y<b.y+b.h&&b.y<a.y+a.h;
// ровный тёмный участок: белый без плашки читается (контраст 4.5:1 даже на светлых точках)
function calm(c,r){const d=c.getImageData(r.x,r.y,r.w,r.h).data,L=[];for(let i=0;i<d.length;i+=4*37){const f=v=>(v/=255)<=.03928?v/12.92:((v+.055)/1.055)**2.4;L.push(.2126*f(d[i])+.7152*f(d[i+1])+.0722*f(d[i+2]))}L.sort((a,b)=>a-b);const hi=L[L.length*.97|0],lo=L[L.length*.03|0];return 1.05/(hi+.05)>=4.5&&hi-lo<.11}
/* f: {text:[плашки], photo, screen|memeImg, line, sticker, price, dark, section}; img фото; busy: занятые зоны (лицо, руки); n: номер кадра.
   Возвращает {canvas, problems}: кадр с problems не отдаём. */
async function frame(f,{img,busy=[],n=0,facts,screens}){await fonts();const P=Check.plates(f,facts);await emojis(P.join(''));
 const cv=document.createElement('canvas');cv.width=W;cv.height=H;const c=cv.getContext('2d',{willReadFrequently:true}),bad=[];cover(c,img,0,0,W,H);
 const over=r=>busy.reduce((n,b)=>n+(b.k==='hand'?1:4)*Math.max(0,Math.min(r.x+r.w,b.x+b.w)-Math.max(r.x,b.x))*Math.max(0,Math.min(r.y+r.h,b.y+b.h)-Math.max(r.y,b.y)),0),soft=[];
 const free=r=>!busy.some(b=>hit(r,b))&&r.x>=0&&r.y>=TOP&&r.x+r.w<=W&&r.y+r.h<=BOT,accent=SECTION[f.section]||BLUE,o=f.dark?{bg:'#000',fg:'#fff',accent}:{accent};
 const pic=f.memeImg||(f.screen&&await shot(f.screen,screens));
 // план кадра сверху вниз; если не влезает над лицом, берём кегль и зазоры меньше
 let L=null,best=null;const ceil=Math.min(BOT,...busy.filter(b=>b.y>TOP).map(b=>b.y)),top=f.price||pic?TOP+10:TOP+30,px0=54,tries=[];
 for(const arrow of f.line==='down'?[170,130,100,0]:[0])for(const k of [1,.9,.82])tries.push({k,arrow,y0:top});
 if(!pic){const low=[];for(let y=top+60;y<BOT-60;y+=40)low.push(y);for(const k of [1,.9,.82]){if(f.sticker)for(const s of low)tries.push({k,arrow:0,y0:top,stickY:s});for(const y0 of low)tries.push({k,arrow:0,y0})}}
 for(const {k,arrow,y0,stickY} of tries){const r={t:[],moved:!!stickY||y0!==top,noArrow:f.line==='down'&&!arrow};let y=y0;
   const px=Math.round(px0*k),sm=Math.round((f.price?42:48)*k),red=f.price?P.indexOf('вместо '+facts.old):-1,M=P.map((t,i)=>measure(c,t,f.price?(i===red-1?px:sm):i&&P.length>1?sm:px));
   if(f.line==='oval'&&y0===top){const h=M.reduce((a,m)=>a+m.h,0),w=Math.max(...M.map(m=>m.w)),bx={w:w+190,h:h+170};bx.x=(W-bx.w)/2;bx.y=TOP+10;let yy=bx.y+bx.h/2-h/2+14;M.forEach(m=>{r.t.push({m,x:540,y:yy});yy+=m.h});r.oval=bx;y=bx.y+bx.h}
   else M.forEach((m,i)=>{if(i===red){const a=M[i-1],xr=540+a.w/2;r.t.push({m,x:Math.min(W-SIDE-m.w/2,xr+22-m.w/2),y:y-5,o:{bg:RED,fg:'#fff'}});y+=m.h-5+(k<1?18:30);return}
     r.t.push({m,x:540,y});y+=m.h+(i+1===red?0:i<M.length-1?24:0)});
   r.w=Math.max(...M.map(m=>m.w));r.end=y;
   if(arrow){r.arrow={x:485,y:y+28,w:110,h:arrow};y+=28+arrow}
   if(f.sticker&&!/под текстом/.test(f.sticker)||f.line==='down'){r.stick={x:240,y:stickY||y+(arrow?34:44),w:600,h:130};if(stickY&&stickY<y+30)continue}
   const boxes=[...r.t.map(t=>({x:t.x-t.m.w/2,y:t.y,w:t.m.w,h:t.m.h})),r.oval,r.arrow,r.stick].filter(Boolean);
   if(r.w>W-2*SIDE||boxes.some(b=>b.y+b.h>BOT))continue;if(boxes.every(free)){L=r;break}const cost=boxes.reduce((n,b)=>n+over(b),0);if(!best||cost<best.cost)best={r,cost}}
 if(!L&&best){L=best.r;soft.push('текст задевает лицо')}
 if(!L){bad.push('текст слишком длинный, сократи его кнопкой «Т»');return {canvas:cv,problems:bad,soft}}
 if(pic){ // картинка целиком, крупно, с наклоном 3–6°; мем ровно
  const sp=f.line==='arc'?210:56,y0=L.end+sp,deg=f.memeImg?0:(n%2?1:-1)*4,rad=Math.abs(deg)*Math.PI/180,av=(ceil>y0?ceil:BOT)-34-y0,ratio=pic.height/pic.width;
  let w=Math.min(800,(W-90)/(Math.cos(rad)+ratio*Math.sin(rad))),h=w*ratio,hh=()=>h*Math.cos(rad)+w*Math.sin(rad);if(hh()>av){const q=av/hh();w*=q;h*=q}
  if(w<430){w=560;h=w*ratio;if(hh()>BOT-y0){const q=(BOT-y0)/hh();w*=q;h*=q}soft.push('скриншот задевает лицо')}
  {const flip=n%2===1,cx=f.line==='arc'&&!f.memeImg?540+(flip?-1:1)*Math.max(0,Math.min(40,(W-60-w*1.04)/2)):540,bh=hh(),cy=y0+bh/2+Math.max(0,Math.min(60,(av-bh)/3));
   c.save();c.translate(cx,cy);c.rotate(deg*Math.PI/180);c.beginPath();c.roundRect(-w/2,-h/2,w,h,36);c.clip();c.drawImage(pic,-w/2,-h/2,w,h);c.restore();
   if(f.line==='arc'){const top=x=>cy-h/2*Math.cos(rad)+(x-cx)*Math.tan(deg*Math.PI/180),aw=400,tip=flip?cx-w*.16:cx+w*.16,ty=top(tip)-38,ah=Math.min(185,ty-L.end-16);hand(c,'arc',flip?tip:tip-aw,ty-ah,aw,ah,{flip,seed:n+2})}}}
 const bare=L.oval&&calm(c,{x:L.oval.x+40|0,y:L.oval.y+20|0,w:L.oval.w-80|0,h:L.oval.h-40|0});
 L.t.forEach(t=>plate(c,t.m,t.x,t.y,t.o||(bare?{bg:null,fg:'#fff',accent}:o)));
 if(bare)hand(c,'oval',L.oval.x,L.oval.y,L.oval.w,L.oval.h,{width:22,seed:n+1,flip:n%2===1});
 if(L.arrow)hand(c,'down',L.arrow.x,L.arrow.y,L.arrow.w,L.arrow.h,{seed:n+3,flip:n%2===1});
 return {canvas:cv,problems:bad,soft,stick:L.stick,noArrow:L.noArrow,stickLow:!!L.stick&&L.stick.y>900}}
// скриншот: обрезан до полезной части (screens.json), без статуса, дат и затемнения
async function shot(id,screens){const s=screens[id];const i=await loadImg('screens/'+s.file),[x,y,w,h]=s.crop||[0,0,i.width,i.height],cv=document.createElement('canvas');cv.width=w;cv.height=h;cv.getContext('2d').drawImage(i,x,y,w,h,0,0,w,h);return cv}
window.Look={frame,cover,loadImg,fonts,hand,plate,measure,W,H};
})();
