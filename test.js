// node test.js
const C=require('./check.js'),fs=require('fs'),f=require('./facts.json'),S=require('./screens.json'),P=require('./plan.json'),now=Date.parse('2027-01-02T12:00+03:00');
const t=(s,n=now)=>C.text(s,f,n).errors,ok=(n,x)=>{console.log((x?'ок   ':'ПЛОХО ')+n);if(!x)process.exitCode=1},ser=(s,o={})=>C.series(s,f,{now,screens:S,...o}).errors,cl=x=>JSON.parse(JSON.stringify(x));
ok('нет запятой: «сразу видишь где ошибся»',t('сразу видишь где ошибся').length);ok('с запятой чисто',!t('написал writing и видишь,\nгде ошибся и почему').length);
ok('неверная цена',t('Premium сейчас 299₽/мес').length);ok('верная цена',!t('Premium сейчас *349₽/мес*').length);
ok('скидка 7 января ещё есть',!t('скидка до 7 января',Date.parse('2027-01-07T23:59+03:00')).length);ok('скидка 8 января',t('скидка до 7 января',Date.parse('2027-01-08T00:01+03:00')).length);
ok('«е» вместо «ё»',t('а еще карточки').length);ok('точка в конце',t('начать можно бесплатно.').length);ok('тире',t('главное — начать').length);ok('«реально проще»',t('подготовиться реально проще').length);ok('предлог в конце строки',t('три новых теста в\nприложении').length);
ok('«эссе» вместо writing',t('проверь своё эссе').length);ok('writing можно',!t('проверь свой writing').length);
for(const k of ['morning','evening'])ok('план: '+k,!ser(P[k]).length);
let s=cl(P.evening);s.frames[3].screen='essay';ok('две разные функции в одной серии',ser(s).length);s=cl(P.evening);s.frames[4]={...s.frames[4],price:true};ok('цена в серии про функцию',ser(s).length);s=cl(P.evening);delete s.chain;ok('нет связки «боль, что меняется, действие»',ser(s).length);s=cl(P.evening);s.go='kuda';ok('ссылка в несуществующий раздел',ser(s).length);
s=cl(P.evening);s.frames[1].line='arc';ok('стрелка в никуда',ser(s).length);s=cl(P.evening);s.frames[1].photo='wave';ok('одно фото подряд',ser(s).length);
s=cl(P.evening);s.joke={frame:3,text:'x'};s.frames[0].meme='m1';ok('мем на первом кадре',ser(s).length);ok('шутка в двух сериях подряд',ser({...P.evening},{prev:[P.evening]}).length);
s=cl(P.morning);s.frames[2].sticker='ссылка «x»';ok('реклама в личной серии',ser(s).length);ok('две продажи в день',C.plan({day:P.day,morning:P.evening,evening:P.evening},f,{now,screens:S}).day);
ok('в коде рендера нет теней и ellipse',!/shadow|ellipse/i.test(['look.js','app.js','zones.js'].map(x=>fs.readFileSync(__dirname+'/'+x,'utf8')).join('')));
