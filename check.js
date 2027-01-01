// Проверка текста и серии до рендера. Работает в браузере (window.Check) и в node: node check.js plan.json [прошлый.json …]
(function(root){
const clean=t=>t.replace(/[*_\n]+/g,m=>m.includes('\n')?' ':'').replace(/\s+/g,' ').trim();
const words=t=>clean(t).split(' ').filter(w=>/[\p{L}\p{N}]/u.test(w));
const BAN=[[/[–—]/,'длинное тире'],[/ - /,'дефис вместо тире'],[/[^.]\.$/,'точка в конце'],[/"/,'прямые кавычки, нужны «ёлочки»'],[/ {2}/,'двойной пробел'],[/ [,.!?]/,'пробел перед знаком'],[/,(?=[\p{L}])/u,'нет пробела после запятой'],
 [/успей/i,'«успей»'],[/представьте/i,'«представьте»'],[/реально проще/i,'пустое обещание'],[/осталось \d+ мест/i,'«осталось N мест»'],[/вс[её] для IELTS/i,'«всё для IELTS»'],[/speaking/i,'Speaking в приложении нет'],[/понедельник/i,'клише про понедельник'],[/гарант/i,'обещание результата'],
 [/премиум/i,'пиши Premium латиницей'],[/эссе/i,'пиши writing, а не эссе'],[/premium/,'пиши Premium с большой буквы'],[/ielts/,'пиши IELTS большими'],[/(^|\s)не [^,]{2,40}, а /i,'«не X, а Y»'],[/(^|[^\p{L}])(вы|вас|вам|ваш\p{L}*|напишите|заходите|попробуйте|представьте)(?=$|[^\p{L}])/iu,'обращение на «вы»']];
// «ё»: слова, где «е» точно ошибка
const YO=/(^|[^\p{L}])(еще|ждем|свое|мое|твое|елк\p{L}*|елочк\p{L}*|заберет|берет|идет|идем|найдет|найдешь|пойдет|придет|начнет|начнешь|поймешь|узнаешь ли|определенн\p{L}*|легк(?:ий|ая|ое|ие)|тепл(?:ый|ая|ое)|зеленый|черный|учеб(?:а|у) идет|счет|учет|вперед|полет|самолет|сдаешь|сдает|даешь|дает|живешь|живет|причем|нем ли|пришел|нашел|прошел|ушел|все (?:это|равно|еще|сразу|понятно|готово|есть)|открыто все)(?=$|[^\p{L}])/iu;
// запятая перед придаточным: «видишь, где ошибся»
const COMMA=/(видишь|видно|увидишь|знаешь|знаю|узнаешь|понимаешь|понятно|поймёшь|покажет|показывает|расскажу|покажу|помнишь|спросили|подскажет|смотри|думаешь|скажет)( сразу| уже| точно)? (где|что|как|почему|когда|зачем|сколько|какой|какая|какие|кто|куда)(?=$|[^\p{L}])/iu;
const INTRO=/(^|[ ])(помнишь|кстати|например|конечно|наверное|короче) (?=\p{L})/iu, CONJ=/[^,] (а|но|чтобы|потому что|поэтому|который|которая|которое|которые|если|хотя)(?=[ ])/iu, CONJ_OK=/(^|[.!?»] ?)(а|но|и) |даже если|только если|(^| )и поэтому|(^| )и если/iu;
const HANG=/(^|[ ])(в|и|на|с|к|у|о|по|за|из|от|до|не|а|но|для|как|без|об|ни)$/i;
function text(t,facts,now){const e=[],c=clean(t),n=words(t).length;
 if(t.includes('  '))e.push('двойной пробел');
 for(const [r,m] of BAN)if(r.test(c))e.push(m);
 let m;if(m=c.match(YO))e.push('нужна «ё»: '+m[2]);if(m=c.match(COMMA))e.push('нужна запятая: «'+m[0].trim()+'»');
 if((m=c.match(CONJ))&&!CONJ_OK.test(c))e.push('проверь запятую перед «'+m[1]+'»');if(m=c.match(INTRO))e.push('проверь запятую после «'+m[2]+'»');
 const ls=t.split('\n').map(clean);ls.forEach((l,i)=>{if(i<ls.length-1&&HANG.test(l))e.push('строка кончается на «'+l.split(' ').pop()+'»');if(ls.length>1&&!/[\p{L}\p{N}]/u.test(l))e.push('эмодзи одно на строке');if(ls.length>1&&i&&words(l).length===1&&l.replace(/[^\p{L}]/gu,'').length<4)e.push('одно короткое слово на строке: «'+l+'»');if(l.length>32)e.push('длинная строка: «'+l+'»')});
 // числа и цены только из списка фактов
 let rest=c;for(const a of [...facts.allow,facts.price,facts.old,facts.untilText].sort((a,b)=>b.length-a.length))rest=rest.split(a).join(' ');
 if(m=rest.match(/[−-]?\d[\d.,:]*\s?[%₽]?/))e.push('числа нет в списке фактов: '+m[0].trim());
 if((c.includes(facts.price)||c.includes(facts.old)||/скидк/i.test(c))&&now>Date.parse(facts.until))e.push('скидка закончилась '+facts.untilText.replace('скидка до ',''));
 return {errors:e,n}}
const EMO=/\p{Extended_Pictographic}/gu;
// кадр с ценой: с подводкой (text) или сам по себе
function plates(f,facts){return !f.price?f.text:f.text?.length?[...f.text,'Premium '+facts.untilText.replace('скидка ','')+' *'+facts.price+'*','вместо '+facts.old]:['Premium сейчас *'+facts.price+'*','вместо '+facts.old,facts.untilText]}
// вид серии: personal (жизнь, без рекламы) | useful (польза, как делаю приложение) | sell (в приложение)
const KIND={personal:[1,4],useful:[3,6],sell:[4,7]};
// серия целиком; prev: прошлые серии от старой к новой
function series(s,facts,{now=Date.now(),prev=[],screens=null}={}){const e=[],w=[],F=s.frames||[],at=(i,m)=>e.push('кадр '+(i+1)+': '+m);
 const K=KIND[s.kind];if(!K)return {errors:['kind: нужен personal, useful или sell'],warnings:w};if(F.length<K[0]||F.length>K[1])e.push('в серии '+s.kind+' должно быть '+K.join('–')+' кадров');
 if(s.kind==='personal'&&F.some(f=>f.price||f.screen||/ссылк/i.test(f.sticker||'')))e.push('личная серия: без цены, скриншотов и ссылки');if(s.kind!=='sell'&&F.some(f=>f.price))e.push('цена только в серии sell');
 F.forEach((f,i)=>{if(f.meme&&(i===0||f.price))at(i,'мем не ставим на первый кадр и на кадр с ценой')});
 F.forEach((f,i)=>{if(!Array.isArray(f.text)&&!f.price)return at(i,'text должен быть списком плашек');
  const P=plates(f,facts);let n=0;if(P.length>3)at(i,'больше трёх плашек');P.forEach(t=>{const r=text(t,facts,now);n+=r.n;r.errors.forEach(m=>at(i,m))});
  if(n>12&&!f.price)at(i,'слов '+n+', можно 12');if((P.join('').match(EMO)||[]).length>1)at(i,'больше одного эмодзи');
  if(!f.price&&(P.join('').match(/\*[^*]+\*/g)||[]).length>1)at(i,'больше одного акцента');
  if(!f.photo)at(i,'нет фото');if(i&&f.photo===F[i-1].photo)at(i,'то же фото, что на прошлом кадре');
  if(screens&&f.screen&&!screens[f.screen])at(i,'нет такого скриншота: '+f.screen);if(f.screen&&f.meme)at(i,'скриншот и мем вместе');
  if(f.line&&!['arc','down','oval'].includes(f.line))at(i,'неизвестная линия');
  if(f.line==='arc'&&!f.screen&&!f.meme)at(i,'стрелка в никуда: нет скриншота');if(f.line==='down'&&!f.sticker)at(i,'стрелка в никуда: нет места под стикер');
  if(f.line&&i&&F[i-1].line===f.line)at(i,'та же линия, что на прошлом кадре');
  if(/👇/u.test(P.join(''))&&!f.sticker&&!f.screen)at(i,'👇 ни на что не показывает');if(/👉/u.test(P.join(''))&&i===F.length-1)at(i,'👉 на последнем кадре');
  if(f.screen&&i&&f.screen===F[i-1].screen)at(i,'тот же скриншот подряд')});
 const acc=F.filter(f=>!f.price&&/\*[^*]+\*/.test(f.text?.join('')||'')).length+(F.some(f=>f.price)?1:0);if(acc>2)e.push('акцент на '+acc+' кадрах, можно на 1–2');
 if(F.filter(f=>f.line).length>2)e.push('линии больше чем на двух кадрах');if(F[0]?.price||F[0]?.screen)e.push('первый кадр личный, без рекламы и скриншота');
 if(s.kind==='sell'&&(F.filter(f=>f.sticker&&/ссылк/i.test(f.sticker)).length!==1||!/ссылк/i.test(F[F.length-1]?.sticker||'')))e.push('ссылка должна быть одна и на последнем кадре');
 // один смысл: одна боль, одна функция, одно действие; цена только в серии про доступ
 const GO=['today','placement','listening','reading','writing','review','cards','premium','trial','start'],S=screens||{},feat=[...new Set(F.map(f=>S[f.screen]?.feature).filter(Boolean))];
 if(s.kind!=='personal'){if(!s.chain?.pain||!s.chain?.change||!s.chain?.action)e.push('chain: напиши боль, что меняется и действие');if(feat.length>1)e.push('в серии две разные функции: '+feat.join(', ')+'. Оставь одну');if(feat.length&&F.some(f=>f.price))e.push('цена не к месту: серия про функцию, веди пробовать её');if(s.kind==='sell'&&!GO.includes(s.go))e.push('go: раздел приложения, куда ведёт ссылка')}
 // память о шутках: в двух сериях подряд шуток нет, одна и та же не повторяется
 const J=s.joke,L=prev.map(p=>p.joke||null),last=L[L.length-1];
 if(J){if(!J.frame||!F[J.frame-1]||!J.text)e.push('joke: укажи frame и text');if(last)e.push('в прошлой серии уже была шутка: «'+last.text+'»');if(L.some(j=>j&&j.text===J.text))e.push('эта шутка уже была')}
 else if(L.length&&!last)w.push('в прошлой серии шутки не было, можно поставить одну');
 if(F.some(f=>f.meme)&&!J)e.push('мем это шутка: заполни joke');
 return {errors:[...new Set(e)],warnings:w}}
function plan(p,facts,o={}){const prev=(o.prev||[]).slice(),r={};if(p.morning?.kind==='sell'&&p.evening?.kind==='sell')r.day={errors:['две продающие серии в день'],warnings:[]};for(const k of ['morning','evening'])if(p[k]){r[k]=series(p[k],facts,{...o,prev});prev.push(p[k])}return r}
const api={text,series,plan,plates,clean};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.Check=api;
if(typeof require!=='undefined'&&typeof module!=='undefined'&&require.main===module){const fs=require('fs'),path=require('path'),rd=f=>JSON.parse(fs.readFileSync(f)),facts=rd(path.join(__dirname,'facts.json')),screens=rd(path.join(__dirname,'screens.json'));
 const [f,...pp]=process.argv.slice(2),p=rd(f),prev=pp.map(rd).sort((a,b)=>a.day<b.day?-1:1).flatMap(x=>[x.morning,x.evening]).filter(Boolean),r=plan(p,facts,{prev,screens,now:Date.parse(p.day+'T20:00:00+03:00')});
 let bad=0;for(const k in r){bad+=r[k].errors.length;console.log(k+': '+(r[k].errors.length?'ОШИБКИ\n  '+r[k].errors.join('\n  '):'ок')+(r[k].warnings.length?'\n  (можно) '+r[k].warnings.join('; '):''))}process.exit(bad?1:0)}
})(typeof window!=='undefined'?window:globalThis);
